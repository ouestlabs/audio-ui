import type {
  WaveformEdit,
  WaveformGuide,
} from "@/components/audio-ui/waveform/core";
import { guidesOf, peakIn } from "@/components/audio-ui/waveform/core/guides";
import type { Edits } from "@/lab/experiments/transport/transport.edits";
import type { Audio } from "@/lab/experiments/transport/transport.sound";

/** Whose edits are marked over the sound once made: an agent's, anyone's, or no one's. */
export const GUIDED = ["agent", "every", "off"] as const;

export type Guided = (typeof GUIDED)[number];

/** The marks over the sound: those of the last edit made, until another, an undo or a press, or those an agent asked. */
export function createGuides(edits: Edits) {
  let guided: Guided = "agent";
  let guides: readonly WaveformGuide[] = [];
  const listeners = new Set<() => void>();
  const set = (next: readonly WaveformGuide[]) => {
    if (next.length || guides.length) {
      guides = next;
      for (const listener of listeners) {
        listener();
      }
    }
  };
  // Made again or taken back, the sound is not the one they were over.
  edits.subscribe(() => set([]));
  return {
    by: (next: Guided) => {
      guided = next;
      set([]);
    },
    clear: () => set([]),
    get: () => guides,
    /** Marks `edit`, made by `source` in the sound as `audio` was. */
    mark: (edit: WaveformEdit, source: string, audio: Audio | null) => {
      if (guided === "off" || (guided === "agent" && source !== "agent")) {
        return;
      }
      const { channels, duration } = audio ?? { channels: [], duration: 0 };
      const track = audio?.tracks?.find(({ name }) => name === edit.track);
      const peak = peakIn(track?.channels ?? channels, edit.range, duration);
      set(guidesOf(edit, { duration, peak }));
    },
    set,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type Guides = ReturnType<typeof createGuides>;
