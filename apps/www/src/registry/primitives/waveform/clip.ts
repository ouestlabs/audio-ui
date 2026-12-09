/** What was copied of a sound, and where it goes: pure. */

import type { Stretch } from "./cues";
import type { WaveformEdit, WaveformPiece } from "./edits";

/** What was copied: ranges of a sound as it was then, one after the other. The engine keeps their audio. */
export interface WaveformClip {
  /** In order, in `duration` units. */
  ranges: readonly Stretch[];
  /** The track they are of; `null` for the whole sound. */
  track: string | null;
}

type Paste = Extract<WaveformEdit, { type: "paste" }>;

export const clipLength = ({ ranges }: WaveformClip) =>
  ranges.reduce((all, [start, end]) => all + end - start, 0);

export const sameClip = (a: WaveformClip | null, b: WaveformClip | null) =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.track === b.track &&
    String(a.ranges) === String(b.ranges));

/** What pasting `clip` at each of `times` asks; `null` with none. */
export function pastedAt(
  clip: WaveformClip,
  times: readonly number[],
  track: string | null
): Paste | null {
  const at = [...new Set(times)].sort((a, b) => a - b);
  const [first] = at;
  return first === undefined
    ? null
    : { at, clip, range: [first, at.at(-1) ?? first], track, type: "paste" };
}

/** Where each paste is, in the sound it makes. */
export function pastedIn({ at, clip }: Pick<Paste, "at" | "clip">): Stretch[] {
  const length = clipLength(clip);
  return at.map((time, index) => {
    const start = time + index * length;
    return [start, start + length];
  });
}

/** Where a time is once `edit` is made: what is at a paste goes after it. */
export const timePasted = (time: number, { at, clip }: Paste) =>
  time + at.filter((each) => each <= time).length * clipLength(clip);

/** The sound with the clip put in: itself where the sound still has it (`known`), else silence until the engine's comes. */
export function piecesPasted(
  edit: Paste,
  duration: number,
  known: boolean
): WaveformPiece[] {
  const { at, clip } = edit;
  const length = clipLength(clip);
  const put = pastedIn(edit).flatMap(([start]): WaveformPiece[] => {
    if (!known) {
      return [{ from: [0, duration], gain: 0, length, to: start }];
    }
    let to = start;
    return clip.ranges.map((from) => {
      const piece = { from, gain: 1, to };
      to += from[1] - from[0];
      return piece;
    });
  });
  const kept = [0, ...at].map((start, index) => ({
    from: [start, at[index] ?? duration] as const,
    gain: 1,
    to: start + index * length,
  }));
  return [...kept, ...put];
}
