import {
  createKeysPlayer,
  DEFAULT_KEYS_INSTRUMENT,
  type KeysPlayer,
} from "@/lab/experiments/arrangement/keys-instrument";
import { createMasterBus, type MasterBus } from "@/lib/master-bus";
import type { NoteEvent } from "@/models/recording";

/** The bus's gain: what the keys play at, before its limiter. */
const VOLUME = 0.8;

/**
 * What the melody's roll is heard through: the registry's electric piano, as
 * the arrangement's keys play it, into a bus of its own. The page's audio
 * starts at the first key played, in the gesture that plays it. Returns how
 * to play a key pressed or let go, now, and how to stop.
 */
export function createMelodySound() {
  let ctx: AudioContext | undefined;
  let bus: MasterBus | undefined;
  let keys: KeysPlayer | undefined;
  return {
    dispose: () => {
      keys?.dispose();
      bus?.dispose();
      ctx?.close().catch(() => undefined);
    },
    play: (event: NoteEvent) => {
      if (!ctx && event.on && typeof AudioContext !== "undefined") {
        ctx = new AudioContext({ latencyHint: "interactive" });
        bus = createMasterBus(ctx, VOLUME);
        keys = createKeysPlayer(ctx, DEFAULT_KEYS_INSTRUMENT, bus.input);
      }
      if (!(ctx && keys)) {
        return;
      }
      ctx.resume().catch(() => undefined);
      const id = `key-${event.pitch}`;
      if (event.on) {
        keys.noteOn(
          { pitch: event.pitch, velocity: event.velocity },
          id,
          ctx.currentTime
        );
      } else {
        keys.noteOff(id, ctx.currentTime);
      }
    },
  };
}
