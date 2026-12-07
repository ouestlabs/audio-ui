import type { Item } from "./index";

/**
 * Two clips of a track that overlap and crossfade, the one case where a track
 * plays two at once: the later clip keeps how long in `crossfade`, the earlier
 * one ends that long after it starts, and their fades last as long. Pure.
 */

/** Two places closer than this are one, in beats. */
const NEAR = 1e-6;
const endOf = (item: Item) => item.start + item.length;

/** A clip made to run from `from` to `to`, further out than it did: its source's start holds it, the far end of a reversed one. */
export function grownTo(item: Item, from: number, to: number): Item {
  const offset = item.offset ?? 0;
  const start = item.reversed ? from : Math.max(from, item.start - offset);
  const end = item.reversed ? Math.min(to, endOf(item) + offset) : to;
  return {
    ...item,
    length: end - start,
    offset: item.reversed
      ? offset + endOf(item) - end
      : offset + start - item.start,
    start,
  };
}

/** Whether `before` crossfades into `after`, as they are placed. */
export function isCrossed(before: Item, after: Item) {
  const shared = after.crossfade ?? 0;
  return (
    shared > 0 &&
    before.lane === after.lane &&
    before.id !== after.id &&
    Math.abs(endOf(before) - after.start - shared) < NEAR &&
    shared < Math.min(before.length, after.length) + NEAR
  );
}

/** The clip that crossfades into `item`, if any. */
export const crossedInto = (items: readonly Item[], item: Item) =>
  item.crossfade ? items.find((each) => isCrossed(each, item)) : undefined;

/** Two clips crossfading from `from` to `to`, as far as their sources go, or `undefined` when they do not reach. */
export function crossed(
  before: Item,
  after: Item,
  from: number,
  to: number
): [before: Item, after: Item] | undefined {
  const left = to > endOf(before) ? grownTo(before, before.start, to) : before;
  const right = from < after.start ? grownTo(after, from, endOf(after)) : after;
  const length = endOf(left) - right.start;
  if (length < NEAR || length > Math.min(left.length, right.length)) {
    return;
  }
  return [
    {
      ...left,
      fadeIn: Math.min(left.fadeIn ?? 0, left.length - length),
      fadeOut: length,
    },
    {
      ...right,
      crossfade: length,
      fadeIn: length,
      fadeOut: Math.min(right.fadeOut ?? 0, right.length - length),
    },
  ];
}

/** The later clip, its crossfade gone: what is left of it is a plain fade. */
const alone = ({ crossfade: _, ...item }: Item): Item => item;

/** Two clips that crossfaded, made to meet at `at` without it. */
export function uncrossed(
  before: Item,
  after: Item,
  at: number
): [before: Item, after: Item] {
  const cut = at - after.start;
  return [
    { ...before, fadeOut: 0, length: at - before.start },
    alone({
      ...after,
      fadeIn: 0,
      length: after.length - cut,
      offset: (after.offset ?? 0) + (after.reversed ? 0 : cut),
      start: at,
    }),
  ];
}

/** What becomes of a pair that crossfaded once either changed. */
function settled(before: Item, after: Item): [Item, Item] {
  const shared = after.crossfade ?? 0;
  const fadeIn = after.fadeIn ?? 0;
  const fadeOut = before.fadeOut ?? 0;
  const overlap = endOf(before) - after.start;
  // An edge trimmed, or a clip moved: the fades are as long as what they share.
  if (Math.abs(overlap - shared) > NEAR) {
    return overlap > NEAR &&
      overlap < Math.min(before.length, after.length) - NEAR
      ? [
          { ...before, fadeOut: overlap },
          { ...after, crossfade: overlap, fadeIn: overlap },
        ]
      : [before, alone(after)];
  }
  // A fade's handle dragged: the other clip's edge follows it.
  if (Math.abs(fadeIn - shared) > NEAR) {
    return fadeIn > NEAR
      ? [
          {
            ...before,
            fadeOut: fadeIn,
            length: after.start + fadeIn - before.start,
          },
          { ...after, crossfade: fadeIn },
        ]
      : uncrossed(before, after, after.start);
  }
  if (Math.abs(fadeOut - shared) > NEAR) {
    return fadeOut > NEAR
      ? (crossed(
          before,
          // Grown from where the two met, or cut to it.
          fadeOut > shared
            ? after
            : {
                ...uncrossed(before, after, endOf(before) - fadeOut)[1],
                fadeIn: fadeOut,
              },
          endOf(before) - fadeOut,
          endOf(before)
        ) ?? [before, after])
      : uncrossed(before, after, endOf(before));
  }
  return [before, after];
}

/** The clips after a change, each pair that crossfaded in `previous` following it. */
export function followCrossfades(
  previous: readonly Item[],
  next: readonly Item[]
): Item[] {
  const items = new Map(next.map((item) => [item.id, item]));
  for (const was of previous) {
    const partner = crossedInto(previous, was);
    const after = items.get(was.id);
    const before = partner && items.get(partner.id);
    if (
      before &&
      after?.crossfade &&
      before.lane === after.lane &&
      (before !== partner || after !== was)
    ) {
      const [left, right] = settled(before, after);
      items.set(left.id, left);
      items.set(right.id, right);
    }
  }
  return [...items.values()].sort(
    (a, b) => a.start - b.start || a.lane.localeCompare(b.lane)
  );
}

/** The clips without the crossfades whose other clip is gone or elsewhere. */
export function keptCrossfades(items: readonly Item[]): Item[] {
  return items.map((item) =>
    item.crossfade && !crossedInto(items, item) ? alone(item) : item
  );
}
