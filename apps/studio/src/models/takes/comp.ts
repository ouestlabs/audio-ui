import { type Edit, type Item, pieceOf } from "@/models/sequence";
import { isCrossed } from "@/models/sequence/crossfades";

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

/** Where two pieces of a track's comp meet, played from two take clips. */
export interface CompEdge {
  /** The take lane the later piece plays from. */
  after: string;
  /** Where the later piece starts: the edge's place. */
  at: number;
  /** The take lane the earlier piece plays from. */
  before: string;
  /** How early the edge goes: as far as the later piece's take holds, the earlier piece kept a step long. */
  earliest: number;
  /** Where the earlier piece ends: `at`, or later when the two crossfade. */
  end: number;
  /** How late the edge goes: as far as the earlier piece's take holds, the later piece kept a step long. */
  latest: number;
  /** The two pieces, the earlier first. */
  pieces: readonly [Item, Item];
}

/**
 * Where the pieces of `track`'s lane meet, or crossfade, each played from a
 * clip of one of `takes` (a clip of a take on each side, not the same one),
 * and how far each edge goes: as far as each take holds the piece that grows,
 * the one that shrinks kept `step` long.
 */
export function compEdges(
  items: readonly Item[],
  track: string,
  takes: readonly string[],
  step: number
): CompEdge[] {
  const lanes = new Set(takes);
  const own = items
    .filter((item) => item.lane === track && !item.muted)
    .toSorted((a, b) => a.start - b.start);
  /** The clip of a take that `piece` plays from on either side of `at`: before it, the one that goes furthest, after it, the one from earliest. */
  const holder = (piece: Item, at: number, side: -1 | 1) => {
    let found: Item | undefined;
    for (const item of items) {
      const holds =
        lanes.has(item.lane) &&
        (side < 0
          ? item.start < at - NEAR && endOf(item) > at - NEAR
          : item.start < at + NEAR && endOf(item) > at + NEAR) &&
        playsFrom(piece, item);
      const better =
        !found ||
        (side < 0 ? endOf(item) > endOf(found) : item.start < found.start);
      if (holds && better) {
        found = item;
      }
    }
    return found;
  };
  return own.flatMap((left, index): CompEdge[] => {
    const right = own[index + 1];
    if (
      !(
        right &&
        (Math.abs(endOf(left) - right.start) < NEAR || isCrossed(left, right))
      )
    ) {
      return [];
    }
    const from = holder(left, endOf(left), -1);
    const to = holder(right, right.start, 1);
    if (!(from && to) || from === to) {
      return [];
    }
    const shared = Math.max(0, endOf(left) - right.start);
    const at = right.start;
    return [
      {
        after: to.lane,
        at,
        before: from.lane,
        earliest: Math.min(
          at,
          at + Math.max(to.start - at, shared + step - left.length)
        ),
        end: endOf(left),
        latest: Math.max(
          at,
          at + Math.min(endOf(from) - endOf(left), right.length - shared - step)
        ),
        pieces: [left, right],
      },
    ];
  });
}

/** A clip made to run from `from` to `to`, its sound where it was in time, its fades kept inside it. */
function spanned(item: Item, from: number, to: number): Partial<Item> {
  const length = to - from;
  const fadeOut = Math.min(item.fadeOut ?? 0, length);
  return {
    ...(item.fadeIn ? { fadeIn: Math.min(item.fadeIn, length - fadeOut) } : {}),
    ...(item.fadeOut ? { fadeOut } : {}),
    length,
    offset:
      (item.offset ?? 0) +
      (item.reversed ? endOf(item) - to : from - item.start),
    start: from,
  };
}

/** The edits that move `edge` to `to`: the earlier piece ends that much later, the later one starts that much later, a crossfade between them kept. */
export function edgeEdits(edge: CompEdge, to: number): Edit[] {
  const [left, right] = edge.pieces;
  const by = to - edge.at;
  return [
    {
      fields: spanned(left, left.start, endOf(left) + by),
      id: left.id,
      type: "set",
    },
    {
      fields: spanned(right, right.start + by, endOf(right)),
      id: right.id,
      type: "set",
    },
  ];
}
