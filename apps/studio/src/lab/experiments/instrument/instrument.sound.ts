import {
  createKeysPlayer,
  type KeysPlayer,
} from "@/lab/experiments/arrangement/keys-instrument";
import { createMasterBus, type MasterBus } from "@/lib/master-bus";
import type { PlayedNote } from "@/models/trigger/sustain";

/** The level the instrument plays at, under the bus's limiter. */
const LEVEL = 0.8;

/** The instrument as the page hears it: notes to start and end, and how to stop. */
export interface InstrumentSound {
  dispose: () => void;
  play: (note: PlayedNote) => void;
}

/**
 * The poly synth heard from the page, a voice per note: its audio is made at
 * the first note, which a gesture strikes, since a page sounds only after
 * one. Where there is no audio, as in a test, it stays silent.
 */
export function createInstrumentSound(): InstrumentSound {
  let made: { bus: MasterBus; ctx: AudioContext; player: KeysPlayer } | null =
    null;
  const ready = () => {
    if (!made && typeof AudioContext !== "undefined") {
      const ctx = new AudioContext({ latencyHint: "interactive" });
      const bus = createMasterBus(ctx, LEVEL);
      made = {
        bus,
        ctx,
        player: createKeysPlayer(ctx, "poly-synth", bus.input),
      };
    }
    made?.ctx.resume().catch(() => undefined);
    return made;
  };
  return {
    dispose: () => {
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
  };
}
