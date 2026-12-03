/** How a drag follows the pointer, finely or onto the cues, and how far a time is from what is selected: pure. */

import type { Stretch } from "./cues";

/** How far a fine drag goes for what the pointer does. */
export const FINE = 0.25;

/** What a drag is measured from: the pointer's own time (or pixel), where the drag was then, and whether it goes finely. */
export interface Pull {
  at: number;
  fine: boolean;
  to: number;
}

type Snap = (value: number) => number;

/** Where a drag is with the pointer at `raw`: onto what `snap` finds, or nothing when it goes finely. */
export function landed(pull: Pull, raw: number, snap: Snap) {
  const free = pull.to + (raw - pull.at) * (pull.fine ? FINE : 1);
  return pull.fine ? free : snap(free);
}

/** The same drag, going finely or not from where it is now: it never jumps back under the pointer. */
export const turned = <Held extends Pull>(
  pull: Held,
  raw: number,
  fine: boolean,
  snap: Snap
): Held => ({ ...pull, at: raw, fine, to: landed(pull, raw, snap) });

/** Follows a drag from `start`: gives where it is for each place of the pointer, `fine` read at each. */
export function followDrag(start: Pull, snap: Snap) {
  let pull = start;
  let last = start.at;
  return (raw: number, fine: boolean) => {
    if (fine !== pull.fine) {
      pull = turned(pull, last, fine, snap);
    }
    last = raw;
    return landed(pull, raw, snap);
  };
}

/** The stretches between `time` and `[start, end]`: to the nearer end, or to both from inside; none on an end. */
export function measured(time: number, [start, end]: Stretch): Stretch[] {
  if (time > end) {
    return [[end, time]];
  }
  if (time < start) {
    return [[time, start]];
  }
  return time > start && time < end
    ? [
        [start, time],
        [time, end],
      ]
    : [];
}
