import {
  createKeysPlayer,
  type KeysPlayer,
} from "@/lab/experiments/arrangement/keys-instrument";
import { createMasterBus, type MasterBus } from "@/lib/master-bus";
import type { Levels } from "@/models/signal/levels";
import type { PlayedNote } from "@/models/trigger/sustain";

/** The level the instrument plays at, under the bus's limiter. */
const LEVEL = 0.8;

/** The instrument as the page hears it: notes to start and end, its controls, and how to stop. */
export interface InstrumentSound {
  dispose: () => void;
  play: (note: PlayedNote) => void;
  /** Gives the synth its controls, heard on the notes sounding and the next. */
  update: (state: unknown) => void;
}

/**
 * The poly synth heard from the page, a voice per note, with the controls
 * last given, its output measured into `levels` before the page's bus, as a
 * plugin meters what it puts out: its audio is made at the first note, which
 * a gesture strikes, since a page sounds only after one. Where there is no
 * audio, as in a test, it stays silent.
 */
export function createInstrumentSound(levels: Levels): InstrumentSound {
  let made: {
    bus: MasterBus;
    ctx: AudioContext;
    player: KeysPlayer;
    unmeter: () => void;
  } | null = null;
  let controls: unknown;
  const ready = () => {
    if (!made && typeof AudioContext !== "undefined") {
      const ctx = new AudioContext({ latencyHint: "interactive" });
      const bus = createMasterBus(ctx, LEVEL);
      // The synth's output, after its volume: what its meter shows.
      const output = ctx.createGain();
      output.connect(bus.input);
      made = {
        bus,
        ctx,
        player: createKeysPlayer(ctx, "poly-synth", output),
        unmeter: levels.listen(output),
      };
      if (controls !== undefined) {
        made.player.update(controls);
      }
    }
    made?.ctx.resume().catch(() => undefined);
    return made;
  };
  return {
    dispose: () => {
      made?.unmeter();
      made?.player.dispose();
      made?.bus.dispose();
      made?.ctx.close().catch(() => undefined);
      made = null;
    },
    play: ({ on, target, velocity }) => {
      const sound = ready();
      if (!sound || typeof target !== "number") {
        return;
      }
      const at = sound.ctx.currentTime;
      if (on) {
        sound.player.noteOn({ pitch: target, velocity }, String(target), at);
      } else {
        sound.player.noteOff(String(target), at);
      }
    },
    update: (state) => {
      controls = state;
      made?.player.update(state);
    },
  };
}
