import { createApp, defineComponent, h } from "vue";
import { PianoRoll } from "@/components/audio-ui/piano-roll/vue";
import { createPitchAxis } from "@/models/plane";
import type { Sequence } from "@/models/sequence";
import { useSequence } from "@/models/vue";

/** A bar is four beats: the grid is firmer there. */
const BEATS_PER_BAR = 4;

/** The beats between two lines of the drawn grid: what a note snaps to, never finer than the sequence's step. */
const GRID_STEP = 1;

/** How many frames the roll waits for its rows before it gives up opening on its notes. */
const OPEN_FRAMES = 60;

/**
 * The melody as a Vue piano roll, bound to the sequence as the React one is,
 * in a scroller of its own. Returns how to take it away.
 */
export function mountMelodyVue(into: Element, sequence: Sequence) {
  const { max = 127, min = 0 } = sequence.spec.range ?? {};
  const frame = document.createElement("div");
  frame.className = "w-[32rem] h-52 overflow-y-auto rounded-lg border";
  into.append(frame);
  const app = createApp(
    defineComponent(() => {
      const props = useSequence(sequence);
      return () =>
        h(PianoRoll, {
          class: "rounded-none border-0",
          gridLines: {
            accent: BEATS_PER_BAR,
            length: sequence.spec.length,
            step: GRID_STEP,
          },
          ...props.value.pianoRoll,
          snapStep: Math.max(sequence.spec.step, GRID_STEP),
        });
    })
  );
  app.mount(frame);
  // Opens on the notes, as the React roll does.
  const rows = createPitchAxis({ max, min });
  let waited = 0;
  let frameId = 0;
  const open = () => {
    if (frame.scrollHeight > frame.clientHeight) {
      frame.scrollTop = rows.scrollToShow(
        sequence.get().map((item) => Number(item.lane)),
        frame.clientHeight
      );
    } else if (waited < OPEN_FRAMES) {
      waited += 1;
      frameId = requestAnimationFrame(open);
    }
  };
  open();
  return {
    remove: () => {
      cancelAnimationFrame(frameId);
      app.unmount();
      frame.remove();
    },
  };
}
