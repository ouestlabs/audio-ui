import type { PitchAxis } from "../plane";
import type { Sequence } from "../sequence";

/** How many frames a roll waits for its rows before it gives up opening on its notes. */
const OPEN_FRAMES = 60;
/** What scrolls a roll's rows: the timeline's viewport around it, or its own scroller. */
const ROLL_SCROLLER =
  '[data-slot="timeline-viewport"], [data-slot="piano-roll-scroller"]';
/** The lanes stuck under the rows, inside the same scroller: the rows under them are hidden. */
const ROLL_LANES = '[data-slot="piano-roll-lanes"]';
/** How much a turn of the wheel with Alt zooms a row's height. */
const ROW_ZOOM = 1.15;

/**
 * Binds the rows of a piano roll in `frame` to `rows`, the same in every
 * view: as tall as `rows` says (`--piano-roll-row-height`), opened on the
 * notes once drawn, a frame or more after the roll is made, and Alt and the
 * wheel zooming them around the pointer. Returns how to unbind.
 */
export function bindNoteRows(
  frame: HTMLElement,
  notes: Sequence,
  rows: PitchAxis
) {
  const scroller = () =>
    frame.querySelector<HTMLElement>(ROLL_SCROLLER) ?? frame;
  // Written before a scroll is read, so the rows are as tall as the scroll they are given.
  const tall = () =>
    frame.style.setProperty(
      "--piano-roll-row-height",
      `${rows.state().rowHeight}px`
    );
  tall();
  const stop = rows.subscribe(tall);
  let waited = 0;
  let frameId = 0;
  // The height it opened at: a panel that has just turned to it is not as tall yet as it will be, so it opens again until its height stays.
  let opened = 0;
  const open = () => {
    const at = scroller();
    const height = at.clientHeight;
    const drawn = at.scrollHeight > height;
    if (drawn && height === opened) {
      return;
    }
    if (drawn) {
      const lanes =
        at.querySelector<HTMLElement>(ROLL_LANES)?.offsetHeight ?? 0;
      at.scrollTop = rows.scrollToShow(
        notes.get().map((item) => Number(item.lane)),
        height - lanes
      );
      opened = height;
    }
    if (waited < OPEN_FRAMES) {
      waited += 1;
      frameId = requestAnimationFrame(open);
    }
  };
  open();
  const onWheel = (event: WheelEvent) => {
    if (!event.altKey) {
      return;
    }
    event.preventDefault();
    const at = scroller();
    at.scrollTop = rows.zoomAround(
      event.deltaY < 0 ? ROW_ZOOM : 1 / ROW_ZOOM,
      event.clientY - at.getBoundingClientRect().top,
      at.scrollTop
    );
  };
  frame.addEventListener("wheel", onWheel, { passive: false });
  return () => {
    cancelAnimationFrame(frameId);
    stop();
    frame.removeEventListener("wheel", onWheel);
  };
}
