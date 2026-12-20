import type { NoteLevel } from "./edits";

/** A label on the scale beside a velocity lane, and how far up the lane it stands, in percent. */
export interface ScaleMark {
  /** How far up the lane it stands, from 0 to 100. */
  at: number;
  label: string;
}

/** How many px apart the labels stay, so they never touch. */
const LABEL_GAP = 13;

/**
 * The velocities the scale labels, in MIDI's 1…127: every 16 when the lane is
 * tall enough, else every 32 or 64, and only the ends when it is short.
 */
export function velocityMarks(height: number): number[] {
  const step = [16, 32, 64].find(
    (every) => (height * every) / 127 >= LABEL_GAP
  );
  if (!step) {
    return [127, 1];
  }
  const marks = [127];
  for (let mark = Math.floor(126 / step) * step; mark >= step; mark -= step) {
    marks.push(mark);
  }
  marks.push(1);
  return marks;
}

/** The chances the scale labels, in percent: every 25 when the lane is tall enough, else every 50, else the ends. */
export function chanceMarks(height: number): number[] {
  const step = [25, 50].find((every) => (height * every) / 100 >= LABEL_GAP);
  return step
    ? Array.from({ length: 100 / step + 1 }, (_, index) => 100 - index * step)
    : [100, 0];
}

/** What a lane of `height` px labels: velocities from 1 to 127, or with `level` `"chance"` chances in percent. */
export function scaleMarks(level: NoteLevel, height: number): ScaleMark[] {
  if (level === "chance") {
    return chanceMarks(height).map((mark) => ({
      at: mark,
      label: `${mark}%`,
    }));
  }
  return velocityMarks(height).map((mark) => ({
    at: (mark / 127) * 100,
    label: String(mark),
  }));
}
