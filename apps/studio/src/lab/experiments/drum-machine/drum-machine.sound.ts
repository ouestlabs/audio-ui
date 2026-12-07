import type { DrumSynthState } from "@/components/audio-ui/devices/drum-synth/device";
import {
  createDrumSynthEngine,
  type DrumSynthEngine,
} from "@/components/audio-ui/devices/drum-synth/engine";
import {
  type ReverbState,
  reverbDevice,
} from "@/components/audio-ui/devices/reverb/device";
import {
  createReverbEngine,
  type ReverbEngine,
} from "@/components/audio-ui/devices/reverb/engine";
import type { Rack, RackChain } from "@/lib/arrangement";
import { createMasterBus, type MasterBus } from "@/lib/master-bus";
import { createStepPlayer } from "@/models/player/steps";
import type { Sequence } from "@/models/sequence";
import type { Transport } from "@/models/transport";
import type { TriggerEvent } from "@/models/trigger";

/** The level the kit plays at, under the bus's limiter. */
const LEVEL = 0.8;

/** How fast a choked pad falls silent, as a time constant in seconds, as the registry's drum rack chokes one. */
const CHOKE_SECONDS = 0.01;

/** The kit as the page hears it: a pad struck now or at a time of its clock, the hits to come taken back, and how to stop. */
export interface KitSound {
  /** The kit's audio clock, made at the first call, which a gesture makes; none where there is no audio. */
  clock: () => AudioContext | undefined;
  dispose: () => void;
  /** Takes back the hits told and not heard yet, as a stop does: a drum ringing now rings on. */
  hush: () => void;
  /** Sounds a pad struck: a drum rings for its decay, so a pad let go changes nothing. */
  play: (event: TriggerEvent) => void;
  /** Sounds the pad `target` at `velocity` (0 to 1), at `at` on the kit's clock, or now. */
  strike: (target: string, velocity: number, at?: number) => void;
}

/** A pad's sound: its Drum Synth, the gain its choke group closes, its room, if it plays in one, and when its hits to come sound. */
interface PadVoice {
  choke: GainNode;
  engine: DrumSynthEngine;
  /** The times of the hits told and not heard yet, on the kit's clock. */
  pending: number[];
  room?: ReverbEngine;
}

/** A pad's chain made on `ctx` into `output`: its Drum Synth, its choke's gain, its pan, then its room. */
function padVoice(
  ctx: AudioContext,
  chain: RackChain,
  output: AudioNode
): PadVoice | undefined {
  const synth = chain.devices.find((device) => device.instrument);
  if (!synth) {
    return;
  }
  const engine = createDrumSynthEngine(ctx, synth.state as DrumSynthState);
  const choke = ctx.createGain();
  const pan = ctx.createStereoPanner();
  pan.pan.value = chain.mix?.pan ?? 0;
  engine.output.connect(choke).connect(pan);
  const roomed = chain.devices.find(
    (device) => device.device === reverbDevice.id
  );
  if (!roomed) {
    pan.connect(output);
    return { choke, engine, pending: [] };
  }
  const room = createReverbEngine(ctx, roomed.state as ReverbState);
  pan.connect(room.input);
  room.output.connect(output);
  return { choke, engine, pending: [], room };
}

/**
 * The kit `rack` heard from the page, a pad's Drum Synth per hit, each
 * through its pan and, for the snare and the clap, its room: its audio is made
 * at the first strike, which a gesture makes, since a page sounds only after
 * one. A hit on a pad of a choke group cuts the others of it short, as the
 * closed hat cuts the open one. Where there is no audio, as in a test, it
 * stays silent.
 */
export function createKitSound(rack: Rack): KitSound {
  let made: {
    bus: MasterBus;
    ctx: AudioContext;
    voices: Map<string, PadVoice>;
  } | null = null;
  const ready = () => {
    if (!made && typeof AudioContext !== "undefined") {
      const ctx = new AudioContext({ latencyHint: "interactive" });
      const bus = createMasterBus(ctx, LEVEL);
      const voices = new Map<string, PadVoice>();
      for (const chain of rack.chains) {
        const voice = padVoice(ctx, chain, bus.input);
        if (voice) {
          voices.set(chain.id, voice);
        }
      }
      made = { bus, ctx, voices };
    }
    made?.ctx.resume().catch(() => undefined);
    return made;
  };
  const strike = (target: string, velocity: number, when = 0) => {
    const chain = rack.chains.find((each) => each.id === target);
    const sound = chain ? ready() : null;
    const voice = sound?.voices.get(target);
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
      for (const voice of made?.voices.values() ?? []) {
        voice.engine.dispose();
        voice.room?.dispose();
      }
      made?.bus.dispose();
      made?.ctx.close().catch(() => undefined);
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
    play: ({ target, type, velocity }) => {
      if (type === "on") {
        strike(String(target), velocity);
      }
    },
    strike,
  };
}

/** The level a step plays at when it has none of its own, as the grid draws it. */
const STEP_VELOCITY = 0.8;

/**
 * Plays `pattern` through the kit as `transport` goes, round its loop, each
 * step its pad (the row it is in) at its velocity, on the kit's clock; a stop
 * takes back the hits not heard yet. Returns how to stop.
 */
export function playPattern(
  sound: KitSound,
  {
    pattern,
    transport,
  }: {
    pattern: Pick<Sequence, "get">;
    transport: Pick<Transport, "beat" | "state" | "subscribe" | "tempo">;
  }
) {
  return createStepPlayer({
    clock: sound.clock,
    hush: sound.hush,
    play: (step, at) =>
      sound.strike(step.lane, step.velocity ?? STEP_VELOCITY, at),
    sequence: pattern,
    transport,
  }).dispose;
}
