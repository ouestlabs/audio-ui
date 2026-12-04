import { type Edit, type Item, pieceOf } from "@/models/sequence";

/**
 * What a track plays from its take lanes, and what a comp copies, pure: a
 * clip of a track's lane plays what a clip of one of its takes plays when
 * they play one source at the same places. All in beats from the start.
 */

/** Two places closer than this are one, in beats. */
const NEAR = 1e-6;
const endOf = (item: Item) => item.start + item.length;

/** Where a clip's source begins on the arrangement's time: two clips of one source from one anchor play it at the same places. */
const anchorOf = (item: Item) =>
  item.reversed
    ? endOf(item) + (item.offset ?? 0)
    : item.start - (item.offset ?? 0);

/** What a clip plays: its source, else its name. */
const sourceOf = (item: Item) => item.source ?? item.name;

/** Whether `clip` plays what `take` plays, at the same places: the same source, from the same anchor, the same way round. */
export function playsFrom(clip: Item, take: Item) {
  const source = sourceOf(clip);
  return (
    source !== undefined &&
    source === sourceOf(take) &&
    !(clip.parts || take.parts) &&
    Boolean(clip.reversed) === Boolean(take.reversed) &&
    Math.abs(anchorOf(clip) - anchorOf(take)) < NEAR
  );
}

/** Stretches in order, the ones that touch made one. */
function merged(stretches: readonly (readonly [number, number])[]) {
  const sorted = [...stretches].sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const [from, to] of sorted) {
    const last = out.at(-1);
    if (last && from <= last[1] + NEAR) {
      last[1] = Math.max(last[1], to);
    } else {
      out.push([from, to]);
    }
  }
  return out;
}

/**
 * What a track's lane plays from each of its take lanes, by take: the
 * stretches where a clip of its lane plays what a clip of the take plays, at
 * the same places. A clip deactivated plays nothing.
 */
export function playedFrom(
  items: readonly Item[],
  track: string,
  takes: readonly string[]
): Map<string, [number, number][]> {
  const played = new Map(takes.map((take) => [take, [] as [number, number][]]));
  const own = items.filter((item) => item.lane === track && !item.muted);
  for (const take of items) {
    const list = played.get(take.lane);
    for (const clip of list ? own : []) {
      const from = Math.max(clip.start, take.start);
      const to = Math.min(endOf(clip), endOf(take));
      if (to - from > NEAR && playsFrom(clip, take)) {
        list?.push([from, to]);
      }
    }
  }
  return new Map([...played].map(([take, list]) => [take, merged(list)]));
}

/** A stretch of a clip: the whole of it, or the part of it a time selection holds. */
export interface Stretch {
  from: number;
  item: Item;
  to: number;
}

/** The stretches of the clips on `lane` from `from` to `to`. */
export function stretchesOn(
  items: readonly Item[],
  lane: string,
  from: number,
  to: number
): Stretch[] {
  return items
    .filter(
      (item) =>
        item.lane === lane &&
        item.start < to - NEAR &&
        endOf(item) > from + NEAR
    )
    .map((item) => ({
      from: Math.max(from, item.start),
      item,
      to: Math.min(to, endOf(item)),
    }));
}

/**
 * The edits that copy each stretch into the lane `trackOf` gives for its own,
 * a clip of its own over what is there: where two of them meet, the first
 * one's, as the sequence puts the first clip placed over the others. A
 * stretch with none stays where it is.
 */
export function compEdits(
  stretches: readonly Stretch[],
  trackOf: (lane: string) => string | undefined
): Edit[] {
  return stretches.flatMap(({ from, item, to }): Edit[] => {
    const lane = trackOf(item.lane);
    if (lane === undefined) {
      return [];
    }
    // A crossfade was with the clip before it on its take: none is before it here.
    const { crossfade: _, id: __, ...piece } = pieceOf(item, from, to);
    return [{ item: { ...piece, lane }, type: "add" }];
  });
}
