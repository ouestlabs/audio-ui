/** A cue moved in time, the sound either side of it stretching to meet it: pure. */

import { SAME_PLACE, type Stretch } from "./cues";
import type { WaveformEdit, WaveformPiece } from "./edits";

type Warp = Extract<WaveformEdit, { type: "warp" }>;

/** How near a cue goes to the ones beside it, in seconds. */
const LEAST_APART = 0.01;

/** A cue with the stretch it goes in, and the cues at its ends: those of the sound hold by themselves. */
export interface CueRoom {
  cue: number;
  pins: readonly number[];
  range: Stretch;
}

/** The cues that can be moved in a sound that ends at `end`, in order: one hit found twice is one cue, and those at its own start and end stay. */
export function movableCues(cues: readonly number[], end: number) {
  const movable: number[] = [];
  for (const cue of cues.toSorted((a, b) => a - b)) {
    if (cue > (movable.at(-1) ?? 0) + SAME_PLACE && cue < end - SAME_PLACE) {
      movable.push(cue);
    }
  }
  return movable;
}

/** Where `cue` can go: between the cues either side, or the sound's ends. */
export function roomOf(
  cue: number,
  movable: readonly number[],
  end: number
): CueRoom {
  const previous = movable.findLast((each) => each < cue - SAME_PLACE);
  const next = movable.find((each) => each > cue + SAME_PLACE);
  return {
    cue,
    pins: [previous, next].filter((each) => each !== undefined),
    range: [previous ?? 0, next ?? end],
  };
}

/** What a cue taken to `to` asks, no further than those beside it; `null` where it was. */
export function warpedTo(
  { cue, pins, range }: CueRoom,
  to: number,
  track: string | null
): Warp | null {
  const [start, end] = range;
  const least = start + Math.min(LEAST_APART, cue - start);
  const most = end - Math.min(LEAST_APART, end - cue);
  const at = Math.min(Math.max(to, least), most);
  return Math.abs(at - cue) < 1e-4
    ? null
    : { from: cue, pins, range, to: at, track, type: "warp" };
}

const moved = new WeakMap<Warp, { cues: readonly number[]; now: number[] }>();

/** The cues once one is moved: the same list for the same ones. */
export function cuesAfter(cues: readonly number[], edit: Warp) {
  const known = moved.get(edit);
  if (known?.cues === cues) {
    return known.now;
  }
  const now = cues.map((cue) =>
    Math.abs(cue - edit.from) <= SAME_PLACE ? cue + edit.to - edit.from : cue
  );
  moved.set(edit, { cues, now });
  return now;
}

/** The sound with a cue moved: what is either side of it, longer or shorter. */
export function piecesWarped(
  { from, range: [start, end], to }: Warp,
  duration: number
): WaveformPiece[] {
  return [
    { from: [0, start], gain: 1, to: 0 },
    { from: [start, from], gain: 1, length: to - start, to: start },
    { from: [from, end], gain: 1, length: end - to, to },
    { from: [end, duration], gain: 1, to: end },
  ];
}
