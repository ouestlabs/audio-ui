/** A range made longer or shorter from its end: trimmed, stretched or sped. Pure. */

import type { Stretch } from "./cues";
import type { WaveformEdit, WaveformLengthMode, WaveformPiece } from "./edits";

type Length = Extract<WaveformEdit, { type: "length" }>;

/** The ways a range's length changes, in the order a click goes through them. */
export const LENGTH_MODES: readonly WaveformLengthMode[] = [
  "stretch",
  "speed",
  "trim",
];

/** A way of changing a length, in words. */
export const LENGTH_WORDS: Record<WaveformLengthMode, string> = {
  speed: "Speed",
  stretch: "Stretch",
  trim: "Trim",
};

export const nextLengthMode = (mode: WaveformLengthMode) =>
  LENGTH_MODES[(LENGTH_MODES.indexOf(mode) + 1) % LENGTH_MODES.length] ??
  "stretch";

/** How far a stretch or a speed goes: from a quarter of the length to four times it. */
const LEAST_RATIO = 0.25;
const MOST_RATIO = 4;

/** What the end of `range` taken to `to` asks: trimmed, no further back than its start; stretched or sped, within a quarter and four times its length. `null` where it was. */
export function lengthenedTo(
  range: Stretch,
  to: number,
  mode: WaveformLengthMode,
  track: string | null
): Length | null {
  const [start, end] = range;
  const length = end - start;
  const at =
    mode === "trim"
      ? Math.max(start, to)
      : Math.min(
          Math.max(to, start + length * LEAST_RATIO),
          start + length * MOST_RATIO
        );
  return Math.abs(at - end) < 1e-9
    ? null
    : { mode, range, to: at, track, type: "length" };
}

/** The sound with a range's length changed: what follows it comes sooner or later. */
export function piecesLengthened(
  { mode, range: [start, end], to }: Length,
  duration: number
): WaveformPiece[] {
  const after = { from: [end, duration] as const, gain: 1, to };
  if (mode === "trim") {
    return to < end
      ? [{ from: [0, to], gain: 1, to: 0 }, after]
      : [
          { from: [0, end], gain: 1, to: 0 },
          // Silence put in: any of the sound, with no level.
          {
            from: end > start ? [start, end] : [0, duration],
            gain: 0,
            length: to - end,
            to: end,
          },
          after,
        ];
  }
  return [
    { from: [0, start], gain: 1, to: 0 },
    { from: [start, end], gain: 1, length: to - start, to: start },
    after,
  ];
}

/** Where a time is once a range's length is changed: inside it, as far through as it was, or at the trim's end; after it, sooner or later by as much. */
export function timeLengthened(
  time: number,
  { mode, range: [start, end], to }: Length
) {
  // Silence opens after what is where it does.
  if (time > end || (time === end && end > start)) {
    return time + to - end;
  }
  if (mode === "trim" || time <= start) {
    return Math.min(time, to);
  }
  return start + ((time - start) * (to - start)) / (end - start);
}

/** A length's change in words; `seconds` writes a length. */
export function describeLength(
  { mode, range: [start, end], to }: Length,
  seconds: (length: number) => string
) {
  if (mode === "trim") {
    return to < end
      ? `Trim ${seconds(end - to)}`
      : `Silence ${seconds(to - end)}`;
  }
  const ratio =
    mode === "stretch"
      ? (to - start) / (end - start)
      : (end - start) / (to - start);
  return `${LENGTH_WORDS[mode]} ×${ratio.toFixed(2)}, ${seconds(to - start)}`;
}
