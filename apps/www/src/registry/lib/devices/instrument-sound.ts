import type { Levels } from "@/models/signal/levels";
import type { PlayedNote } from "@/models/trigger/sustain";
import {
  createKeysPlayer,
  type KeysInstrumentId,
  type KeysPlayer,
} from "@/registry/lib/devices/keys-instrument";
import {
  createMasterBus,
  type MasterBus,
} from "@/registry/lib/devices/master-bus";

/** The level the instrument plays at, under the bus's limiter. */
const LEVEL = 0.8;

/** How many notes the instrument holds at once, a voice each: ten fingers and the notes Hold keeps. */
const VOICES = 16;

/** How long an instrument let go for another fades, in seconds: its notes gone without a click. */
const FADE_SECONDS = 0.03;

/** The instrument as the page hears it: notes to start and end, its controls, and how to stop. */
export interface InstrumentSound {
  dispose: () => void;
  play: (note: PlayedNote) => void;
  /** Gives the instrument its controls, heard on the notes sounding and the next. */
  update: (state: unknown) => void;
  /** Plays the instrument `id` from now on, at `state`: the notes sounding go on it at once, the one before fading out. */
  use: (id: KeysInstrumentId, state: unknown) => void;
}

/** An instrument's voices into the output, through a gain of their own that lets them fade. */
interface Voicing {
  gain: GainNode;
  player: KeysPlayer;
}

/**
 * The instrument chosen heard from the page, a voice per note, with the
 * controls last given, its output measured into `levels` before its bus, as
 * a plugin meters what it puts out. Its audio is made on the `context` the
 * first note asks for, which a gesture strikes, since a page sounds only
 * after one: `() => webAudio.getContext()` for the page's own. Another
 * instrument chosen plays the notes sounding at once, the one before fading
 * out in 30 ms. Where there is no context, as in a test, it stays silent;
 * disposed, it leaves the context running for the rest of the page.
 */
export function createInstrumentSound(
  levels: Levels,
  context: () => AudioContext | null
): InstrumentSound {
  let made: {
    bus: MasterBus;
    ctx: AudioContext;
    output: GainNode;
    unmeter: () => void;
    voicing: Voicing;
  } | null = null;
  let instrument: KeysInstrumentId = "poly-synth";
  let controls: unknown;
  // The notes sounding, by pitch, with their velocity: what another instrument plays on.
  const sounding = new Map<number, number>();
  const voice = (ctx: AudioContext, output: AudioNode): Voicing => {
    const gain = ctx.createGain();
    gain.connect(output);
    const player = createKeysPlayer(ctx, instrument, gain, VOICES);
    if (controls !== undefined) {
      player.update(controls);
    }
    return { gain, player };
  };
  const ready = () => {
    const ctx = made ? null : context();
    if (ctx) {
      const bus = createMasterBus(ctx, LEVEL);
      // The instrument's output, after its volume: what its meter shows.
      const output = ctx.createGain();
      output.connect(bus.input);
      made = {
        bus,
        ctx,
        output,
        unmeter: levels.listen(output),
        voicing: voice(ctx, output),
      };
    }
    made?.ctx.resume().catch(() => undefined);
    return made;
  };
  return {
    dispose: () => {
      made?.unmeter();
      made?.voicing.player.dispose();
      made?.output.disconnect();
      made?.bus.dispose();
      made = null;
      sounding.clear();
    },
    play: ({ on, target, velocity }) => {
      if (typeof target !== "number") {
        return;
      }
      if (on) {
        sounding.set(target, velocity);
      } else {
        sounding.delete(target);
      }
      const sound = ready();
      if (!sound) {
        return;
      }
      // The first note waits for the bus's limiter, which would take most of its start.
      const at = Math.max(sound.ctx.currentTime, sound.bus.settledAt);
      if (on) {
        sound.voicing.player.noteOn(
          { pitch: target, velocity },
          String(target),
          at
        );
      } else {
        sound.voicing.player.noteOff(String(target), at);
      }
    },
    update: (state) => {
      controls = state;
      made?.voicing.player.update(state);
    },
    use: (id, state) => {
      controls = state;
      if (id === instrument) {
        made?.voicing.player.update(state);
        return;
      }
      instrument = id;
      if (!made) {
        return;
      }
      const { ctx, output, voicing: before } = made;
      const at = ctx.currentTime;
      before.gain.gain.setTargetAtTime(0, at, FADE_SECONDS / 3);
      setTimeout(
        () => {
          before.player.dispose();
          before.gain.disconnect();
        },
        FADE_SECONDS * 4 * 1000
      );
      made.voicing = voice(ctx, output);
      for (const [pitch, velocity] of sounding) {
        made.voicing.player.noteOn({ pitch, velocity }, String(pitch), at);
      }
    },
  };
}
