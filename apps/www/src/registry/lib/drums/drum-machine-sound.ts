import { withChain } from "@/models/chain";
import type { Rack } from "@/models/chain/rack";
import type { Parameter } from "@/models/parameter";
import { createStepPlayer } from "@/models/player/steps";
import type { Sequence } from "@/models/sequence";
import type { Levels } from "@/models/signal/levels";
import type { Transport } from "@/models/transport";
import type { TriggerEvent } from "@/models/trigger";
import {
  type DrumSynthState,
  drumSynthDevice,
} from "@/registry/bases/devices/drum-synth/device";
import { createDrumSynthEngine } from "@/registry/bases/devices/drum-synth/engine";
import { reverbDevice } from "@/registry/bases/devices/reverb/device";
import { createReverbEngine } from "@/registry/bases/devices/reverb/engine";
import {
  createMasterBus,
  type MasterBus,
} from "@/registry/lib/devices/master-bus";
import { type FindDevice, playableDevice } from "@/registry/lib/devices/rack";
import { type PadSound, swungStart } from "@/registry/lib/drums/drum-machine";
import {
  createDrumRackEngine,
  type DrumRackEngine,
} from "@/registry/lib/drums/drum-rack";

/** The level the kit plays at, under the bus's limiter. */
const LEVEL = 0.8;

/** The devices the registry's kit plays, a Drum Synth on each pad and the room of the snare and the clap: all it needs, without the whole library. */
const KIT_DEVICES = new Map([
  [
    drumSynthDevice.id,
    playableDevice(drumSynthDevice, createDrumSynthEngine, { mono: true }),
  ],
  [reverbDevice.id, playableDevice(reverbDevice, createReverbEngine)],
]);

/** Finds a device the registry's kit plays. */
const kitDevice: FindDevice = (id) => KIT_DEVICES.get(id);

/** A pad's mix at unity, for one that has none. */
const UNITY = { gain: 1, muted: false, pan: 0, soloed: false };

/** The kit as the page hears it: a pad struck now or at a time of its clock, the hits to come taken back, each pad's sound and pan as its controls set them, the pad metered, and how to stop. */
export interface KitSound {
  /** The kit's audio clock, asked for at the first call, which a gesture makes; none where there is no context. */
  clock: () => AudioContext | undefined;
  dispose: () => void;
  /** Takes back the hits told and not heard yet, as a stop does: a drum ringing now rings on. */
  hush: () => void;
  /** Measures the pad `target`'s output into the levels, after its devices and its mix: the pad chosen. */
  meter: (target: string) => void;
  /** Sets the pad `target` between the speakers, from -1 (left) to 1 (right), what rings now moving with it. */
  pan: (target: string, value: number) => void;
  /** Sounds a pad struck, and lets it go: a drum rings for its decay, so a pad let go changes nothing, while an instrument stops. */
  play: (event: TriggerEvent) => void;
  /** Sounds the pad `target` at `velocity` (0 to 1), at `at` on the kit's clock or now, and lets it go `length` seconds later when given. */
  strike: (
    target: string,
    velocity: number,
    at?: number,
    length?: number
  ) => void;
  /** Sets the instrument at the head of the pad `target`'s chain to `state`, heard from its next hit, its volume at once. */
  update: (target: string, state: DrumSynthState) => void;
}

/**
 * The kit `rack` heard from the page, through a drum rack's engine
 * (`createDrumRackEngine`): each pad's chain, its instrument (a Drum Synth),
 * its effects (the room of the snare and the clap) and its mix, with its
 * choke group, into a master bus. Its audio is made on the `context` the first
 * strike asks for, which a gesture makes, since a page sounds only after one
 * (`() => webAudio.getContext()` for the page's own). That strike builds its
 * own pad's chain, and the others are built one an idle moment after, so a
 * first hit builds no room it does not play through. Its pads play the
 * devices `find` finds: the kit's own by default, a Drum Synth and a reverb,
 * or `libraryDevice` for any device of the library. Each pad's sound and pan
 * start where the rack has them and follow what `update` and `pan` set, before
 * the audio is made too; the pad `meter` names is measured into `levels`.
 * Where there is no context, as in a test, it stays silent; disposed, it
 * leaves the context running for the rest of the page.
 */
export function createKitSound(
  rack: Rack,
  {
    context,
    find = kitDevice,
    levels,
  }: {
    context: () => AudioContext | null;
    /** The devices its pads may play: the kit's own, a Drum Synth and a reverb, by default; `libraryDevice` for any device of the library. */
    find?: FindDevice;
    levels?: Pick<Levels, "listen">;
  }
): KitSound {
  /** The rack as the pads' sounds and pans are set: what the engine plays. */
  let current = rack;
  let made: {
    bus: MasterBus;
    ctx: AudioContext;
    engine: DrumRackEngine;
  } | null = null;
  let hits = 0;
  let metered: string | undefined;
  let unmeter: (() => void) | undefined;
  const listen = () => {
    unmeter?.();
    unmeter = undefined;
    const node =
      metered === undefined ? undefined : made?.engine.chainOutput(metered);
    if (node && levels) {
      unmeter = levels.listen(node);
    }
  };
  const ready = () => {
    const ctx = made ? null : context();
    if (ctx) {
      const bus = createMasterBus(ctx, LEVEL);
      const engine = createDrumRackEngine(ctx, find);
      engine.output.connect(bus.input);
      engine.update(current);
      made = { bus, ctx, engine };
      listen();
    }
    made?.ctx.resume().catch(() => undefined);
    return made;
  };
  const noteOf = (target: string) =>
    current.chains.find((chain) => chain.id === target)?.pad?.note;
  const setRack = (next: Rack) => {
    current = next;
    made?.engine.update(next);
  };
  const strike: KitSound["strike"] = (target, velocity, when, length) => {
    const note = noteOf(target);
    const sound = note === undefined ? null : ready();
    if (!sound || note === undefined) {
      return;
    }
    // The first hit waits for the bus's limiter, which would take most of it.
    const at = Math.max(sound.ctx.currentTime, sound.bus.settledAt, when ?? 0);
    hits += 1;
    const id = `hit-${hits}`;
    sound.engine.noteOn({ pitch: note, velocity }, at, id);
    if (length !== undefined) {
      sound.engine.noteOff(at + length, id);
    }
  };
  return {
    clock: () => ready()?.ctx,
    dispose: () => {
      unmeter?.();
      unmeter = undefined;
      made?.engine.dispose();
      made?.bus.dispose();
      made = null;
    },
    hush: () => {
      if (made) {
        made.engine.release(made.ctx.currentTime);
      }
    },
    meter: (target) => {
      metered = target;
      listen();
    },
    pan: (target, value) =>
      setRack(
        withChain(current, target, (chain) => ({
          ...chain,
          mix: { ...UNITY, ...chain.mix, pan: value },
        }))
      ),
    play: ({ target, type, velocity }) => {
      const note = noteOf(String(target));
      if (type === "on") {
        const sound = note === undefined ? null : ready();
        if (sound && note !== undefined) {
          const at = Math.max(sound.ctx.currentTime, sound.bus.settledAt);
          sound.engine.noteOn({ pitch: note, velocity }, at, `pad-${target}`);
        }
      } else if (made) {
        made.engine.noteOff(made.ctx.currentTime, `pad-${target}`);
      }
    },
    strike,
    update: (target, state) =>
      setRack(
        withChain(current, target, (chain) => ({
          ...chain,
          devices: chain.devices.map((device) =>
            device.instrument ? { ...device, state } : device
          ),
        }))
      ),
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
    // An instrument is let go a step later; a drum rings for its decay.
    play: (step, at) =>
      sound.strike(
        step.lane,
        step.velocity ?? STEP_VELOCITY,
        at,
        (step.length * 60) / Number(transport.tempo.get())
      ),
    sequence: pattern,
    transport,
  }).dispose;
}
