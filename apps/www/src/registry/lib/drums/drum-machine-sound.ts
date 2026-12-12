import type { Rack } from "@/models/chain/rack";
import type { Parameter } from "@/models/parameter";
import { createStepPlayer } from "@/models/player/steps";
import { type Sequence, unfoldSteps } from "@/models/sequence";
import type { Levels } from "@/models/signal/levels";
import type { Transport } from "@/models/transport";
import type { TriggerEvent } from "@/models/trigger";
import { drumSynthDevice } from "@/registry/bases/devices/drum-synth/device";
import { createDrumSynthEngine } from "@/registry/bases/devices/drum-synth/engine";
import { reverbDevice } from "@/registry/bases/devices/reverb/device";
import { createReverbEngine } from "@/registry/bases/devices/reverb/engine";
import {
  createMasterBus,
  type MasterBus,
} from "@/registry/lib/devices/master-bus";
import { type FindDevice, playableDevice } from "@/registry/lib/devices/rack";
import {
  type Kit,
  type KitRecording,
  swungStart,
} from "@/registry/lib/drums/drum-machine";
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

/** The kit as the page hears it: a pad struck now or at a time of its clock, the hits to come taken back, each pad's sound and pan as its controls set them, the pad metered, and how to stop. */
export interface KitSound {
  /** The kit's audio clock, asked for at the first call, which a gesture makes; none where there is no context. */
  clock: () => AudioContext | undefined;
  dispose: () => void;
  /** Takes back the hits told and not heard yet, as a stop does: a drum ringing now rings on. */
  hush: () => void;
  /** Measures the pad `target`'s output into the levels, after its devices and its mix: the pad chosen. */
  meter: (target: string) => void;
  /** Sounds a pad struck, and lets it go: a drum rings for its decay, so a pad let go changes nothing, while an instrument stops. */
  play: (event: TriggerEvent) => void;
  /** Plays the rack `rack` from now on: its rows, their instruments, effects and mixes, a change heard from its next hit, a volume or a pan at once. */
  setRack: (rack: Rack) => void;
  /** The recordings the rack's pads name, by id: what a pad that plays one plays. */
  setRecordings: (recordings: ReadonlyMap<string, KitRecording>) => void;
  /** Sounds the pad `target` at `velocity` (0 to 1), at `at` on the kit's clock or now, and lets it go `length` seconds later when given. */
  strike: (
    target: string,
    velocity: number,
    at?: number,
    length?: number
  ) => void;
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
 * or `libraryDevice` for any device of the library. It plays `rack`, then the
 * rack `setRack` gives it, before the audio is made too; the pad `meter`
 * names is measured into `levels`.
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
  let held: ReadonlyMap<string, KitRecording> = new Map();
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
      engine.update(current, undefined, held);
      made = { bus, ctx, engine };
      listen();
    }
    made?.ctx.resume().catch(() => undefined);
    return made;
  };
  const noteOf = (target: string) =>
    current.chains.find((chain) => chain.id === target)?.pad?.note;
  const setRack = (next: Rack) => {
    if (next === current) {
      return;
    }
    current = next;
    made?.engine.update(next, undefined, held);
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
    setRack,
    setRecordings: (recordings) => {
      if (recordings === held) {
        return;
      }
      held = recordings;
      made?.engine.update(current, undefined, held);
    },
    strike,
  };
}

/**
 * Keeps the kit's sound on the kit's rows: it plays their rack as it is now,
 * a row added, taken away or moved, and a row's sound, mix or pan, as a
 * person, the agent, a kit loaded or an undo changes them, and the
 * recordings the rows play as they are loaded. Returns how to stop.
 */
export function followRows(
  sound: Pick<KitSound, "setRack" | "setRecordings">,
  { rack, recordings, tracks }: Pick<Kit, "rack" | "recordings" | "tracks">
) {
  sound.setRecordings(recordings.get());
  sound.setRack(rack());
  const stops = [
    tracks.subscribe(() => sound.setRack(rack())),
    recordings.subscribe(() => sound.setRecordings(recordings.get())),
  ];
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
    pattern: Pick<Sequence, "get" | "lanes" | "length" | "spec">;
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
    // A row of its own length plays its steps again from its own end, starting again with the pattern.
    sequence: { get: () => unfoldSteps(pattern) },
    transport,
  }).dispose;
}
