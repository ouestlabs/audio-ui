import type { Parameter } from "@/models/parameter";
import type { Target, Trigger } from "@/models/trigger";

/** A note for an engine to start or to end, and how hard. */
export interface PlayedNote {
  on: boolean;
  target: Target;
  velocity: number;
}

/**
 * Plays what `trigger` strikes through `play`, with a sustain: a note starts
 * as it is struck and ends as it is let go, unless the toggle `hold` is on,
 * which keeps it sounding until hold goes off, as a sustain pedal does. A
 * note struck again while it is kept ends first, then starts again. Returns
 * how to stop, ending the notes kept.
 */
export function bindSustain(
  trigger: Trigger,
  hold: Parameter,
  play: (note: PlayedNote) => void
): () => void {
  // The notes let go while hold is on, still sounding.
  const kept = new Set<Target>();
  const end = (target: Target) => play({ on: false, target, velocity: 0 });
  const endKept = () => {
    for (const target of kept) {
      end(target);
    }
    kept.clear();
  };
  const stops = [
    trigger.onNote((event) => {
      if (event.type === "on") {
        if (kept.delete(event.target)) {
          end(event.target);
        }
        play({ on: true, target: event.target, velocity: event.velocity });
      } else if (hold.get() === true) {
        kept.add(event.target);
      } else {
        play({ on: false, target: event.target, velocity: event.velocity });
      }
    }),
    hold.subscribe(() => {
      if (hold.get() !== true) {
        endKept();
      }
    }),
  ];
  return () => {
    for (const stop of stops) {
      stop();
    }
    endKept();
  };
}
