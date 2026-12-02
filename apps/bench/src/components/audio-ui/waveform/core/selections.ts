/** Several ranges and carets at once, the active one last; a caret is a stretch of no length: pure. */

import type { Stretch } from "./cues";

export const isCaret = ([start, end]: Stretch) => start === end;

export const sameStretch = (a?: Stretch | null, b?: Stretch | null) =>
  a?.[0] === b?.[0] && a?.[1] === b?.[1];

/** Whether two take the same place: ranges that only touch stay apart, a caret goes into the range it touches. */
const meet = (a: Stretch, b: Stretch) =>
  isCaret(a) || isCaret(b)
    ? a[0] <= b[1] && a[1] >= b[0]
    : a[0] < b[1] && a[1] > b[0];

/** `others` with `next` beside them, last: what it meets goes into it. */
export function joined(others: readonly Stretch[], next: Stretch): Stretch[] {
  const apart: Stretch[] = [];
  let [start, end] = next;
  for (const other of others) {
    if (meet(other, next)) {
      start = Math.min(start, other[0]);
      end = Math.max(end, other[1]);
    } else {
      apart.push(other);
    }
  }
  return [...apart, [start, end]];
}

/** A list as it is held: each inside the sound, none over another, and empty for a caret alone. */
export function heldList(
  list: readonly Stretch[],
  duration: number
): Stretch[] {
  let held: Stretch[] = [];
  for (const [start, end] of list) {
    const inside = (time: number) => Math.min(Math.max(time, 0), duration);
    const [from, to] = [inside(start), inside(end)];
    held = joined(held, [Math.min(from, to), Math.max(from, to)]);
  }
  const [only] = held;
  return held.length === 1 && only && isCaret(only) ? [] : held;
}
