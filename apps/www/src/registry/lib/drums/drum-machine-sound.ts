import type { Rack, RackChain } from "@/models/chain/rack";
import type { Parameter } from "@/models/parameter";
import { createStepPlayer } from "@/models/player/steps";
import type { Sequence } from "@/models/sequence";
import type { Levels } from "@/models/signal/levels";
import type { Transport } from "@/models/transport";
import type { TriggerEvent } from "@/models/trigger";
import type { DrumSynthState } from "@/registry/bases/devices/drum-synth/device";
import {
  createDrumSynthEngine,
  type DrumSynthEngine,
} from "@/registry/bases/devices/drum-synth/engine";
import {
  type ReverbState,
  reverbDevice,
} from "@/registry/bases/devices/reverb/device";
import {
  createReverbEngine,
  type ReverbEngine,
} from "@/registry/bases/devices/reverb/engine";
import {
  createMasterBus,
  type MasterBus,
} from "@/registry/lib/devices/master-bus";
import { type PadSound, swungStart } from "@/registry/lib/drums/drum-machine";

/** The level the kit plays at, under the bus's limiter. */
const LEVEL = 0.8;

/** How fast a choked pad falls silent, as a time constant in seconds, as the registry's drum rack chokes one. */
const CHOKE_SECONDS = 0.01;

/** How fast a pad's pan follows its control, as a time constant in seconds, so a move clicks in nothing ringing. */
const PAN_SECONDS = 0.02;

/** Runs `run` once the page is idle, or soon where the browser cannot tell. */
function whenIdle(run: () => void) {
  if (typeof requestIdleCallback === "function") {
    requestIdleCallback(run);
  } else {
    setTimeout(run, 1);
  }
}

/** The kit as the page hears it: a pad struck now or at a time of its clock, the hits to come taken back, each pad's sound and pan as its controls set them, the pad metered, and how to stop. */
export interface KitSound {
  /** The kit's audio clock, asked for at the first call, which a gesture makes; none where there is no context. */
  clock: () => AudioContext | undefined;
  dispose: () => void;
  /** Takes back the hits told and not heard yet, as a stop does: a drum ringing now rings on. */
  hush: () => void;
  /** Measures the pad `target`'s output into the levels, after its pan and before its room: the pad chosen. */
  meter: (target: string) => void;
  /** Sets the pad `target` between the speakers, from -1 (left) to 1 (right), what rings now moving with it. */
  pan: (target: string, value: number) => void;
  /** Sounds a pad struck: a drum rings for its decay, so a pad let go changes nothing. */
  play: (event: TriggerEvent) => void;
  /** Sounds the pad `target` at `velocity` (0 to 1), at `at` on the kit's clock, or now. */
  strike: (target: string, velocity: number, at?: number) => void;
  /** Sets the pad `target`'s Drum Synth to `state`, heard from its next hit, its volume at once. */
  update: (target: string, state: DrumSynthState) => void;
}

/** A pad's sound: its Drum Synth, the gain its choke group closes, its pan, and when its hits to come sound. */
interface PadVoice {
  choke: GainNode;
  engine: DrumSynthEngine;
  pan: StereoPannerNode;
  /** The times of the hits told and not heard yet, on the kit's clock. */
  pending: number[];
}

/** A pad's chain made on `ctx` into `output`, its Drum Synth at `state` and its pan at `place`: the Drum Synth, its choke's gain, its pan, then the room `roomOf` gives for its reverb, if it has one. */
function padVoice(
  ctx: AudioContext,
  chain: RackChain,
  output: AudioNode,
  { place, state }: { place: number; state: DrumSynthState },
  roomOf: (state: ReverbState) => ReverbEngine
): PadVoice {
  const engine = createDrumSynthEngine(ctx, state);
  const choke = ctx.createGain();
  const pan = ctx.createStereoPanner();
  pan.pan.value = place;
  engine.output.connect(choke).connect(pan);
  const roomed = chain.devices.find(
    (device) => device.device === reverbDevice.id
  );
  pan.connect(roomed ? roomOf(roomed.state as ReverbState).input : output);
  return { choke, engine, pan, pending: [] };
}

/**
 * The kit `rack` heard from the page, a pad's Drum Synth per hit, each
 * through its pan and, for the snare and the clap, the room their reverb
 * makes, one for the pads whose reverbs are set alike: its audio is made
 * on the `context` the first strike asks for, which a gesture makes, since a
 * page sounds only after one (`() => webAudio.getContext()` for the page's
 * own). That strike makes its own pad's voice, and the others are made one an
 * idle moment after, so a first hit builds no room it does not play through;
 * a pad struck before its turn makes its voice then. A hit on a pad of a
 * choke group cuts the others of it short, as the closed hat cuts the open one. Each pad's Drum Synth and pan start where
 * the kit has them and follow what `update` and `pan` set, before the audio is
 * made too; the pad `meter` names is measured into `levels`. Where there is no
 * context, as in a test, it stays silent; disposed, it leaves the context
 * running for the rest of the page.
 */
export function createKitSound(
  rack: Rack,
  {
    context,
    levels,
  }: {
    context: () => AudioContext | null;
    levels?: Pick<Levels, "listen">;
  }
): KitSound {
  let made: {
    bus: MasterBus;
    ctx: AudioContext;
    /** The rooms, by their reverb's settings: one heard through, as two set alike would sound, makes half the work. */
    rooms: Map<string, ReverbEngine>;
    voices: Map<string, PadVoice>;
  } | null = null;
  // Each pad's sound as it is set, what its voice is made with.
  const states = new Map<string, DrumSynthState>();
  const places = new Map<string, number>();
  for (const chain of rack.chains) {
    const synth = chain.devices.find((device) => device.instrument);
    if (synth) {
      states.set(chain.id, synth.state as DrumSynthState);
      places.set(chain.id, chain.mix?.pan ?? 0);
    }
  }
  let metered: string | undefined;
  let unmeter: (() => void) | undefined;
  const listen = () => {
    unmeter?.();
    unmeter = undefined;
    const node = metered ? made?.voices.get(metered)?.pan : undefined;
    if (node && levels) {
      unmeter = levels.listen(node);
    }
  };
  // A pad's voice, made the first time it is asked for, with its sound and its place as they are set by then.
  const voiceOf = (sound: NonNullable<typeof made>, id: string) => {
    const built = sound.voices.get(id);
    const chain = rack.chains.find((each) => each.id === id);
    const state = states.get(id);
    if (built || !(chain && state)) {
      return built;
    }
    const place = places.get(id) ?? 0;
    const voice = padVoice(
      sound.ctx,
      chain,
      sound.bus.input,
      { place, state },
      (settings) => {
        const key = JSON.stringify(settings);
        let room = sound.rooms.get(key);
        if (!room) {
          room = createReverbEngine(sound.ctx, settings);
          room.output.connect(sound.bus.input);
          sound.rooms.set(key, room);
        }
        return room;
      }
    );
    sound.voices.set(id, voice);
    if (id === metered) {
      listen();
    }
    return voice;
  };
  const ready = () => {
    const ctx = made ? null : context();
    if (ctx) {
      const sound = {
        bus: createMasterBus(ctx, LEVEL),
        ctx,
        rooms: new Map<string, ReverbEngine>(),
        voices: new Map<string, PadVoice>(),
      };
      made = sound;
      const waiting = rack.chains.map((chain) => chain.id);
      const next = () => {
        const id = waiting.shift();
        if (made === sound && id !== undefined) {
          voiceOf(sound, id);
          whenIdle(next);
        }
      };
      whenIdle(next);
    }
    made?.ctx.resume().catch(() => undefined);
    return made;
  };
  const strike = (target: string, velocity: number, when = 0) => {
    const chain = rack.chains.find((each) => each.id === target);
    const sound = chain ? ready() : null;
    const voice = sound ? voiceOf(sound, target) : undefined;
    if (!(chain && sound && voice)) {
      return;
    }
    const now = sound.ctx.currentTime;
    // The first hit waits for the bus's limiter, which would take most of it.
    const at = Math.max(now, sound.bus.settledAt, when);
    const group = chain.pad?.choke;
    if (group !== undefined) {
      for (const other of rack.chains) {
        if (other.id !== chain.id && other.pad?.choke === group) {
          sound.voices
            .get(other.id)
            ?.choke.gain.setTargetAtTime(0, at, CHOKE_SECONDS);
        }
      }
    }
    voice.choke.gain.cancelScheduledValues(at);
    voice.choke.gain.setValueAtTime(1, at);
    voice.engine.noteOn({ velocity }, { at });
    voice.pending = [...voice.pending.filter((each) => each > now), at];
  };
  return {
    clock: () => ready()?.ctx,
    dispose: () => {
      unmeter?.();
      unmeter = undefined;
      for (const voice of made?.voices.values() ?? []) {
        voice.engine.dispose();
      }
      for (const room of made?.rooms.values() ?? []) {
        room.dispose();
      }
      made?.bus.dispose();
      made = null;
    },
    // A hit to come is silenced by its pad's gain closing as it comes, and the chokes it would have made are taken back; what rings now is left alone.
    hush: () => {
      const now = made?.ctx.currentTime ?? 0;
      for (const voice of made?.voices.values() ?? []) {
        const next = Math.min(...voice.pending.filter((each) => each > now));
        voice.pending = [];
        voice.choke.gain.cancelScheduledValues(now);
        if (Number.isFinite(next)) {
          voice.choke.gain.setValueAtTime(0, next);
        }
      }
    },
    meter: (target) => {
      metered = target;
      listen();
    },
    pan: (target, value) => {
      places.set(target, value);
      const node = made?.voices.get(target)?.pan;
      node?.pan.setTargetAtTime(value, node.context.currentTime, PAN_SECONDS);
    },
    play: ({ target, type, velocity }) => {
      if (type === "on") {
        strike(String(target), velocity);
      }
    },
    strike,
    update: (target, state) => {
      states.set(target, state);
      made?.voices.get(target)?.engine.update(state);
    },
  };
}

/**
 * Keeps the kit's sound on `sounds`: each pad's Drum Synth on its controls,
 * where they start and heard from its next hit as they move, its volume at
 * once, and its place between the speakers on its pan, as a person, the
 * agent, a kit loaded or an undo moves them. Returns how to stop.
 */
export function followPadSounds(
  sound: Pick<KitSound, "pan" | "update">,
  sounds: ReadonlyMap<string, PadSound>
) {
  for (const [id, { controls, pan }] of sounds) {
    sound.update(id, controls.state());
    sound.pan(id, Number(pan.get()));
  }
  const stops = [...sounds].flatMap(([id, { controls, pan }]) => [
    controls.subscribe((state) => sound.update(id, state)),
    pan.subscribe((change) => {
      if (change.type === "change") {
        sound.pan(id, Number(pan.get()));
      }
    }),
  ]);
  return () => {
    for (const stop of stops) {
      stop();
    }
  };
}

/** The level a step plays at when it has none of its own, as the grid draws it. */
const STEP_VELOCITY = 0.8;

/**
 * Plays `pattern` through the kit as `transport` goes, round its loop, each
 * step its pad (the row it is in) at its velocity, on the kit's clock, the
 * off-beat sixteenths late by `swing`; a stop takes back the hits not heard
 * yet. Returns how to stop.
 */
export function playPattern(
  sound: KitSound,
  {
    pattern,
    swing,
    transport,
  }: {
    pattern: Pick<Sequence, "get">;
    swing: Pick<Parameter, "get">;
    transport: Pick<Transport, "beat" | "state" | "subscribe" | "tempo">;
  }
) {
  return createStepPlayer({
    clock: sound.clock,
    heardAt: (step) => swungStart(step, swing.get()),
    hush: sound.hush,
    play: (step, at) =>
      sound.strike(step.lane, step.velocity ?? STEP_VELOCITY, at),
    sequence: pattern,
    transport,
  }).dispose;
}
