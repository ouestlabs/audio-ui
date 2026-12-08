/** The gain line: points joined by lines, in decibels over time, flat past its ends: pure. */

/** A point of the gain line: its time, in `duration` units, and its gain in decibels. */
export type WaveformGainPoint = readonly [time: number, db: number];

type Line = readonly WaveformGainPoint[];

/** The gains the line goes between: the first at the middle of a row, the last at its edges. */
export const LINE_LEAST = -36;
export const LINE_MOST = 12;
export const LINE_SPAN = LINE_MOST - LINE_LEAST;

const within = (value: number, least: number, most: number) =>
  Math.min(Math.max(value, least), most);

/** A gain as the line holds it: to a hundredth of a decibel, between its ends. */
export const lineGain = (db: number) =>
  Math.round(within(db, LINE_LEAST, LINE_MOST) * 100) / 100 || 0;

/** The points as the line holds them: in order, inside the sound and its gains. */
export const lineOf = (points: Line, duration: number): Line =>
  points
    .filter(([time, db]) => Number.isFinite(time) && !Number.isNaN(db))
    .map(([time, db]) => [within(time, 0, duration), lineGain(db)] as const)
    .toSorted((a, b) => a[0] - b[0]);

/** The gain at a time, in decibels: 0 with no points. */
export function gainAt(points: Line, time: number) {
  const next = points.findIndex((point) => point[0] >= time);
  const before = points[next < 0 ? points.length - 1 : next - 1];
  const after = points[next];
  if (!(before && after)) {
    return (before ?? after)?.[1] ?? 0;
  }
  const share = (time - before[0]) / (after[0] - before[0] || 1);
  return before[1] + (after[1] - before[1]) * share;
}

/** The line with a point more, and which it is. */
export function withPoint(points: Line, point: WaveformGainPoint) {
  const found = points.findIndex(([time]) => time > point[0]);
  const index = found < 0 ? points.length : found;
  return { index, points: points.toSpliced(index, 0, point) };
}

/** The line with a point elsewhere, no further than the points beside it. */
export const withMoved = (
  points: Line,
  index: number,
  [time, db]: WaveformGainPoint,
  duration: number
): Line =>
  points.with(index, [
    within(
      time,
      points[index - 1]?.[0] ?? 0,
      points[index + 1]?.[0] ?? duration
    ),
    lineGain(db),
  ]);

/** What of the line is under `[time, db]`, within reach: a point by its index, the nearest, `"line"` between two, or `null`. */
export function lineUnder(
  points: Line,
  [time, db]: WaveformGainPoint,
  reach: { db: number; time: number }
) {
  let found: number | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (const [index, point] of points.entries()) {
    const across = Math.abs(point[0] - time) / reach.time;
    const up = Math.abs(point[1] - db) / reach.db;
    const away = Math.hypot(across, up);
    if (across <= 1 && up <= 1 && away < least) {
      found = index;
      least = away;
    }
  }
  if (found !== null) {
    return found;
  }
  return Math.abs(gainAt(points, time) - db) <= reach.db ? "line" : null;
}

/** The decibels a step of a changed line is drawn in. */
const DRAWN_STEP = 0.5;

/** How much louder the sound drawn goes for the line to be `next` where it was `before`: stretches of one gain, over the whole sound. */
export function lineChange(before: Line, next: Line, duration: number) {
  const times = [0, ...before, ...next, duration].map((each) =>
    typeof each === "number" ? each : each[0]
  );
  const ends = [...new Set(times)].toSorted((a, b) => a - b);
  const change = (time: number) => gainAt(next, time) - gainAt(before, time);
  const stretches: { db: number; from: number; to: number }[] = [];
  const add = (from: number, to: number, db: number) => {
    const last = stretches.at(-1);
    if (last && last.db === db) {
      last.to = to;
    } else {
      stretches.push({ db, from, to });
    }
  };
  ends.slice(1).forEach((end, index) => {
    const start = ends[index] ?? 0;
    // Read inside: two points at one time make a step there.
    const near = (end - start) * 1e-6;
    const first = change(start + near);
    const last = change(end - near);
    const steps = Math.max(1, Math.ceil(Math.abs(last - first) / DRAWN_STEP));
    for (let step = 0; step < steps; step += 1) {
      const at = (share: number) => start + (end - start) * share;
      const db = first + (last - first) * ((step + 0.5) / steps);
      add(at(step / steps), at((step + 1) / steps), Math.round(db * 1e3) / 1e3);
    }
  });
  return stretches;
}
