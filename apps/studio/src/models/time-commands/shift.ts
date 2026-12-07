import type {
  TimelineSignatureChange,
  TimelineTempoChange,
} from "@/components/audio-ui/timeline/core/meter";
import type { MeterValue } from "@/models/meter";
import { type Item, pieceOf, type Wanted } from "@/models/sequence";
import { isCrossed, uncrossed } from "@/models/sequence/crossfades";
import type { LoopEdges } from "@/models/transport";

/**
 * What a time command does to each part of an arrangement, pure: time opened
 * at a place, or taken out between two, the clips cut at its edges and what
 * follows moved, the markers, the signature and tempo changes and the loop
 * with them. All in beats from the start.
 */

/** Two places closer than this are one, in beats. */
const NEAR = 1e-6;
const endOf = (item: Item) => item.start + item.length;
/** A piece as a new clip: the sequence names it. */
const anew = ({ id: _, ...item }: Item): Wanted => item;
const byPlace = <T extends { at: number }>(a: T, b: T) => a.at - b.at;

/** The clips with each crossfade a place falls in made to meet there instead: a cut at it then leaves no pair overlapping. */
export function uncrossedAt(
  items: readonly Item[],
  places: readonly number[]
): Item[] {
  return places.reduce<Item[]>(
    (list, at) => {
      const met = new Map<string, Item>();
      for (const after of list) {
        const before = list.find((each) => isCrossed(each, after));
        if (before && at > after.start - NEAR && at < endOf(before) - NEAR) {
          const [left, right] = uncrossed(before, after, at);
          met.set(left.id, left).set(right.id, right);
        }
      }
      return list.map((each) => met.get(each.id) ?? each);
    },
    [...items]
  );
}

/** The clips once `length` beats open at `at`: one that crosses it is cut there, what follows comes later. */
export function openedClips(
  items: readonly Item[],
  at: number,
  length: number
): Wanted[] {
  return uncrossedAt(items, [at]).flatMap((item): Wanted[] => {
    if (item.start >= at - NEAR) {
      return [{ ...item, start: item.start + length }];
    }
    if (endOf(item) <= at + NEAR) {
      return [item];
    }
    const after = pieceOf(item, at, endOf(item));
    return [
      pieceOf(item, item.start, at),
      { ...anew(after), start: at + length },
    ];
  });
}

/** The clips once the time from `from` to `to` is taken out: what is in it goes, one that crosses an edge is cut there, what follows comes earlier. */
export function closedClips(
  items: readonly Item[],
  from: number,
  to: number
): Wanted[] {
  return uncrossedAt(items, [from, to]).flatMap((item): Wanted[] => {
    const end = endOf(item);
    if (end <= from + NEAR) {
      return [item];
    }
    if (item.start >= to - NEAR) {
      return [{ ...item, start: item.start - (to - from) }];
    }
    const before =
      item.start < from - NEAR ? [pieceOf(item, item.start, from)] : [];
    if (end <= to + NEAR) {
      return before;
    }
    const after = { ...pieceOf(item, to, end), start: from };
    return [...before, before.length > 0 ? anew(after) : after];
  });
}

/** The pieces of the clips on `tracks` from `from` to `to`, each from `from`: what a copy holds. */
export function copiedClips(
  items: readonly Item[],
  from: number,
  to: number,
  tracks: readonly string[]
): Item[] {
  return uncrossedAt(items, [from, to])
    .filter(
      (item) =>
        tracks.includes(item.lane) &&
        item.start < to - NEAR &&
        endOf(item) > from + NEAR
    )
    .map((item) => {
      const piece = pieceOf(item, from, to);
      return { ...piece, start: piece.start - from };
    });
}

/** Copied clips put in at `at`, each on the track `trackOf` gives its own, or left out with none: new clips. */
export function pastedClips(
  copied: readonly Item[],
  at: number,
  trackOf: (track: string) => string | undefined
): Wanted[] {
  return copied.flatMap((item): Wanted[] => {
    const lane = trackOf(item.lane);
    return lane === undefined
      ? []
      : [{ ...anew(item), lane, start: item.start + at }];
  });
}

/** Places once `length` opens at `at`: each at it or after it later by as much. */
export const openedPlaces = <T extends { at: number }>(
  list: readonly T[],
  at: number,
  length: number
): T[] =>
  list.map((each) =>
    each.at >= at - NEAR ? { ...each, at: each.at + length } : each
  );

/** Places once the time from `from` to `to` is taken out: each in it gone, each after it earlier by as much. */
export const closedPlaces = <T extends { at: number }>(
  list: readonly T[],
  from: number,
  to: number
): T[] =>
  list.flatMap((each): T[] => {
    if (each.at < from - NEAR) {
      return [each];
    }
    return each.at >= to - NEAR ? [{ ...each, at: each.at - (to - from) }] : [];
  });

/** The places from `from` to `to`, each from `from`. */
export const copiedPlaces = <T extends { at: number }>(
  list: readonly T[],
  from: number,
  to: number
): T[] =>
  list
    .filter((each) => each.at >= from - NEAR && each.at < to - NEAR)
    .map((each) => ({ ...each, at: each.at - from }));

type Same<T> = (a: T, b: T) => boolean;
const sameSignature: Same<TimelineSignatureChange> = (a, b) =>
  a.beatsPerBar === b.beatsPerBar && a.beatUnit === b.beatUnit;
const sameTempo: Same<TimelineTempoChange> = (a, b) => a.bpm === b.bpm;

/** The change in effect at `at`: the last at it or before it, else `base`. */
const atOrBefore = <T extends { at: number }>(
  list: readonly T[],
  at: number,
  base?: T
) => list.findLast((each) => each.at <= at + NEAR) ?? base;

/** Changes of a state once the time from `from` to `to` is taken out: the state there was at `to` goes on from `from`. */
function closedChanges<T extends { at: number }>(
  list: readonly T[],
  from: number,
  to: number,
  same: Same<T>,
  base?: T
): T[] {
  const kept = closedPlaces(list, from, to);
  const last = list.findLast(
    (each) => each.at >= from - NEAR && each.at < to - NEAR
  );
  // A change at `to` comes to `from` itself.
  if (!last || kept.some((each) => Math.abs(each.at - from) < NEAR)) {
    return kept;
  }
  const before = kept.findLast((each) => each.at < from - NEAR) ?? base;
  return before && same(before, last)
    ? kept
    : [...kept, { ...last, at: from }].toSorted(byPlace);
}

/** Changes of a state once copied time comes in at `at`: those after it later, the copy's from `at`, and the state there was at `at` going on after it. */
function pastedChanges<T extends { at: number }>(
  list: readonly T[],
  at: number,
  length: number,
  pasted: readonly T[],
  same: Same<T>,
  base?: T
): T[] {
  const end = at + length;
  const was = atOrBefore(list, at, base);
  const before = list.findLast((each) => each.at < at - NEAR) ?? base;
  const opened = openedPlaces(list, at, length);
  const moved = pasted.map((each) => ({ ...each, at: each.at + at }));
  const [first, ...rest] = moved;
  // What the copy began in, unless it is what plays there already.
  const lead = first && !(before && same(before, first)) ? [first] : [];
  const last = moved.at(-1) ?? before;
  const back =
    was &&
    !opened.some((each) => Math.abs(each.at - end) < NEAR) &&
    !(last && same(last, was))
      ? [{ ...was, at: end }]
      : [];
  return [...opened, ...lead, ...rest, ...back].toSorted(byPlace);
}

/** The meter once `length` opens at `at`: the changes at it or after it later, the arrangement as much longer. The arrangement's own signature stays at the start. */
export function openedMeter(
  value: MeterValue,
  at: number,
  length: number
): MeterValue {
  const [own, ...changes] = value.signatures;
  return {
    length: value.length + length,
    signatures: own ? [own, ...openedPlaces(changes, at, length)] : [],
    tempi: openedPlaces(value.tempi, at, length),
  };
}

/**
 * The meter once the time from `from` to `to` is taken out: the changes in it
 * go, the last of each kind coming to `from`, so what follows keeps its
 * signature and its tempo; `bpm` is the tempo before the first change. A
 * tempo brought to the start is the transport's to set, and is left out.
 */
export function closedMeter(
  value: MeterValue,
  from: number,
  to: number,
  bpm: number
): MeterValue {
  return {
    length: value.length - (to - from),
    signatures: closedChanges(value.signatures, from, to, sameSignature),
    tempi: closedChanges(value.tempi, from, to, sameTempo, {
      at: 0,
      bpm,
    }).filter((each) => each.at > NEAR),
  };
}

/** The meter of the time from `from` to `to`, each change from `from`: first the signature and the tempo it begins in. */
export function copiedMeter(
  value: MeterValue,
  from: number,
  to: number,
  bpm: number
): Pick<MeterValue, "signatures" | "tempi"> {
  const signature = atOrBefore(value.signatures, from) ?? {
    at: 0,
    beatUnit: 4,
    beatsPerBar: 4,
  };
  const later = <T extends { at: number }>(list: readonly T[]) =>
    copiedPlaces(list, from, to).filter((each) => each.at > NEAR);
  return {
    signatures: [{ ...signature, at: 0 }, ...later(value.signatures)],
    tempi: [
      { at: 0, bpm: atOrBefore(value.tempi, from)?.bpm ?? bpm },
      ...later(value.tempi),
    ],
  };
}

/** The meter once copied time, `length` long with its changes, comes in at `at`: what was there going on after it. */
export function pastedMeter(
  value: MeterValue,
  at: number,
  copied: { length: number } & Pick<MeterValue, "signatures" | "tempi">,
  bpm: number
): MeterValue {
  return {
    length: value.length + copied.length,
    signatures: pastedChanges(
      value.signatures,
      at,
      copied.length,
      copied.signatures,
      sameSignature
    ),
    tempi: pastedChanges(
      value.tempi,
      at,
      copied.length,
      copied.tempi,
      sameTempo,
      {
        at: 0,
        bpm,
      }
    ).filter((each) => each.at > NEAR),
  };
}

/** The loop once `length` opens at `at`: an edge at it or after it later, the end only once it is past `at`. */
export const openedLoop = (
  { end, start }: LoopEdges,
  at: number,
  length: number
): LoopEdges => ({
  end: end > at + NEAR ? end + length : end,
  start: start >= at - NEAR ? start + length : start,
});

/** The loop once the time from `from` to `to` is taken out: an edge in it comes to `from`, one after it earlier; a loop all in it keeps its length, from `from`, inside the arrangement's new `length`. */
export function closedLoop(
  { end, start }: LoopEdges,
  from: number,
  to: number,
  length: number
): LoopEdges {
  const cut = (edge: number) => {
    if (edge <= from) {
      return edge;
    }
    return edge >= to ? edge - (to - from) : from;
  };
  const next = { end: cut(end), start: cut(start) };
  if (next.end - next.start > NEAR) {
    return next;
  }
  const long = end - start;
  const begin = Math.max(0, Math.min(from, length - long));
  return { end: Math.min(length, begin + long), start: begin };
}
