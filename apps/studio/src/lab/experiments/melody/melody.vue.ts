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
  frame.className = "h-full w-full overflow-hidden";
  into.append(frame);
  const app = createApp(
    defineComponent(() => {
      const props = useSequence(sequence);
      return () =>
        h(PianoRoll, {
          class: "h-full rounded-none border-0",
          gridLines: {
            accent: BEATS_PER_BAR,
            length: sequence.spec.length,
            step: GRID_STEP,
          },
          ...props.value.pianoRoll,
          snapStep: Math.max(sequence.spec.step, GRID_STEP),
          velocity: true,
        });
    })
  );
  app.mount(frame);
  // Opens on the notes, as the React roll does.
  const rows = createPitchAxis({ max, min });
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
  return {
    remove: () => {
      cancelAnimationFrame(frameId);
      app.unmount();
      frame.remove();
    },
  };
}
