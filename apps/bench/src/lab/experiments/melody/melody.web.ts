import "@/components/audio-ui/piano-roll/web";
import type { Sequence } from "@/models/sequence";
import { bindSequence } from "@/models/web";

/** The parts of `audio-ui-piano-roll`, as a page writes them. */
const PARTS = [
  "audio-ui-piano-roll-rows",
  "audio-ui-piano-roll-notes",
  "audio-ui-piano-roll-marquee",
];

/** The melody as `audio-ui-piano-roll`, bound to the sequence. Returns it, and how to take it away. */
export function mountMelodyElements(into: Element, sequence: Sequence) {
  const roll = document.createElement("audio-ui-piano-roll");
  roll.className = "block h-72 w-[32rem]";
  const grid = document.createElement("audio-ui-piano-roll-grid");
  grid.setAttribute("aria-label", "Notes");
  grid.className = "relative block h-full";
  for (const tag of PARTS) {
    grid.append(document.createElement(tag));
  }
  roll.append(grid);
  into.append(roll);
  const unbind = bindSequence(roll, sequence);
  return {
    elements: { roll },
    remove: () => {
      unbind();
      roll.remove();
    },
  };
}
