/** Guides: what a step or an edit sets, as marks over the sound, never the sound itself. Pure: an element draws them. */

import { pastedIn } from "./clip";
import type { Stretch } from "./cues";
import {
  crossedHalf,
  describeEdit,
  FADE_CURVES,
  fadeGain,
  formatGain,
  overOf,
  selectedAfter,
  timeAfter,
  type WaveformEdit,
  type WaveformFadeCurve,
  type WaveformFadeEdge,
} from "./edits";
import { formatFrequency } from "./frequencies";
import { formatTime } from "./ruler";

/** A pitch over time, as `[time, hertz]` points in order: 0 Hz where there is none. */
export type WaveformPitch = readonly (readonly [number, number])[];

/**
 * A mark over the sound of what something sets: a line for what it sets or
 * keeps, a veil for what it takes away. `range` is in `duration` units, a
 * level in decibels under full scale, a frequency in hertz. Levels and fades
 * show over the wave, frequencies and pitches over a spectrogram.
 */
export type WaveformGuide = {
  /** Over every row, not the one of the track edited. @default false */
  every?: boolean;
  /** What is written by it, in place of its own words. */
  label?: string;
  /** Fainter than the others, as one not pointed at. @default false */
  quiet?: boolean;
  /** The track it is over. @default the one edited */
  track?: string;
} & (
  | { range: Stretch; type: "range" }
  /** What goes: a stretch of time, a band of frequencies, or both. */
  | { band?: Stretch; range?: Stretch; type: "cut" }
  /** A level, either side of silence. With `from`, where the peak was too, and what is between them veiled. */
  | { db: number; from?: number; range?: Stretch; type: "level" }
  /** A fade along its curve, `equal` a crossfade's. With `taken`, what it takes off is veiled. */
  | {
      curve?: WaveformFadeCurve | "equal";
      edge: WaveformFadeEdge;
      range: Stretch;
      taken?: boolean;
      type: "fade";
    }
  | { time: number; type: "time" }
  | { hz: number; type: "frequency" }
  | { band: Stretch; range: Stretch; type: "box" }
  /** The notes a tune lands on, as MIDI numbers, the root's stronger, within a band. */
  | {
      band?: Stretch;
      notes: readonly number[];
      range?: Stretch;
      root?: number;
      /** The frequency of A4. @default 440 */
      tuning?: number;
      type: "notes";
    }
  /** A pitch as it was, and as it is. */
  | { after: WaveformPitch; before: WaveformPitch; type: "pitch" }
);

/** How a guide's path is drawn. */
export type GuideKind = "bar" | "before" | "faint" | "line" | "veil";

/** What draws a guide in a row: its paths in a square of 1 by 1, its words where they go. */
export interface GuideMarks {
  paths: { d: string; kind: GuideKind }[];
  tags: {
    /** Which side of `x` it is written on. */
    side: "after" | "before";
    text: string;
    /** Both shares of the row. */
    x: number;
    y: number;
  }[];
}

/** Where things are in a row. */
export interface GuidePlace {
  /** How far across a time is, the window from 0 to 1. */
  across: (time: number) => number;
  /** How far down a frequency is, the row from 0 to 1. */
  deep: (hz: number) => number;
  /** How far down a sample value is. */
  down: (level: number) => number;
  /** The row's height, in pixels. */
  height: number;
  spectral: boolean;
}

/** The frequencies a voice sings, where a tune has no band of its own. */
const VOICE: Stretch = [60, 1000];

const NOTE_NAMES = "C C# D D# E F F# G G# A A# B".split(" ");

const noteName = (note: number) =>
  `${NOTE_NAMES[note % 12]}${Math.floor(note / 12) - 1}`;

/** Closer than this in pixels, a note's line gives way to the last, and its name. */
const NOTE_LINES = 4;
const NOTE_NAMES_ROOM = 12;

/** How many segments a fade's line has. */
const STEPS = 32;

/** The height of words, in pixels, with the room around them. */
const WORDS = 11;

const within = (value: number) => Math.min(Math.max(value, 0), 1);
/** Out of the window a line goes no further: a far one is not worth its length. */
const near = (value: number) => Math.min(Math.max(value, -1), 2);

const path = (points: readonly (readonly [number, number])[]) =>
  points
    .map(
      ([x, y], index) => `${index ? "L" : "M"}${x.toFixed(5)} ${y.toFixed(4)}`
    )
    .join("");

const lineOf = (x0: number, y0: number, x1: number, y1: number) =>
  path([
    [x0, y0],
    [x1, y1],
  ]);

const rectOf = (x0: number, y0: number, x1: number, y1: number) =>
  `${path([
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ])}Z`;

const levelOf = (db: number) => 10 ** (db / 20);

const decibels = (db: number) => `${Number(db.toFixed(1)) || 0} dB`;

const hertz = (hz: number) => `${formatFrequency(hz)} Hz`;

type Of<Type extends WaveformGuide["type"]> = Extract<
  WaveformGuide,
  { type: Type }
>;

/** The window's share a stretch is over, the whole of it for none. */
function spanOf(range: Stretch | undefined, { across }: GuidePlace) {
  return range
    ? ([near(across(range[0])), near(across(range[1]))] as const)
    : ([0, 1] as const);
}

function rangeMarks(
  { label, range }: Of<"range">,
  place: GuidePlace
): GuideMarks {
  const [from, to] = spanOf(range, place);
  return {
    paths: [
      {
        d: rectOf(from, 1 - 2 / place.height, to, 1),
        kind: "bar",
      },
    ],
    tags: label
      ? [
          {
            side: "after",
            text: label,
            x: from,
            y: 1 - WORDS / place.height,
          },
        ]
      : [],
  };
}

/** What a cut of frequencies says: under or over one, where it reaches an end of the row. */
function cutWords([low, high]: Stretch, { deep }: GuidePlace) {
  if (low <= 0 || deep(low) >= 1) {
    return `cut under ${hertz(high)}`;
  }
  return deep(high) <= 0
    ? `cut over ${hertz(low)}`
    : `cut ${formatFrequency(low)} to ${hertz(high)}`;
}

function cutMarks({ band, range }: Of<"cut">, place: GuidePlace): GuideMarks {
  if (band && !place.spectral) {
    return { paths: [], tags: [] };
  }
  const [from, to] = spanOf(range, place);
  const top = band ? within(place.deep(band[1])) : 0;
  const foot = band ? within(place.deep(band[0])) : 1;
  const edges = [
    ...(range ? [from, to].map((x) => lineOf(x, top, x, foot)) : []),
    ...(band
      ? [top, foot]
          .filter((y) => y > 0 && y < 1)
          .map((y) => lineOf(from, y, to, y))
      : []),
  ];
  return {
    paths: [
      { d: rectOf(from, top, to, foot), kind: "veil" },
      ...edges.map((d) => ({ d, kind: "line" as const })),
    ],
    tags:
      band && foot > top
        ? [
            {
              side: "after",
              text: cutWords(band, place),
              x: from,
              y:
                top > 0
                  ? top + WORDS / place.height
                  : foot - WORDS / place.height,
            },
          ]
        : [],
  };
}

/** Where the words of a level go: between where it was and where it is, with room there, else over it, or under at the row's top. */
function wordsDown(is: number, was: number, height: number) {
  if (Math.abs(is - was) * height > 2 * WORDS) {
    return (is + was) / 2;
  }
  const away = WORDS / height;
  return is < 1.5 * away ? Math.max(is, was) + away : Math.min(is, was) - away;
}

function levelMarks(
  { db, from, range }: Of<"level">,
  place: GuidePlace
): GuideMarks {
  if (place.spectral) {
    return { paths: [], tags: [] };
  }
  const [left, right] = spanOf(range, place);
  const sides = [1, -1];
  const at = (level: number, side: number) => place.down(side * levelOf(level));
  const was = from ?? db;
  return {
    paths: [
      ...(from === undefined
        ? []
        : sides.flatMap((side) => [
            {
              d: rectOf(left, at(from, side), right, at(db, side)),
              kind: "veil" as const,
            },
            {
              d: lineOf(left, at(from, side), right, at(from, side)),
              kind: "before" as const,
            },
          ])),
      ...sides.map((side) => ({
        d: lineOf(left, at(db, side), right, at(db, side)),
        kind: "line" as const,
      })),
    ],
    tags: [
      {
        side: from === undefined ? "before" : "after",
        text:
          from === undefined
            ? decibels(db)
            : `${decibels(from)} → ${decibels(db)}, ${formatGain(Number((db - from).toFixed(1)) || 0)}`,
        x: from === undefined ? right : left,
        y: wordsDown(at(db, 1), at(was, 1), place.height),
      },
    ],
  };
}

const gainAlong = (curve: WaveformFadeCurve | "equal", share: number) =>
  curve === "equal" ? Math.sin((share * Math.PI) / 2) : fadeGain(curve, share);

function fadeMarks(
  { curve = "linear", edge, range, taken }: Of<"fade">,
  place: GuidePlace
): GuideMarks {
  if (place.spectral) {
    return { paths: [], tags: [] };
  }
  const [start, end] = range;
  const paths = [1, -1].flatMap((side) => {
    const points = Array.from({ length: STEPS + 1 }, (_, index) => {
      const share = index / STEPS;
      const gain = gainAlong(curve, edge === "in" ? share : 1 - share);
      return [
        place.across(start + share * (end - start)),
        place.down(side * gain),
      ] as const;
    });
    const corner = [
      place.across(edge === "in" ? start : end),
      place.down(side),
    ] as const;
    return [
      ...(taken
        ? [{ d: `${path([...points, corner])}Z`, kind: "veil" as const }]
        : []),
      { d: path(points), kind: "line" as const },
    ];
  });
  return {
    paths,
    tags: taken
      ? [
          {
            side: edge === "in" ? "after" : "before",
            text: `${edge} ${Number((end - start).toFixed(2))} s`,
            x: place.across(edge === "in" ? end : start),
            y: WORDS / place.height,
          },
        ]
      : [],
  };
}

function timeMarks({ time }: Of<"time">, { across }: GuidePlace): GuideMarks {
  const x = across(time);
  return { paths: [{ d: lineOf(x, 0, x, 1), kind: "line" }], tags: [] };
}

function frequencyMarks(
  { hz }: Of<"frequency">,
  place: GuidePlace
): GuideMarks {
  const y = place.deep(hz);
  return place.spectral && y >= 0 && y <= 1
    ? {
        paths: [{ d: lineOf(0, y, 1, y), kind: "before" }],
        tags: [
          {
            side: "before",
            text: hertz(hz),
            x: 1,
            y:
              y +
              (y * place.height < 2 * WORDS ? WORDS : -WORDS) / place.height,
          },
        ],
      }
    : { paths: [], tags: [] };
}

function boxMarks({ band, range }: Of<"box">, place: GuidePlace): GuideMarks {
  if (!place.spectral) {
    return { paths: [], tags: [] };
  }
  const [from, to] = spanOf(range, place);
  return {
    paths: [
      {
        d: rectOf(
          from,
          near(place.deep(band[1])),
          to,
          near(place.deep(band[0]))
        ),
        kind: "line",
      },
    ],
    tags: [],
  };
}

function notesMarks(
  { band = VOICE, notes, range, root = 0, tuning = 440 }: Of<"notes">,
  place: GuidePlace
): GuideMarks {
  const marks: GuideMarks = { paths: [], tags: [] };
  if (!place.spectral) {
    return marks;
  }
  const [from, to] = spanOf(range, place);
  let line = Number.POSITIVE_INFINITY;
  let named = Number.POSITIVE_INFINITY;
  for (const note of [...notes].sort((a, b) => a - b)) {
    const hz = tuning * 2 ** ((note - 69) / 12);
    const y = place.deep(hz);
    const pixels = y * place.height;
    const shown = hz >= band[0] && hz <= band[1] && y >= 0 && y <= 1;
    if (!shown || line - pixels < NOTE_LINES) {
      continue;
    }
    line = pixels;
    marks.paths.push({
      d: lineOf(from, y, to, y),
      kind: (note - root) % 12 ? "faint" : "line",
    });
    if (named - pixels >= NOTE_NAMES_ROOM) {
      named = pixels;
      marks.tags.push({ side: "before", text: noteName(note), x: to, y });
    }
  }
  return marks;
}

/** A pitch's line, broken where there is none. */
function pitchPath(pitch: WaveformPitch, { across, deep }: GuidePlace) {
  let drawing = false;
  return pitch
    .map(([time, hz]) => {
      const step = drawing ? "L" : "M";
      drawing = hz > 0;
      return drawing
        ? `${step}${across(time).toFixed(5)} ${deep(hz).toFixed(4)}`
        : "";
    })
    .join("");
}

/** The semitones under which a pitch is the same, to an ear. */
const SAME_PITCH = 0.25;

function pitchMarks(
  { after, before }: Of<"pitch">,
  place: GuidePlace
): GuideMarks {
  if (!place.spectral) {
    return { paths: [], tags: [] };
  }
  // Named where they are furthest apart in the window.
  let most = -1;
  let found: { is: number; was: number; x: number } | null = null;
  for (const [index, [time, hz]] of after.entries()) {
    const was = before[index]?.[1] ?? 0;
    const x = place.across(time);
    const apart = was && hz ? Math.abs(12 * Math.log2(hz / was)) : -1;
    if (x >= 0 && x <= 1 && apart > most) {
      most = apart;
      found = { is: place.deep(hz), was: place.deep(was), x };
    }
  }
  const away = (WORDS + 3) / place.height;
  const tags: GuideMarks["tags"] = [];
  if (found && most < SAME_PITCH) {
    const { is, x } = found;
    tags.push({ side: "after", text: "pitch kept", x, y: is - away });
  } else if (found) {
    const { is, was, x } = found;
    const up = is < was ? away : -away;
    tags.push(
      { side: "after", text: "before", x, y: was + up },
      { side: "after", text: "after", x, y: is - up }
    );
  }
  return {
    paths: [
      { d: pitchPath(before, place), kind: "before" },
      { d: pitchPath(after, place), kind: "line" },
    ],
    tags,
  };
}

/** Each type's drawing, and the keys it takes: those it cannot do without first. */
const TYPES: {
  [Type in WaveformGuide["type"]]: {
    draw: (guide: Of<Type>, place: GuidePlace) => GuideMarks;
    may: readonly string[];
    needs: readonly string[];
  };
} = {
  box: { draw: boxMarks, may: [], needs: ["range", "band"] },
  cut: { draw: cutMarks, may: ["range", "band"], needs: [] },
  fade: { draw: fadeMarks, may: ["curve", "taken"], needs: ["range", "edge"] },
  frequency: { draw: frequencyMarks, may: [], needs: ["hz"] },
  level: { draw: levelMarks, may: ["from", "range"], needs: ["db"] },
  notes: {
    draw: notesMarks,
    may: ["range", "band", "root", "tuning"],
    needs: ["notes"],
  },
  pitch: { draw: pitchMarks, may: [], needs: ["before", "after"] },
  range: { draw: rangeMarks, may: [], needs: ["range"] },
  time: { draw: timeMarks, may: [], needs: ["time"] },
};

/** Where the words of a guide with none of its own go: by its start, at the top. */
function startOf(guide: WaveformGuide, place: GuidePlace) {
  const from = "range" in guide ? guide.range?.[0] : undefined;
  const at = guide.type === "time" ? guide.time : from;
  return at === undefined ? 0 : place.across(at);
}

/** A guide's marks with its label in place of its words. */
function labelled(
  marks: GuideMarks,
  guide: WaveformGuide,
  place: GuidePlace
): GuideMarks {
  if (!(guide.label && marks.paths.length)) {
    return marks;
  }
  const [
    first = {
      side: "after" as const,
      x: startOf(guide, place),
      y: WORDS / place.height,
    },
  ] = marks.tags;
  return { ...marks, tags: [{ ...first, text: guide.label }] };
}

/** What draws `guide` in a row: nothing for one of the other view. */
export function marksOf(guide: WaveformGuide, place: GuidePlace): GuideMarks {
  const { draw } = TYPES[guide.type] as {
    draw: (asked: WaveformGuide, where: GuidePlace) => GuideMarks;
  };
  const marks = labelled(draw(guide, place), guide, place);
  if (!("range" in guide && guide.range)) {
    return {
      ...marks,
      tags: marks.tags.filter(({ x }) => x >= 0 && x <= 1),
    };
  }
  // Its words stay while a part of it is in the window.
  const [from, to] = guide.range.map(place.across) as [number, number];
  return to < 0 || from > 1
    ? { paths: [], tags: [] }
    : {
        ...marks,
        tags: marks.tags.map((tag) => ({ ...tag, x: within(tag.x) })),
      };
}

/** What an edit did, as guides over the sound it made. `peak` is how loud its range was before it, in decibels: a gain says where it goes from it. */
export function guidesOf(
  edit: WaveformEdit,
  { duration, peak = null }: { duration: number; peak?: number | null }
): WaveformGuide[] {
  if (edit.type === "gain-line") {
    // Its line is there to see.
    return [];
  }
  const over = edit.track === null ? {} : { track: edit.track };
  const label = describeEdit(edit, (length) => formatTime(length, 0.01));
  if (edit.type === "band" || edit.type === "repair") {
    const gone = edit.type === "band" && edit.db === null;
    return edit.boxes.flatMap(({ band, range }, index): WaveformGuide[] => [
      { ...over, range, type: "range", ...(index || gone ? {} : { label }) },
      { ...over, band, range, type: gone ? "cut" : "box" },
    ]);
  }
  if (edit.type === "cue") {
    return [{ ...over, label, time: edit.time, type: "time" }];
  }
  if (edit.type === "fade") {
    const { curve, edge } = edit;
    return overOf(edit).flatMap((range): WaveformGuide[] => [
      { ...over, range, type: "range" },
      { ...over, curve, edge, range, taken: true, type: "fade" },
    ]);
  }
  if (edit.type === "gain") {
    const { db, range } = edit;
    const others = (edit.also ?? []).map(
      (each): WaveformGuide => ({ ...over, range: each, type: "range" })
    );
    return peak === null
      ? [{ ...over, label, range, type: "range" }, ...others]
      : [
          { ...over, range, type: "range" },
          { ...over, db: peak + db, from: peak, range, type: "level" },
          ...others,
        ];
  }
  if (edit.type === "crossfade") {
    const [seam] = edit.range;
    const half = crossedHalf(edit.range, duration);
    const range = [seam - half, seam + half] as const;
    const fade = { ...over, curve: "equal", range, type: "fade" } as const;
    return [
      { ...over, label, range, type: "range" },
      { ...fade, edge: "out" },
      { ...fade, edge: "in" },
    ];
  }
  if (edit.type === "warp") {
    const { from, pins, to } = edit;
    const all = [...pins, from, to];
    return [
      {
        ...over,
        label,
        range: [
          pins.find((pin) => pin < from) ?? 0,
          pins.findLast((pin) => pin > from) ?? Math.max(duration, ...all),
        ],
        type: "range",
      },
      { ...over, time: to, type: "time" },
    ];
  }
  if (
    edit.type === "length" &&
    edit.mode === "trim" &&
    edit.to < edit.range[1]
  ) {
    // What went is not there to mark: where it was joined is.
    return [
      { ...over, label, range: [edit.range[0], edit.to], type: "range" },
      { ...over, time: edit.to, type: "time" },
    ];
  }
  if (edit.type === "paste") {
    return pastedIn(edit).map((range, index) => ({
      ...over,
      ...(index ? {} : { label }),
      range,
      type: "range",
    }));
  }
  if (edit.type === "crop") {
    const [start, end] = edit.range;
    return [{ ...over, label, range: [0, end - start], type: "range" }];
  }
  if (edit.type === "remove") {
    return edit.ranges.map(([start], index) => ({
      ...over,
      ...(index ? {} : { label }),
      time: timeAfter(start, edit),
      type: "time",
    }));
  }
  const landed = selectedAfter(edit.range, edit);
  return [
    { ...over, label, range: landed, type: "range" },
    ...landed.map((time) => ({ ...over, time, type: "time" }) as const),
  ];
}

/** The loudest of `channels` over a range of their `duration`, in decibels under full scale; `null` in silence. */
export function peakIn(
  channels: readonly ArrayLike<number>[],
  [start, end]: Stretch,
  duration: number
) {
  let most = 0;
  for (const channel of channels) {
    const rate = channel.length / duration;
    const last = Math.min(Math.ceil(end * rate), channel.length);
    for (let at = Math.max(0, Math.floor(start * rate)); at < last; at += 1) {
      most = Math.max(most, Math.abs(channel[at] ?? 0));
    }
  }
  return most > 0 ? 20 * Math.log10(most) : null;
}

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/** Two numbers in order, from 0 to `most`. */
const isStretch = (value: unknown, most: number) =>
  Array.isArray(value) &&
  value.length === 2 &&
  value.every(isNumber) &&
  value[0] >= 0 &&
  value[0] < value[1] &&
  value[1] <= most;

const isPitch = (value: unknown) =>
  Array.isArray(value) &&
  value.every(
    (point) =>
      Array.isArray(point) && point.length === 2 && point.every(isNumber)
  );

/** What a guide can be held to. */
interface GuideRoom {
  duration: number;
  /** Half the sample rate, in hertz. */
  top: number;
  tracks: readonly string[];
}

/** What each key has to be, in words, and whether a value is it. */
const KEYS: Record<
  string,
  [words: string, is: (value: unknown, room: GuideRoom) => boolean]
> = {
  after: ["[time, hertz] points", isPitch],
  band: [
    "[low, high] in hertz, up to half the sample rate",
    (value, { top }) => isStretch(value, top),
  ],
  before: ["[time, hertz] points", isPitch],
  curve: [
    `one of ${[...FADE_CURVES, "equal"].join(", ")}`,
    (value) => [...FADE_CURVES, "equal"].includes(value as WaveformFadeCurve),
  ],
  db: ["a number of decibels", isNumber],
  edge: ['"in" or "out"', (value) => value === "in" || value === "out"],
  every: ["true or false", (value) => typeof value === "boolean"],
  from: ["a number of decibels", isNumber],
  hz: [
    "a frequency in hertz, up to half the sample rate",
    (value, { top }) => isNumber(value) && value > 0 && value <= top,
  ],
  label: ["words", (value) => typeof value === "string"],
  notes: [
    "MIDI notes, from 0 to 127",
    (value) =>
      Array.isArray(value) &&
      value.every((note) => Number.isInteger(note) && note >= 0 && note < 128),
  ],
  quiet: ["true or false", (value) => typeof value === "boolean"],
  range: [
    "[start, end] inside the duration",
    (value, { duration }) => isStretch(value, duration),
  ],
  root: ["a MIDI note", isNumber],
  taken: ["true or false", (value) => typeof value === "boolean"],
  time: [
    "a time inside the duration",
    (value, { duration }) => isNumber(value) && value >= 0 && value <= duration,
  ],
  track: [
    "a track's name",
    (value, { tracks }) => tracks.includes(value as string),
  ],
  tuning: ["a frequency in hertz", (value) => isNumber(value) && value > 0],
};

const SHARED = ["every", "label", "quiet", "track"];

/** Why `guide` cannot be drawn, or `null`. */
export function guideRefused(guide: object, room: GuideRoom) {
  const { type, ...keys } = guide as { type?: string };
  if (!(type && Object.hasOwn(TYPES, type))) {
    return `No guide type "${type}". Types: ${Object.keys(TYPES).join(", ")}.`;
  }
  const { may, needs } = TYPES[type as WaveformGuide["type"]];
  const takes = [...needs, ...may, ...SHARED];
  const missing = needs.find((key) => !Object.hasOwn(keys, key));
  if (missing) {
    return `A guide of type "${type}" needs ${missing}: ${KEYS[missing]?.[0]}.`;
  }
  for (const [key, value] of Object.entries(keys)) {
    if (!takes.includes(key)) {
      return `No key "${key}" in a guide of type "${type}". Keys: ${takes.join(", ")}.`;
    }
    const [words, is] = KEYS[key] ?? [];
    if (value !== undefined && !is?.(value, room)) {
      return `The ${key} of a guide is ${words}.`;
    }
  }
  return null;
}
