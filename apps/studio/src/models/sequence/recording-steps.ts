import type { Recording } from "@/models/recording";

/** What marks a step being recorded. */
const RECORDED = "data-recorded";

/**
 * Marks the steps being recorded on the step grid in `root`, the same in
 * every view: each hit of the pass going on, on the step nearest it in its
 * pad's row (`rowOf` names the row of a note), one rounding up to the end
 * coming round to the start, a frame after it came (`data-recorded` on the
 * cell); none once the pass is written or the recording stops. A grid drawn
 * again gets them again. Returns how to stop.
 */
export function bindRecordingSteps(
  root: HTMLElement,
  recording: Pick<Recording, "notes" | "subscribe">,
  {
    length,
    rowOf,
    step,
  }: {
    /** The beats the grid lasts, now. */
    length: () => number;
    rowOf: (pitch: number) => string | undefined;
    /** The beats a step lasts. */
    step: number;
  }
) {
  let frame = 0;
  const marked = () => root.querySelectorAll(`[${RECORDED}]`);
  const paint = () => {
    frame = 0;
    const live = recording.notes();
    const steps = Math.round(length() / step);
    const hit = new Set<Element>();
    for (const note of live?.notes ?? []) {
      const row = rowOf(note.pitch);
      const at = Math.round(((live?.at ?? 0) + note.at) / step) % steps;
      const cell = row
        ? root.querySelector(
            `[data-slot="sequencer-cell"][aria-label="${row}, step ${at + 1}"]`
          )
        : null;
      if (cell) {
        hit.add(cell);
      }
    }
    for (const cell of marked()) {
      if (!hit.has(cell)) {
        cell.removeAttribute(RECORDED);
      }
    }
    for (const cell of hit) {
      cell.setAttribute(RECORDED, "");
    }
  };
  const stop = recording.subscribe(() => {
    frame ||= requestAnimationFrame(paint);
  });
  return () => {
    stop();
    cancelAnimationFrame(frame);
    for (const cell of marked()) {
      cell.removeAttribute(RECORDED);
    }
  };
}
