import {
  ROW_PROPERTY,
  ROWS_PROPERTY,
} from "@/registry/primitives/piano-roll/rows";
import { UNIT_PROPERTY } from "@/registry/primitives/timeline/layout";
import type { Recording } from "../recording";

/** The stretch being recorded over the notes, in the recording colour, over what is there. */
const TAKE_CLASS =
  "pointer-events-none absolute inset-y-0 z-10 bg-destructive/10";
/** A note being recorded, on its row, in the recording colour. */
const NOTE_CLASS =
  "pointer-events-none absolute z-10 rounded-[2px] bg-destructive/80";

/**
 * Draws the notes being recorded over the piano roll in `root`, the same in
 * every view: the stretch recorded so far (`data-recording-take`) and each
 * note on its row (`data-recording-note`), one held growing until it is let
 * go, a frame after more came, in the recording colour. Each is placed in the
 * roll's grid as its notes are, in its unit, which may be a share of the
 * grid's width. A note whose row the roll does not show, folded away, is not
 * drawn. A grid drawn again gets them again. Returns how to stop.
 */
export function bindRecordingNotes(
  root: HTMLElement,
  recording: Pick<Recording, "notes" | "subscribe">
) {
  let frame = 0;
  let take: HTMLElement | undefined;
  const marks: HTMLElement[] = [];

  const drop = () => {
    take?.remove();
    take = undefined;
    for (const mark of marks.splice(0)) {
      mark.remove();
    }
  };

  const paint = () => {
    frame = 0;
    const live = recording.notes();
    const grid = root.querySelector<HTMLElement>(
      '[data-slot="piano-roll-grid"]'
    );
    if (!(live && grid)) {
      drop();
      return;
    }
    if (take?.parentElement !== grid) {
      drop();
      take = document.createElement("div");
      take.className = TAKE_CLASS;
      take.setAttribute("aria-hidden", "true");
      take.setAttribute("data-recording-take", "");
      grid.appendChild(take);
    }
    take.style.left = `calc(var(${UNIT_PROPERTY}) * ${live.at})`;
    take.style.width = `calc(var(${UNIT_PROPERTY}) * ${live.length})`;
    while (marks.length < live.notes.length) {
      const mark = document.createElement("div");
      mark.className = NOTE_CLASS;
      mark.setAttribute("aria-hidden", "true");
      mark.setAttribute("data-recording-note", "");
      grid.appendChild(mark);
      marks.push(mark);
    }
    while (marks.length > live.notes.length) {
      marks.pop()?.remove();
    }
    live.notes.forEach((note, index) => {
      const mark = marks[index] as HTMLElement;
      // On the row the roll draws the pitch on: none while it is folded away.
      const row = root
        .querySelector<HTMLElement>(
          `[data-slot="piano-roll-row"][data-pitch="${note.pitch}"]`
        )
        ?.style.getPropertyValue(ROW_PROPERTY);
      mark.hidden = !row;
      mark.style.left = `calc(var(${UNIT_PROPERTY}) * ${live.at + note.at})`;
      mark.style.width = `calc(var(${UNIT_PROPERTY}) * ${note.length})`;
      mark.style.top = `calc(100% * ${row || 0} / var(${ROWS_PROPERTY}))`;
      mark.style.height = `calc(100% / var(${ROWS_PROPERTY}))`;
    });
  };

  paint();
  const unsubscribe = recording.subscribe(() => {
    frame ||= requestAnimationFrame(paint);
  });
  return () => {
    unsubscribe();
    cancelAnimationFrame(frame);
    drop();
  };
}
