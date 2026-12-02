/** What is asked of a sound on its picture, how it is drawn before the engine made it, and how it is said: pure. */

import type { Stretch } from "./cues";

/** The gain along a fade, over 0 to 1: the names are audio.js's. */
const CURVES = {
  cos: (x: number) => (1 - Math.cos(x * Math.PI)) / 2,
  exp: (x: number) => x * x,
  linear: (x: number) => x,
  log: (x: number) => Math.sqrt(x),
};

export type WaveformFadeCurve = keyof typeof CURVES;

/** The curves in the order a click goes through them. */
export const FADE_CURVES: readonly WaveformFadeCurve[] = [
  "linear",
  "exp",
  "log",
  "cos",
];

/** A curve in words. */
export const CURVE_WORDS: Record<WaveformFadeCurve, string> = {
  cos: "S-curve",
  exp: "exponential",
  linear: "linear",
  log: "logarithmic",
};

/** Which end of the selection a fade is at: `"in"` at its start, `"out"` at its end. */
export type WaveformFadeEdge = "in" | "out";

/** A handle an edit is made from. */
export type WaveformEditHandle = "fade-in" | "fade-out" | "gain";

/** An edit asked of the engine, in `duration` units: the waveform draws it, and changes no audio. */
export type WaveformEdit = {
  /** The stretch it is over. */
  range: Stretch;
  /** The track it is in; `null` for the whole sound. */
  track: string | null;
} & (
  | { curve: WaveformFadeCurve; edge: WaveformFadeEdge; type: "fade" }
  /** The stretch goes, and what is before it crossfades into what is after it, over its length. */
  | { edge: WaveformFadeEdge; type: "crossfade" }
  /** The level, up or down, in decibels. */
  | { db: number; type: "gain" }
);

/** The levels a gain goes between, in decibels, and its step. */
export const LEAST_GAIN = -24;
export const MOST_GAIN = 12;
export const GAIN_STEP = 1;
/** The decibels the height of a row is, for a drag. */
export const GAIN_SPAN = 24;

/** A gain as it can be asked: to a tenth of a decibel, between its ends. */
export const gainOf = (db: number) =>
  Math.round(Math.min(Math.max(db, LEAST_GAIN), MOST_GAIN) * 10) / 10 || 0;

export const nextCurve = (curve: WaveformFadeCurve) =>
  FADE_CURVES[(FADE_CURVES.indexOf(curve) + 1) % FADE_CURVES.length] ??
  "linear";

/** Where a fade's handle is dragged from. */
export const edgeOf = ([start, end]: Stretch, edge: WaveformFadeEdge) =>
  edge === "in" ? start : end;

/**
 * What a fade's handle taken to `to` asks: inward a fade, from the edge to it
 * and no further than the other edge; outward a crossfade over what it went
 * through. `null` on the edge.
 */
export function fadedTo(
  held: Stretch,
  edge: WaveformFadeEdge,
  to: number,
  curve: WaveformFadeCurve,
  track: string | null
): WaveformEdit | null {
  const [start, end] = held;
  const from = edgeOf(held, edge);
  if (to === from) {
    return null;
  }
  if (edge === "in" ? to < start : to > end) {
    const range = edge === "in" ? ([to, from] as const) : ([from, to] as const);
    return { edge, range, track, type: "crossfade" };
  }
  const range =
    edge === "in"
      ? ([start, Math.min(to, end)] as const)
      : ([Math.max(to, start), end] as const);
  return { curve, edge, range, track, type: "fade" };
}

/** Where a fade's handle is for an edit it makes; `null` for another's. */
export function fadeHandleAt(
  edit: WaveformEdit | null,
  edge: WaveformFadeEdge
) {
  if (!edit || edit.type === "gain" || edit.edge !== edge) {
    return null;
  }
  const [start, end] = edit.range;
  return (edit.type === "fade") === (edge === "in") ? end : start;
}

/** Where what is selected is once `edit` is made: what a crossfade took before it, it goes back by. */
export function selectedAfter(
  [start, end]: Stretch,
  edit: WaveformEdit | null
): Stretch {
  if (edit?.type !== "crossfade" || edit.edge === "out") {
    return [start, end];
  }
  const length = edit.range[1] - edit.range[0];
  return [start - length, end - length];
}

/** Where a time of the sound is once `edit` is made: what a crossfade took is at its seam, and what is after it comes sooner. */
export function timeAfter(time: number, edit: WaveformEdit | null) {
  if (edit?.type !== "crossfade") {
    return time;
  }
  const [start, end] = edit.range;
  return time >= end ? time - (end - start) : Math.min(time, start);
}

/** A stretch of the sound as it is now, `from`, drawn at `to` for as long, at `gain`. */
export interface WaveformPiece {
  from: Stretch;
  gain: number;
  to: number;
}

/** Half the crossfade over a stretch: shorter at the sound's ends. */
export const crossedHalf = ([start, end]: Stretch, duration: number) =>
  Math.max(0, Math.min((end - start) / 2, start, duration - end));

/** How many steps a ramp is drawn in. */
const RAMP_STEPS = 48;

/** A stretch in steps, each at the gain halfway through it. */
const ramp = (
  [start, end]: Stretch,
  to: number,
  gainAt: (share: number) => number
): WaveformPiece[] => {
  const step = (end - start) / RAMP_STEPS;
  return Array.from({ length: RAMP_STEPS }, (_, index) => ({
    from: [start + index * step, start + (index + 1) * step],
    gain: gainAt((index + 0.5) / RAMP_STEPS),
    to: to + index * step,
  }));
};

/** The sound with `edit` made, as pieces of the one it is made of: what is drawn until the engine's comes. */
export function piecesOf(
  edit: WaveformEdit,
  duration: number
): WaveformPiece[] {
  const [start, end] = edit.range;
  const before = { from: [0, start] as const, gain: 1, to: 0 };
  const after = { from: [end, duration] as const, gain: 1, to: end };
  const pieces = () => {
    if (edit.type === "gain") {
      const gain = 10 ** (edit.db / 20);
      return [before, { from: edit.range, gain, to: start }, after];
    }
    if (edit.type === "fade") {
      const gainAt = (share: number) =>
        CURVES[edit.curve](edit.edge === "in" ? share : 1 - share);
      return [before, ...ramp(edit.range, start, gainAt), after];
    }
    const half = crossedHalf(edit.range, duration);
    const seam = start - half;
    const gainAt = (share: number) => Math.sin((share * Math.PI) / 2);
    return [
      { from: [0, seam] as const, gain: 1, to: 0 },
      ...ramp([seam, start + half], seam, (share) => gainAt(1 - share)),
      ...ramp([end - half, end + half], seam, gainAt),
      { from: [end + half, duration] as const, gain: 1, to: start + half },
    ];
  };
  return pieces().filter(({ from }) => from[1] > from[0]);
}

/** A line an edit follows over a stretch of the picture: its gain at each share of it. */
export interface WaveformRamp {
  gains: number[];
  range: Stretch;
}

/** How many segments a ramp's line has. */
const LINE_STEPS = 32;

/** The lines drawn over `edit` while it is made: a fade's curve, both of a crossfade's, a gain's level. */
export function rampsOf(edit: WaveformEdit, duration: number): WaveformRamp[] {
  const line = (range: Stretch, gainAt: (share: number) => number) => ({
    gains: Array.from({ length: LINE_STEPS + 1 }, (_, index) =>
      gainAt(index / LINE_STEPS)
    ),
    range,
  });
  if (edit.type === "gain") {
    const gain = 10 ** (edit.db / 20);
    return [line(edit.range, () => gain)];
  }
  if (edit.type === "fade") {
    return [
      line(edit.range, (share) =>
        CURVES[edit.curve](edit.edge === "in" ? share : 1 - share)
      ),
    ];
  }
  const [start] = edit.range;
  const half = crossedHalf(edit.range, duration);
  const over = [start - half, start + half] as const;
  return half > 0
    ? [
        line(over, (share) => Math.cos((share * Math.PI) / 2)),
        line(over, (share) => Math.sin((share * Math.PI) / 2)),
      ]
    : [];
}

/** The curve in its handle, in a square of `size`: up from the edge it fades. */
export function curvePath(
  curve: WaveformFadeCurve,
  edge: WaveformFadeEdge,
  size: number
) {
  const steps = 12;
  return Array.from({ length: steps + 1 }, (_, index) => {
    const share = index / steps;
    const x = (edge === "in" ? share : 1 - share) * size;
    const y = (1 - CURVES[curve](share)) * size;
    return `${index ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
  }).join("");
}

export const formatGain = (db: number) => `${db > 0 ? "+" : ""}${db} dB`;

/** What an edit is, in words; `seconds` writes a length. */
export function describeEdit(
  edit: WaveformEdit,
  seconds: (length: number) => string
) {
  if (edit.type === "gain") {
    return formatGain(edit.db);
  }
  const length = seconds(edit.range[1] - edit.range[0]);
  return edit.type === "crossfade"
    ? `Crossfade ${length}`
    : `Fade ${edit.edge} ${length}, ${CURVE_WORDS[edit.curve]}`;
}

/** What a handle does, in words, before it is dragged. */
export const describeHandle = (
  handle: WaveformEditHandle,
  curve: WaveformFadeCurve
) =>
  handle === "gain"
    ? "Level"
    : `Fade ${handle === "fade-in" ? "in" : "out"}, ${CURVE_WORDS[curve]}`;
