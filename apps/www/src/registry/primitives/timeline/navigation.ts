/**
 * How the window moves on its own and under the wheel: pure, with no element.
 * The wheel scrolls through the tracks and, with Shift, through time; a
 * position that leaves the window turns the page; Z shows the selection.
 */

/**
 * How far a wheel with Shift held scrolls through time, in px, or `null` for
 * one the browser scrolls as it is (up and down through the tracks, sideways
 * through time) or that zooms (Ctrl or Cmd). A browser that turns a Shift
 * wheel sideways gives its delta in `deltaX`.
 */
export function wheelThroughTime({
  ctrlKey,
  deltaX,
  deltaY,
  metaKey,
  shiftKey,
}: Pick<WheelEvent, "ctrlKey" | "deltaX" | "deltaY" | "metaKey" | "shiftKey">):
  | number
  | null {
  return shiftKey && !(ctrlKey || metaKey) ? deltaX || deltaY || null : null;
}

/**
 * Where the window starts once the position moved from `previous` to `now`:
 * the position, when it played past the window's end, or when it jumped out
 * of it (a step longer than a quarter of the window: a seek, a marker gone
 * to). `null` when the window stays: the position is in it, or it plays on
 * out of it, as after a person scrolled away.
 */
export function pageTurn(
  previous: number,
  now: number,
  [from, to]: readonly [number, number]
): number | null {
  const inside = (at: number) => at >= from && at <= to;
  const jumped = Math.abs(now - previous) > (to - from) / 4;
  return inside(now) || !(inside(previous) || jumped) ? null : now;
}

/** The span of the clips selected, `[from, to]`, or `null` when none is. */
export function selectionSpan(
  clips: Iterable<{ length: number; selected: boolean; start: number }>
): [number, number] | null {
  let from = Number.POSITIVE_INFINITY;
  let to = Number.NEGATIVE_INFINITY;
  for (const { length, selected, start } of clips) {
    if (selected) {
      from = Math.min(from, start);
      to = Math.max(to, start + length);
    }
  }
  return to > from ? [from, to] : null;
}
