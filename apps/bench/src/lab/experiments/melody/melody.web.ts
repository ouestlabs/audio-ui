import "@/components/audio-ui/piano/web";
import "@/components/audio-ui/piano-roll/web";
import { createPitchAxis } from "@/models/plane";
import type { Sequence } from "@/models/sequence";
import { bindSequence } from "@/models/web";

/** A bar is four beats: the grid is firmer there. */
const BEATS_PER_BAR = 4;

/** The beats between two lines of the drawn grid: what a note snaps to, never finer than the sequence's step. */
const GRID_STEP = 1;

/** How many frames the roll waits for its rows before it gives up opening on its notes. */
const OPEN_FRAMES = 60;

/**
 * The melody as `audio-ui-piano-roll`, which composes the React roll's own
 * anatomy: the keys down the left edge, the grid beside them. Returns it, and
 * how to take it away.
 */
export function mountMelodyElements(into: Element, sequence: Sequence) {
  const { max = 127, min = 0 } = sequence.spec.range ?? {};
  const roll = document.createElement("audio-ui-piano-roll");
  roll.className = "h-full rounded-none border-0";
  roll.setAttribute("velocity", "");
  roll.setAttribute(
    "grid-lines",
    JSON.stringify({
      accent: BEATS_PER_BAR,
      length: sequence.spec.length,
      step: GRID_STEP,
    })
  );
  // The scroller around the roll, as in the React bench.
  const frame = document.createElement("div");
  frame.className = "h-full w-full overflow-hidden";
  frame.append(roll);
  into.append(frame);
  // Opens on the notes, as the React roll does.
  const rows = createPitchAxis({ max, min });
  // The rows are drawn a frame or two after the parts bind: wait until there is something to scroll.
  let waited = 0;
  let frameId = 0;
  const open = () => {
    const scroller =
      frame.querySelector<HTMLElement>('[data-slot="piano-roll-scroller"]') ??
      frame;
    if (scroller.scrollHeight > scroller.clientHeight) {
      scroller.scrollTop = rows.scrollToShow(
        sequence.get().map((item) => Number(item.lane)),
        scroller.clientHeight
      );
    } else if (waited < OPEN_FRAMES) {
      waited += 1;
      frameId = requestAnimationFrame(open);
    }
  };
  open();
  const unbind = bindSequence(roll, sequence);
  Object.assign(roll, { snapStep: Math.max(sequence.spec.step, GRID_STEP) });
  return {
    elements: { roll },
    remove: () => {
      unbind();
      cancelAnimationFrame(frameId);
      frame.remove();
    },
  };
}
