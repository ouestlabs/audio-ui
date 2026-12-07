import type { Item } from "@/models/sequence";
import { crossed, crossedInto, uncrossed } from "@/models/sequence/crossfades";

/** The fade of an edge nobody gave a length, in beats: a sixteenth. */
const SHORT_FADE = 0.25;
/** Two places closer than this are one, in beats. */
const SAME_PLACE = 1e-6;
const endOf = (item: Item) => item.start + item.length;

/** A time selection, or `null` when clips are what is asked for: every edge of them. */
type Time = readonly [number, number] | null;

const isOver = (time: Time, edge: number) =>
  !time || (edge >= time[0] - SAME_PLACE && edge <= time[1] + SAME_PLACE);

/** Whether the clip plays into the one after it. */
const playsInto = (items: readonly Item[], item: Item) =>
  items.some((each) => crossedInto(items, each)?.id === item.id);

/** The clips that meet, crossfaded: where the time selection goes, or over `length` around where they meet. */
function crossfadesOf(
  found: readonly Item[],
  time: Time,
  length: number | undefined
) {
  const changed = new Map<string, Item>();
  for (const item of found) {
    const before = found.find(
      (each) =>
        each.lane === item.lane &&
        Math.abs(endOf(each) - item.start) < SAME_PLACE
    );
    if (!(before && isOver(time, item.start))) {
      continue;
    }
    const half = (length ?? SHORT_FADE) / 2;
    const [from, to] =
      time && length === undefined
        ? [Math.max(time[0], before.start), Math.min(time[1], endOf(item))]
        : [item.start - half, item.start + half];
    const pair = crossed(
      changed.get(before.id) ?? before,
      changed.get(item.id) ?? item,
      from,
      to
    );
    for (const each of pair ?? []) {
      changed.set(each.id, each);
    }
  }
  return changed;
}

/** A clip faded at its edges the time goes over, the ones it crossfades at left as they are. */
function fadedEdges(
  item: Item,
  time: Time,
  length: number | undefined,
  crossing: { in: boolean; out: boolean }
): Item {
  const start = isOver(time, item.start);
  const end = isOver(time, endOf(item));
  const both = start && end;
  /** What was given, how far over the edge the time goes, or a short one when it goes over both. */
  const lengthOf = (reach: number) =>
    length ?? (time && !both ? reach : SHORT_FADE);
  const next = { ...item };
  if (start && !crossing.in) {
    next.fadeIn = Math.min(
      lengthOf((time?.[1] ?? 0) - item.start),
      both ? item.length / 2 : item.length - (item.fadeOut ?? 0)
    );
  }
  if (end && !crossing.out) {
    next.fadeOut = Math.min(
      lengthOf(endOf(item) - (time?.[0] ?? 0)),
      item.length - (next.fadeIn ?? 0)
    );
  }
  return next;
}

const isSame = (a: Item, b: Item) =>
  (a.fadeIn ?? 0) === (b.fadeIn ?? 0) &&
  (a.fadeOut ?? 0) === (b.fadeOut ?? 0) &&
  a.crossfade === b.crossfade &&
  a.length === b.length &&
  a.start === b.start;

/** What `found`, of the clips `items`, become once faded: the ones that change. Pure. */
export function faded(
  items: readonly Item[],
  found: readonly Item[],
  time: Time,
  length?: number
): Item[] {
  const changed = crossfadesOf(found, time, length);
  const now = items.map((item) => changed.get(item.id) ?? item);
  return found
    .map((item) => {
      const held = changed.get(item.id) ?? item;
      // Its edges are where they were: a crossfade only made it reach further.
      const next = fadedEdges(held, time, length, {
        in: held.crossfade !== undefined,
        out: playsInto(now, held),
      });
      return isSame(next, item) ? undefined : next;
    })
    .filter((item) => item !== undefined);
}

/** What the clips become once the fades of `found` are off, a crossfade's two meeting in its middle: the ones that change. Pure. */
export function unfaded(
  items: readonly Item[],
  found: readonly Item[],
  time: Time
): Item[] {
  const changed = new Map<string, Item>();
  const now = (item: Item) => changed.get(item.id) ?? item;
  const ids = new Set(found.map((item) => item.id));
  for (const item of items) {
    const before = crossedInto(items, item);
    const middle = before ? (item.start + endOf(before)) / 2 : 0;
    if (
      before &&
      (ids.has(item.id) || ids.has(before.id)) &&
      isOver(time, middle)
    ) {
      for (const each of uncrossed(now(before), now(item), middle)) {
        changed.set(each.id, each);
      }
    }
  }
  for (const item of found) {
    const held = now(item);
    const next = { ...held };
    if (!item.crossfade && isOver(time, item.start)) {
      next.fadeIn = 0;
    }
    if (!playsInto(items, item) && isOver(time, endOf(item))) {
      next.fadeOut = 0;
    }
    if (!isSame(next, held)) {
      changed.set(item.id, next);
    }
  }
  return [...changed.values()];
}
