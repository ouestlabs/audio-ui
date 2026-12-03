/** What is asked of a sound on its picture, how it is drawn before the engine made it, and how it is said: pure. */

import { boxesText, type WaveformBox } from "./boxes";
import {
  clipLength,
  pastedIn,
  piecesPasted,
  timePasted,
  type WaveformClip,
} from "./clip";
import type { Stretch } from "./cues";
import { lineChange, type WaveformGainPoint } from "./gain-line";
import { describeLength, piecesLengthened, timeLengthened } from "./length";
import { describeSemitones } from "./notes";
import { piecesWarped } from "./warp";

/** The gain along a fade, over 0 to 1: the names are audio.js's. */
const CURVES = {
  cos: (x: number) => (1 - Math.cos(x * Math.PI)) / 2,
  exp: (x: number) => x * x,
  linear: (x: number) => x,
  log: (x: number) => Math.sqrt(x),
};

export type WaveformFadeCurve = keyof typeof CURVES;

/** The gain `share` of the way up a fade. */
export const fadeGain = (curve: WaveformFadeCurve, share: number) =>
  CURVES[curve](share);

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

/** How a range's length changes from its end: `"trim"` cuts it back or puts silence after it, `"stretch"` keeps its pitch, `"speed"` changes it, as a tape's. */
export type WaveformLengthMode = "speed" | "stretch" | "trim";

/** A handle an edit is made from: the selection itself for `"move"`. */
export type WaveformEditHandle = "fade-in" | "fade-out" | "gain" | "move";

/** How what is selected goes elsewhere: itself or a copy of it, put in or over what is there. */
export interface WaveformMoveWay {
  /** It stays where it was too. */
  copy: boolean;
  /** It goes over what is there, with silence where it was; else it is put in, and the rest makes room. */
  over: boolean;
}

/** The ways of moving, in the order a key goes through them. */
export const MOVE_WAYS: readonly [WaveformMoveWay, ...WaveformMoveWay[]] = [
  { copy: false, over: false },
  { copy: false, over: true },
  { copy: true, over: false },
  { copy: true, over: true },
];

/** An edit asked of the engine, in `duration` units: the waveform draws it, and changes no audio. */
export type WaveformEdit = {
  /** The stretch it is over. */
  range: Stretch;
  /** The track it is in; `null` for the whole sound. */
  track: string | null;
  /** The tracks a selection through several runs through, in order, `track` among them: the same edit is made in each. */
  across?: readonly string[];
} & (
  | {
      /** The same fade in each of these too, in order. */
      also?: readonly Stretch[];
      curve: WaveformFadeCurve;
      edge: WaveformFadeEdge;
      type: "fade";
    }
  /** The stretch goes, and what is before it crossfades into what is after it, over its length. */
  | { edge: WaveformFadeEdge; type: "crossfade" }
  /** The level, up or down, in decibels. */
  | {
      /** Over each of these too, in order. */ also?: readonly Stretch[];
      db: number;
      type: "gain";
    }
  /**
   * The stretch goes elsewhere: `to` is where its start is, once it is moved.
   * With `into` it goes to that track, over what is there, or to a new one
   * under the last with `null`, and leaves silence where it was unless it is
   * a copy.
   */
  | (WaveformMoveWay & { into?: string | null; to: number; type: "move" })
  /** The gain line has these points, in place of those it had; none takes it away. Its range is the whole sound. */
  | { points: readonly WaveformGainPoint[]; type: "gain-line" }
  /**
   * What sounds at `from` sounds at `to`, and the stretch either side of it is
   * longer or shorter by as much. `pins` are the cues at the ends of that
   * stretch; where there is none, it goes to the start or the end of the sound.
   */
  | { from: number; pins: readonly number[]; to: number; type: "warp" }
  /** The range ends at `to`, what follows it coming sooner or later: trimmed, stretched or sped. Of no length and trimmed, silence opens there. */
  | { mode: WaveformLengthMode; to: number; type: "length" }
  /** Each stretch goes, what follows it coming sooner. The range is from the first to the last. */
  | { ranges: readonly Stretch[]; type: "remove" }
  /** What was copied goes in at each time of `at`, in order, what follows coming later. */
  | { at: readonly number[]; clip: WaveformClip; type: "paste" }
  /** The range alone stays, from the start of the sound. */
  | { type: "crop" }
  /** The level of each box, its band over its time; `null` takes them out. The range is from the first to the last. */
  | { boxes: readonly WaveformBox[]; db: number | null; type: "band" }
  /** There is a cue at `time`, or the one there is none any longer. The sound stays as it is, and the range has no length. */
  | { on: boolean; time: number; type: "cue" }
  /** Each box is rebuilt from what is around it. */
  | { boxes: readonly WaveformBox[]; type: "repair" }
  /** A take recorded over the range: what was there goes, and the sound is longer where it runs past its end. The app has its samples. */
  | { type: "record" }
  /** A sound from outside put in at the range's start, a file pasted from the system: `source` is its URL, `name` what it is called. */
  | { name: string; source: string; type: "insert" }
  /** The range higher or lower by so many semitones, as long as it was. */
  | { semitones: number; type: "pitch" }
);

/** Every stretch a level or a fade is over, in order. */
export const overOf = (edit: {
  also?: readonly Stretch[];
  range: Stretch;
}): readonly Stretch[] =>
  edit.also?.length
    ? [edit.range, ...edit.also].toSorted(([a], [b]) => a - b)
    : [edit.range];

/** A level or a fade over the other ranges selected too: each fades over as long, or all of it when it is shorter. */
export function overAll(
  edit: WaveformEdit | null,
  others: readonly Stretch[]
): WaveformEdit | null {
  if (!(others.length && (edit?.type === "gain" || edit?.type === "fade"))) {
    return edit;
  }
  if (edit.type === "gain") {
    return { ...edit, also: others };
  }
  const length = edit.range[1] - edit.range[0];
  return {
    ...edit,
    also: others.map(
      ([start, end]): Stretch =>
        edit.edge === "in"
          ? [start, Math.min(start + length, end)]
          : [Math.max(end - length, start), end]
    ),
  };
}

/** Whether an edit is of boxes: the sound keeps its times. */
export const isBandEdit = (
  edit: WaveformEdit | null
): edit is Extract<WaveformEdit, { type: "band" | "repair" }> =>
  edit?.type === "band" || edit?.type === "repair";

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
  if (!(edit && "edge" in edit) || edit.edge !== edge) {
    return null;
  }
  const [start, end] = edit.range;
  return (edit.type === "fade") === (edge === "in") ? end : start;
}

export const nextWay = ({ copy, over }: WaveformMoveWay) =>
  MOVE_WAYS[
    (MOVE_WAYS.findIndex((way) => way.copy === copy && way.over === over) + 1) %
      MOVE_WAYS.length
  ] ?? MOVE_WAYS[0];

/** How far the start of a stretch can go: put in with nothing left behind, it stays inside what is left. */
const mostMoved = (
  [start, end]: Stretch,
  duration: number,
  { copy, over }: WaveformMoveWay
) => (copy || over ? duration : duration - (end - start));

/** What a stretch taken to `to` asks; `null` where it was. */
export function movedTo(
  range: Stretch,
  to: number,
  duration: number,
  { copy, over }: WaveformMoveWay,
  track: string | null
): WaveformEdit | null {
  const most = mostMoved(range, duration, { copy, over });
  const at = Math.min(Math.max(to, 0), most);
  return Math.abs(at - range[0]) < 1e-9
    ? null
    : { copy, over, range, to: at, track, type: "move" };
}

/**
 * Where a stretch dragged to `raw` lands: back where it was, else where a cue
 * takes it, within reach. Put in, it goes in at the cue; over what is there,
 * its start goes onto the cue, else its end. Gives the cue that took it too.
 */
export function landedMove(
  range: Stretch,
  raw: number,
  way: WaveformMoveWay,
  {
    cues,
    duration,
    within,
  }: { cues: readonly number[]; duration: number; within: number }
): { cue: number | null; to: number } {
  const [start, end] = range;
  const length = end - start;
  const most = mostMoved(range, duration, way);
  const at = Math.min(Math.max(raw, 0), most);
  if (Math.abs(at - start) <= within) {
    return { cue: null, to: start };
  }
  // What goes takes the cues inside it along.
  const places = [0, ...cues, duration].filter(
    (cue) => way.copy || cue <= start || cue >= end
  );
  const nearest = (toOf: (cue: number) => number) => {
    let found: { cue: number | null; to: number } | null = null;
    let least = within;
    for (const cue of places) {
      const to = toOf(cue);
      const away = Math.abs(to - at);
      if (away <= least && to >= 0 && to <= most) {
        found = { cue, to };
        least = away;
      }
    }
    return found;
  };
  const byStart = nearest((cue) =>
    // What is after it comes sooner by as much as was taken.
    way.copy || way.over || cue <= start ? cue : cue - length
  );
  return (
    byStart ??
    (way.over ? nearest((cue) => cue - length) : null) ?? { cue: null, to: at }
  );
}

/** What taking `ranges` out asks, in order; `null` with none. */
export function removedOf(
  ranges: readonly Stretch[],
  track: string | null
): WaveformEdit | null {
  const all = ranges
    .filter(([start, end]) => end > start)
    .sort(([a], [b]) => a - b);
  const [first] = all;
  const last = all.at(-1);
  return first && last
    ? { range: [first[0], last[1]], ranges: all, track, type: "remove" }
    : null;
}

/** Where a time is once `ranges` are gone: one that was in them, where they were. */
const timeLeft = (time: number, ranges: readonly Stretch[]) =>
  ranges.reduce(
    (left, [start, end]) => left - Math.max(0, Math.min(time, end) - start),
    time
  );

/** The sound with `ranges` gone. */
function piecesLeft(ranges: readonly Stretch[], duration: number) {
  const starts = [0, ...ranges.map(([, end]) => end)];
  return starts.map((start, index) => ({
    from: [start, ranges[index]?.[0] ?? duration] as const,
    gain: 1,
    to: timeLeft(start, ranges),
  }));
}

/** Where what is selected is once `edit` is made: where it was moved, or back by what a crossfade took before it. */
export function selectedAfter(
  [start, end]: Stretch,
  edit: WaveformEdit | null
): Stretch {
  if (edit?.type === "move") {
    return [edit.to, edit.to + end - start];
  }
  if (edit?.type === "length") {
    return [start, Math.max(start, edit.to)];
  }
  if (edit?.type === "remove") {
    // A caret, where it was.
    const at = timeLeft(start, edit.ranges);
    return [at, at];
  }
  if (edit?.type === "paste") {
    return pastedIn(edit).at(-1) ?? [start, end];
  }
  if (edit?.type === "crop") {
    return [0, 0];
  }
  if (edit?.type !== "crossfade" || edit.edge === "out") {
    return [start, end];
  }
  const length = edit.range[1] - edit.range[0];
  return [start - length, end - length];
}

/** Where a time is once its stretch is moved: with it, or with what made room for it. */
function timeMoved(
  time: number,
  { copy, over, range, to }: Extract<WaveformEdit, { type: "move" }>
) {
  const [start, end] = range;
  if (time >= start && time <= end) {
    return time - start + to;
  }
  if (over) {
    return time;
  }
  const length = end - start;
  const left = copy || time < start ? time : time - length;
  return left >= to ? left + length : left;
}

/** Where a time of the sound is once `edit` is made: what a crossfade took is at its seam, and what is after it comes sooner. */
export function timeAfter(time: number, edit: WaveformEdit | null) {
  if (intoOther(edit)) {
    return time;
  }
  if (edit?.type === "move") {
    return timeMoved(time, edit);
  }
  if (edit?.type === "length") {
    return timeLengthened(time, edit);
  }
  if (edit?.type === "remove") {
    return timeLeft(time, edit.ranges);
  }
  if (edit?.type === "paste") {
    return timePasted(time, edit);
  }
  if (edit?.type === "crop") {
    const [from, to] = edit.range;
    return Math.min(Math.max(time, from), to) - from;
  }
  if (edit?.type !== "crossfade") {
    return time;
  }
  const [start, end] = edit.range;
  return time >= end ? time - (end - start) : Math.min(time, start);
}

/** A stretch of the sound as it is now, `from`, drawn at `to` at `gain`. */
export interface WaveformPiece {
  from: Stretch;
  gain: number;
  /** How long it is there. @default as long as it is now */
  length?: number;
  to: number;
}

/** The gain of a fade `share` of the way through its stretch. */
const fadeAt = (
  { curve, edge }: Extract<WaveformEdit, { type: "fade" }>,
  share: number
) => CURVES[curve](edge === "in" ? share : 1 - share);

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

/** The pieces with `[start, end]` of the picture left free. */
const carved = (pieces: readonly WaveformPiece[], [start, end]: Stretch) =>
  pieces.flatMap((piece) => {
    const { from, to } = piece;
    const shift = from[0] - to;
    const last = to + from[1] - from[0];
    return [
      { ...piece, from: [from[0], Math.min(last, start) + shift] as const },
      {
        ...piece,
        from: [Math.max(to, end) + shift, from[1]] as const,
        to: Math.max(to, end),
      },
    ];
  });

/** The track a stretch goes out of to another: silence where it was, or as it is for a copy. */
const piecesLeftFor = (
  { copy, range }: Extract<WaveformEdit, { type: "move" }>,
  duration: number
): WaveformPiece[] =>
  copy
    ? [{ from: [0, duration], gain: 1, to: 0 }]
    : [
        { from: [0, range[0]], gain: 1, to: 0 },
        { from: range, gain: 0, to: range[0] },
        { from: [range[1], duration], gain: 1, to: range[1] },
      ];

/** Whether a move takes its stretch to another track. */
export const intoOther = (edit: WaveformEdit | null) =>
  edit?.type === "move" && edit.into !== undefined;

/** The sound with a stretch of it moved. */
function piecesMoved(
  { copy, over, range, to }: Extract<WaveformEdit, { type: "move" }>,
  duration: number
): WaveformPiece[] {
  const [start, end] = range;
  const length = end - start;
  if (over) {
    const whole = { from: [0, duration] as const, gain: 1, to: 0 };
    const under = copy
      ? [whole]
      : [
          ...carved([whole], range),
          // Silence where it was.
          { from: range, gain: 0, to: start },
        ];
    return [...carved(under, [to, to + length]), { from: range, gain: 1, to }];
  }
  const before: Stretch[] =
    copy || to <= start
      ? [[0, to]]
      : [
          [0, start],
          [end, to + length],
        ];
  const after: Stretch[] =
    copy || to > start
      ? [[copy ? to : to + length, duration]]
      : [
          [to, start],
          [end, duration],
        ];
  let at = 0;
  return [...before, range, ...after].map((from) => {
    const piece = { from, gain: 1, to: at };
    at += from[1] - from[0];
    return piece;
  });
}

/** The sound with a level or a fade over each of its stretches, and as it was between them. */
function piecesLeveled(
  edit: Extract<WaveformEdit, { type: "fade" | "gain" }>,
  duration: number
): WaveformPiece[] {
  const over = overOf(edit);
  const gain = edit.type === "gain" ? 10 ** (edit.db / 20) : 1;
  const starts = [0, ...over.map(([, end]) => end)];
  return starts.flatMap((from, index) => {
    const stretch = over[index];
    const between = {
      from: [from, stretch?.[0] ?? duration] as const,
      gain: 1,
      to: from,
    };
    if (!stretch) {
      return [between];
    }
    return edit.type === "gain"
      ? [between, { from: stretch, gain, to: stretch[0] }]
      : [between, ...ramp(stretch, stretch[0], (share) => fadeAt(edit, share))];
  });
}

/** The sound with `edit` made, as pieces of the one it is made of: what is drawn until the engine's comes. `line` is the gain line that one has, `known` whether it still has what is pasted. */
export function piecesOf(
  edit: WaveformEdit,
  duration: number,
  line: readonly WaveformGainPoint[] = [],
  known = false
): WaveformPiece[] {
  if (edit.type === "gain-line") {
    return lineChange(line, edit.points, duration).map(({ db, from, to }) => ({
      from: [from, to],
      gain: 10 ** (db / 20),
      to: from,
    }));
  }
  if (
    isBandEdit(edit) ||
    edit.type === "cue" ||
    edit.type === "record" ||
    edit.type === "insert" ||
    edit.type === "pitch"
  ) {
    return [{ from: [0, duration], gain: 1, to: 0 }];
  }
  const [start, end] = edit.range;
  const pieces = () => {
    if (edit.type === "move" && edit.into !== undefined) {
      return piecesLeftFor(edit, duration);
    }
    if (edit.type === "gain" || edit.type === "fade") {
      return piecesLeveled(edit, duration);
    }
    if (edit.type === "move") {
      return piecesMoved(edit, duration);
    }
    if (edit.type === "warp") {
      return piecesWarped(edit, duration);
    }
    if (edit.type === "remove") {
      return piecesLeft(edit.ranges, duration);
    }
    if (edit.type === "paste") {
      return piecesPasted(edit, duration, known);
    }
    if (edit.type === "crop") {
      return [{ from: edit.range, gain: 1, to: 0 }];
    }
    if (edit.type === "length") {
      return piecesLengthened(edit, duration);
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

/** The lines drawn over `edit` while it is made: a fade's curve, both of a crossfade's, a gain's level; none for the others. */
export function rampsOf(edit: WaveformEdit, duration: number): WaveformRamp[] {
  if (
    !(edit.type === "gain" || edit.type === "fade" || edit.type === "crossfade")
  ) {
    return [];
  }
  const line = (range: Stretch, gainAt: (share: number) => number) => ({
    gains: Array.from({ length: LINE_STEPS + 1 }, (_, index) =>
      gainAt(index / LINE_STEPS)
    ),
    range,
  });
  if (edit.type === "gain") {
    const gain = 10 ** (edit.db / 20);
    return overOf(edit).map((range) => line(range, () => gain));
  }
  if (edit.type === "fade") {
    return overOf(edit).map((range) =>
      line(range, (share) => fadeAt(edit, share))
    );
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

/** A way of moving, in words. */
export function describeWay({ copy, over }: WaveformMoveWay) {
  if (copy) {
    return over ? "Overwrite with a copy" : "Insert a copy";
  }
  return over ? "Overwrite" : "Insert";
}

const inAll = ({ also }: { also?: readonly Stretch[] }) =>
  also?.length ? `, ${also.length + 1} ranges` : "";

const describeBand = (
  edit: Extract<WaveformEdit, { type: "band" | "repair" }>
) => {
  const level =
    edit.type === "band" && edit.db !== null ? formatGain(edit.db) : "Removed";
  return `${edit.type === "repair" ? "Rebuilt" : level}, ${boxesText(edit.boxes)}`;
};

const describeMove = (
  edit: Extract<WaveformEdit, { type: "move" }>,
  seconds: (length: number) => string
) =>
  edit.into === undefined
    ? `${describeWay(edit)} at ${seconds(edit.to)}`
    : `${edit.copy ? "Copy" : "Move"} to ${edit.into ?? "a new track"} at ${seconds(edit.to)}`;

/** What an edit is, in words; `seconds` writes a length, or a time. */
export const describeEdit = (
  edit: WaveformEdit,
  seconds: (length: number) => string
) =>
  `${describeOne(edit, seconds)}${edit.across ? `, ${edit.across.length} tracks` : ""}`;

function describeOne(edit: WaveformEdit, seconds: (length: number) => string) {
  if (edit.type === "gain") {
    return `${formatGain(edit.db)}${inAll(edit)}`;
  }
  if (isBandEdit(edit)) {
    return describeBand(edit);
  }
  if (edit.type === "move") {
    return describeMove(edit, seconds);
  }
  if (edit.type === "length") {
    return describeLength(edit, seconds);
  }
  if (edit.type === "paste") {
    const { length: count } = edit.at;
    return `Pasted ${seconds(clipLength(edit.clip))}${count > 1 ? `, ${count} places` : ""}`;
  }
  if (edit.type === "crop") {
    return `Cropped to ${seconds(edit.range[1] - edit.range[0])}`;
  }
  if (edit.type === "remove") {
    const { length: count } = edit.ranges;
    const gone = edit.ranges.reduce((all, [from, to]) => all + to - from, 0);
    return `Deleted ${seconds(gone)}${count > 1 ? `, ${count} ranges` : ""}`;
  }
  if (edit.type === "warp" || edit.type === "cue") {
    return describeCue(edit, seconds);
  }
  if (edit.type === "insert") {
    return `Pasted ${edit.name}`;
  }
  if (edit.type === "record") {
    return `Recorded ${seconds(edit.range[1] - edit.range[0])}`;
  }
  if (edit.type === "pitch") {
    return `Pitch ${describeSemitones(edit.semitones)}`;
  }
  if (edit.type === "gain-line") {
    const { length: count } = edit.points;
    return `Gain line, ${count} point${count === 1 ? "" : "s"}`;
  }
  const length = seconds(edit.range[1] - edit.range[0]);
  return edit.type === "crossfade"
    ? `Crossfade ${length}`
    : `Fade ${edit.edge} ${length}, ${CURVE_WORDS[edit.curve]}${inAll(edit)}`;
}

/** A cue moved, or put or taken off, in words. */
const describeCue = (
  edit: Extract<WaveformEdit, { type: "cue" | "warp" }>,
  seconds: (length: number) => string
) =>
  edit.type === "warp"
    ? `Cue to ${seconds(edit.to)}`
    : `Cue ${edit.on ? "added" : "removed"} at ${seconds(edit.time)}`;

/** What a handle does, in words, before it is dragged. */
export function describeHandle(
  handle: WaveformEditHandle,
  curve: WaveformFadeCurve,
  way: WaveformMoveWay
) {
  if (handle === "gain") {
    return "Level";
  }
  return handle === "move"
    ? describeWay(way)
    : `Fade ${handle === "fade-in" ? "in" : "out"}, ${CURVE_WORDS[curve]}`;
}
