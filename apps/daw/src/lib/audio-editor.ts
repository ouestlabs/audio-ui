import {
  type ChoiceParameter,
  parseOf,
  type ToggleParameter,
} from "@/lib/engine/device";
import { SCRUB_METHODS, type ScrubMethod } from "@/lib/engine/scrub";
import {
  isChain,
  type PlannedEdit,
  type SoundCallInfo,
  type SoundChain,
  type SoundLevels,
  type SoundStep,
  type SoundValue,
} from "@/lib/engine/sound";
import type {
  Model,
  ModelCallResult,
  ModelChange,
  Source,
} from "@/lib/models/model";
import { createParameter } from "@/lib/models/parameter";
import type { WaveformClip } from "@/components/audio-ui/waveform/clip";
import {
  describeEdit,
  FADE_CURVES,
  overOf,
  type WaveformEdit,
  type WaveformFadeCurve,
} from "@/components/audio-ui/waveform/edits";
import type { WaveformGainPoint } from "@/components/audio-ui/waveform/gain-line";
import {
  guidesOf,
  peakIn,
  type WaveformGuide,
} from "@/components/audio-ui/waveform/guides";
import {
  markersAfter,
  type WaveformMarker,
} from "@/components/audio-ui/waveform/markers";
import { formatTime } from "@/components/audio-ui/waveform/ruler";
import type { WaveformTrack } from "@/components/audio-ui/waveform/tracks";

/** The sound an audio editor edits, as a waveform draws it. */
export interface Audio {
  /** The samples of each channel, as the engine made them. */
  channels: readonly Float32Array[];
  /** Where its sounds start and end, in seconds, as the engine found them. */
  cues: readonly number[];
  /** How long it is, in seconds. */
  duration: number;
  /** The gain line it was made with. */
  gainLine?: readonly WaveformGainPoint[];
  /** How it reads, as the engine measured it as it made it: none where it was not made so. */
  levels?: SoundLevels;
  /** Its silences, `[from, to]` in seconds. */
  pauses: readonly (readonly [number, number])[];
  /** The sounds it is a mix of, when there are several. */
  tracks?: readonly WaveformTrack[];
}

/** A time as a script has it: to the microsecond, finer than a sample. */
const time = (seconds: number) => Number(seconds.toFixed(6));

/** What joins two sides of a cut without a click, in seconds. */
const SPLICE = 0.01;

/** A stretch moved, put in or over what is there, or a copy of it. */
function moveOf(
  { copy, over, to: landing }: Extract<WaveformEdit, { type: "move" }>,
  at: number,
  length: number
) {
  const to = time(landing);
  if (over) {
    return copy
      ? `.copy({ at: ${at}, d: ${length} }).paste(${to}).remove({ at: ${time(to + length)}, d: ${length} })`
      : `.move({ at: ${at}, d: ${length}, to: ${to}, xfade: ${SPLICE} })`;
  }
  return copy
    ? `.copy({ at: ${at}, d: ${length} }).paste(${to}, ${SPLICE})`
    : `.cut({ at: ${at}, d: ${length}, xfade: ${SPLICE} }).paste(${to}, ${SPLICE})`;
}

/** What audio.js does to a stretch in place, its length kept, as a step of the script says it done to that length. */
export const PROCESSES = {
  declick: (length: string) => `Clicks taken out of ${length}`,
  normalize: (length: string) => `Normalized ${length}`,
  repair: (length: string) => `Rebuilt ${length} from around it`,
} as const;

/** A process of audio.js the editor asks over a stretch: `normalize`, `declick` or `repair`. */
export type SoundProcess = keyof typeof PROCESSES;

/** An edit of the editor's own, beside the waveform's: audio.js's `process` over the range, its length kept. */
export interface ProcessEdit {
  across?: readonly string[];
  process: SoundProcess;
  range: readonly [number, number];
  track: string | null;
  type: "process";
}

/**
 * What audio.js does to the whole sound, its length kept: resampled to a
 * rate, its channels mixed to a count or some kept in an order (`null` a
 * silent one), or a channel's polarity flipped.
 */
export type SoundChange =
  | { rate: number; type: "resample" }
  | { channels: number | readonly (number | null)[]; type: "remix" }
  | { channel: number; type: "phase" };

/** An edit of the whole sound, beside the waveform's: a change of its rate or its channels, its range all of it. */
export interface WholeEdit {
  change: SoundChange;
  /** What it says it did, as its menu names it. */
  label: string;
  range: readonly [number, number];
  track: null;
  type: "whole";
}

/**
 * An edit chosen from the editor's list of edits: audio.js's calls, made in
 * turn on the whole sound or over a stretch of it, as the list names it.
 */
export interface CallEdit {
  /** The calls, each as the script writes it: `highpass(80)`, `trim(-40, { at: 1, d: 2 })`. */
  calls: readonly string[];
  /** What it says it did, as the list names it. */
  label: string;
  /** The stretch it was made over: all of the sound where it was made on all of it. */
  range: readonly [number, number];
  track: null;
  type: "calls";
}

/** An edit asked of the editor: one the waveform asks, a process of a stretch, a change of the whole sound, or one of the list's. */
export type AskedEdit = WaveformEdit | ProcessEdit | WholeEdit | CallEdit;

/** An edit as it is kept: a paste with what it needs of the sound as it was then. */
export type MadeEdit = AskedEdit & {
  /** A move into another track made it: it begins with what was carried. */
  made?: boolean;
  /** The silence between the end of a track and a paste past it, in seconds. */
  silence?: number;
  /** What is pasted, as a script. */
  sound?: string;
  /** How much of the track a stretch carried into it goes over, in seconds. */
  under?: number;
};

/** Whether an edit is made in `track`: its own, one a selection through several runs through, or the one a stretch is carried into. */
const isIn = (edit: MadeEdit, track: string | null) =>
  edit.track === track ||
  (track !== null &&
    "across" in edit &&
    Boolean(edit.across?.includes(track))) ||
  (edit.type === "move" && edit.into === track && !edit.made);

/** A stretch carried into another track: silence where it was, unless a copy, and over what is there where it goes. */
function carriedIn(
  edit: Extract<MadeEdit, { type: "move" }>,
  track: string | null
) {
  const at = time(edit.range[0]);
  const length = time(edit.range[1] - edit.range[0]);
  if (track === edit.track) {
    return edit.copy
      ? ""
      : `.remove({ at: ${at}, d: ${length} }).insert(${length}, { at: ${at} })`;
  }
  return overOfTake(edit, edit.to);
}

/** A sound put in at `to` over what is there: silence first to reach it, and as much as it goes over taken out after it. */
function overOfTake(edit: MadeEdit, to: number) {
  const length = edit.range[1] - edit.range[0];
  const padded = edit.silence ? `.insert(${time(edit.silence)})` : "";
  const over = edit.under
    ? `.remove({ at: ${time(to + length)}, d: ${time(edit.under)} })`
    : "";
  return `${padded}.insert(${edit.sound}, { at: ${time(to)} })${over}`;
}

/** What was copied of `sound`, a script, as one: its ranges one after the other. */
export function clipOf({ ranges }: WaveformClip, sound: string) {
  const [first, ...others] = ranges.map(
    ([start, end]) =>
      `${sound}.crop({ at: ${time(start)}, d: ${time(end - start)} })`
  );
  return `${first}${others.map((each) => `.insert(${each}, { xfade: ${SPLICE} })`).join("")}`;
}

/** A cue moved between the ones beside it: a marker for each, the start and the end holding by themselves. */
const warpOf = ({ from, pins, to }: Extract<WaveformEdit, { type: "warp" }>) =>
  `.warp([${[...pins.map((pin) => [pin, pin]), [from, to]]
    .sort(([a = 0], [b = 0]) => a - b)
    .map((marker) => `[${marker.map(time).join(", ")}]`)
    .join(", ")}])`;

/** A stretch made longer or shorter from its end: trimmed, or silence put after it; stretched, the pitch kept; or sped, the pitch following. */
function lengthOf(
  { mode, range: [start, end], to }: Extract<WaveformEdit, { type: "length" }>,
  at: number,
  length: number
) {
  if (mode === "trim") {
    return to < end
      ? `.remove({ at: ${time(to)}, d: ${time(end - to)}, xfade: ${SPLICE} })`
      : `.insert(${time(to - end)}, { at: ${time(end)} })`;
  }
  const ratio = (to - start) / (end - start);
  return `.${mode}(${time(mode === "speed" ? 1 / ratio : ratio)}, { at: ${at}, d: ${length} })`;
}

/** What was copied put in at each time, from the last back: each holds for those before it. */
function pasteOf({ at, silence, sound }: Extract<MadeEdit, { type: "paste" }>) {
  const calls = [...at]
    .reverse()
    .map((to) => `.insert(${sound}, { at: ${time(to)}, xfade: ${SPLICE} })`)
    .join("");
  return silence ? `.insert(${time(silence)})${calls}` : calls;
}

/** The sounds a script may read: a file pasted (`blob:`) or a page's address; anything else is never written into it. */
const SOUND_PROTOCOLS: ReadonlySet<string> = new Set([
  "blob:",
  "http:",
  "https:",
]);

/** `source` as an address a script may read, or `null`. */
export function soundSource(source: string) {
  try {
    const url = new URL(
      source,
      globalThis.location?.href ?? "http://localhost/"
    );
    return SOUND_PROTOCOLS.has(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

/** A cue, which the script leaves to the markers; a take; a pitch. */
function soundCallOf(
  edit: Extract<MadeEdit, { type: "cue" | "insert" | "pitch" | "record" }>,
  at: string | number,
  length: string | number
) {
  if (edit.type === "cue") {
    return "";
  }
  if (edit.type === "insert") {
    // A file kept by name, or the address it is read from.
    if (edit.sound) {
      return `.insert(${edit.sound}, { at: ${at} })`;
    }
    const source = soundSource(edit.source);
    return source
      ? `.insert(audio(${JSON.stringify(source)}), { at: ${at} })`
      : "";
  }
  return edit.type === "record"
    ? overOfTake(edit, edit.range[0])
    : `.pitch(${edit.semitones}, { at: ${at}, d: ${length} })`;
}

/** An edit as a step of the script, as audio.js makes it: what the studio shows of it. */
export const stepOf = (edit: MadeEdit) =>
  edit.type === "move" && edit.into !== undefined
    ? carriedIn(edit, edit.track)
    : callOf(edit);

/** A gain line drawn over the sound, as audio.js's gain along its points: nothing without one. */
const gainLineCallOf = (
  points: Extract<MadeEdit, { type: "gain-line" }>["points"]
) =>
  points.length
    ? `.gain({ t: [${points.map((point) => time(point[0])).join(", ")}], v: [${points.map((point) => point[1]).join(", ")}] })`
    : "";

/** A change of the whole sound, as audio.js makes it. */
function changeOf(change: SoundChange) {
  if (change.type === "resample") {
    return `.resample(${Math.round(change.rate)})`;
  }
  if (change.type === "phase") {
    return `.phase(180, { channel: ${change.channel} })`;
  }
  const { channels } = change;
  return typeof channels === "number"
    ? `.remix(${channels})`
    : `.remix([${channels.map((channel) => channel ?? "null").join(", ")}])`;
}

/** An edit of the editor's own, beside the waveform's, as audio.js makes it: a process of a stretch, a change of the whole sound, or the list's calls. */
function ownCallOf(
  edit: ProcessEdit | WholeEdit | CallEdit,
  at: number,
  length: number
) {
  if (edit.type === "process") {
    return `.${edit.process}({ at: ${at}, d: ${length} })`;
  }
  return edit.type === "whole"
    ? changeOf(edit.change)
    : edit.calls.map((call) => `.${call}`).join("");
}

/** An edit asked on the picture, as audio.js makes it. */
function callOf(edit: MadeEdit) {
  const at = time(edit.range[0]);
  const length = time(edit.range[1] - edit.range[0]);
  if (edit.type === "gain") {
    return overOf(edit)
      .map(
        ([from, to]) =>
          `.gain(${edit.db}, { at: ${time(from)}, d: ${time(to - from)} })`
      )
      .join("");
  }
  if (edit.type === "band" || edit.type === "repair") {
    const name = edit.type === "band" ? "spectral" : "repair";
    const level =
      edit.type === "band" && edit.db !== null ? `${edit.db}, ` : "";
    return edit.boxes
      .map(
        ({ band, range: [from, to] }) =>
          `.${name}([${band.map(Math.round).join(", ")}], ${level}{ at: ${time(from)}, d: ${time(to - from)} })`
      )
      .join("");
  }
  if (edit.type === "gain-line") {
    return gainLineCallOf(edit.points);
  }
  if (
    edit.type === "cue" ||
    edit.type === "insert" ||
    edit.type === "record" ||
    edit.type === "pitch"
  ) {
    return soundCallOf(edit, at, length);
  }
  if (edit.type === "warp") {
    return warpOf(edit);
  }
  if (edit.type === "paste") {
    return pasteOf(edit);
  }
  if (edit.type === "crop") {
    return `.crop({ at: ${at}, d: ${length} })`;
  }
  if (
    edit.type === "process" ||
    edit.type === "whole" ||
    edit.type === "calls"
  ) {
    return ownCallOf(edit, at, length);
  }
  if (edit.type === "remove") {
    // From the last back: each time holds for those before it.
    return edit.ranges
      .map(
        ([from, to]) =>
          `.remove({ at: ${time(from)}, d: ${time(to - from)}, xfade: ${SPLICE} })`
      )
      .reverse()
      .join("");
  }
  if (edit.type === "length") {
    return lengthOf(edit, at, length);
  }
  if (edit.type === "move") {
    return moveOf(edit, at, length);
  }
  return edit.type === "crossfade"
    ? `.crossfade({ at: ${at}, d: ${length} })`
    : overOf(edit)
        .map(([from, to]) => {
          const faded = time(to - from);
          return `.fade(${edit.edge === "in" ? faded : -faded}, { at: ${time(from)}, curve: '${edit.curve}' })`;
        })
        .join("");
}

/** The gain line a track has, while nothing was made over it since: an edit after it holds its gains, and a line begins again. */
export function gainLineOf(edits: readonly MadeEdit[], track: string | null) {
  const last = edits.findLast((edit) => edit.track === track);
  return last?.type === "gain-line" ? last.points : [];
}

/** How near two cues are to be the same one, in seconds. */
const SAME_CUE = 0.03;

/** The edits that put what follows elsewhere. */
const MOVES: ReadonlySet<AskedEdit["type"]> = new Set([
  "crop",
  "crossfade",
  "length",
  "move",
  "insert",
  "paste",
  "record",
  "remove",
]);

/** The cues found in a track, with each one moved where it was put: a stretched sound may not be found there again. An edit that moves the sound leaves those found alone. */
export function cuesWith(
  found: readonly number[],
  edits: readonly MadeEdit[],
  track: string | null
) {
  let placed: number[] = [];
  for (const edit of edits) {
    if (!isIn(edit, track)) {
      continue;
    }
    if (edit.type === "warp") {
      const others = placed.filter(
        (cue) => Math.abs(cue - edit.from) > SAME_CUE
      );
      placed = [...others, edit.to];
    } else if (MOVES.has(edit.type)) {
      placed = [];
    }
  }
  return [
    ...found.filter((cue) =>
      placed.every((each) => Math.abs(each - cue) > SAME_CUE)
    ),
    ...placed,
  ].sort((a, b) => a - b);
}

/** The cues found in a track, with those put by hand and without those taken off. */
export const cuesBy = (
  found: readonly number[],
  hand: readonly WaveformMarker[],
  track: string | null
) => {
  const own = hand.filter((each) => (each.track ?? null) === track);
  if (own.length === 0) {
    return found;
  }
  const at = (label: string) =>
    own.filter((each) => each.label === label).map(({ time: when }) => when);
  const off = at("off");
  return [
    ...found.filter((cue) =>
      off.every((each) => Math.abs(each - cue) > SAME_CUE)
    ),
    ...at("on"),
  ].sort((a, b) => a - b);
};

/** The cues by hand once one is put, or taken off: one put there before goes, one taken off there comes back. */
export function handAfter(
  hand: readonly WaveformMarker[],
  { on, time: at, track }: Extract<WaveformEdit, { type: "cue" }>
): readonly WaveformMarker[] {
  const there = (each: WaveformMarker) =>
    (each.track ?? null) === track && Math.abs(each.time - at) <= SAME_CUE;
  const undone = hand.some(
    (each) => there(each) && each.label === (on ? "off" : "on")
  );
  const rest = hand.filter((each) => !there(each));
  return undone
    ? rest
    : [
        ...rest,
        {
          id: `${at}`,
          label: on ? "on" : "off",
          time: at,
          ...(track === null ? {} : { track }),
        },
      ];
}

/** The script of a sound with the edits of `track` made, in the order they were asked. */
export const edited = (
  script: string,
  edits: readonly MadeEdit[],
  track: string | null
) =>
  script +
  edits
    .filter((edit) => isIn(edit, track))
    // A line has all its points: the next takes its place.
    .filter(
      (edit, index, all) =>
        edit.type !== "gain-line" || all[index + 1]?.type !== "gain-line"
    )
    .map((edit) =>
      edit.type === "move" && edit.into !== undefined
        ? carriedIn(edit, track)
        : callOf(edit)
    )
    .join("");

/**
 * The cues put and taken off by hand, a model a history tracks beside the
 * script: each change one step, and an edit that moves the sound carries them
 * along in its own step. They change no sound, and save into no file.
 */
export function createCues() {
  let value: readonly WaveformMarker[] = [];
  const listeners = new Set<(change: ModelChange) => void>();
  const put = (
    next: readonly WaveformMarker[],
    reason: string,
    source: Source
  ) => {
    const previous = value;
    value = next;
    for (const listener of listeners) {
      listener({
        gesture: false,
        previous,
        reason,
        source,
        type: "change",
        value,
      });
      listener({ previous, reason, source, type: "commit", value });
    }
  };
  return {
    /** The cues carried along by `edit`, made on a sound `duration` long: a process, a change of the whole sound and the list's edits, which audio.js alone knows the times of, carry none. */
    carry: (edit: MadeEdit, duration: number, source: Source) => {
      if (
        edit.type === "process" ||
        edit.type === "whole" ||
        edit.type === "calls" ||
        edit.type === "cue"
      ) {
        return;
      }
      const next = markersAfter(value, edit, duration);
      if (next !== value) {
        put(next, "edit", source);
      }
    },
    /** A cue put or taken off by hand: one put there before goes, one taken off there comes back. */
    cue: (edit: Extract<WaveformEdit, { type: "cue" }>, source: Source) =>
      put(handAfter(value, edit), "cue", source),
    get: () => value,
    id: "cues",
    label: "Cues",
    set: (next: unknown, origin: { reason: string; source: Source }) => {
      put(next as readonly WaveformMarker[], origin.reason, origin.source);
      return { ok: true };
    },
    subscribe: (listener: (change: ModelChange) => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type Cues = ReturnType<typeof createCues>;

/** Whether a value of a script is an object of named values: a call's options. */
const isOptions = (
  value: SoundValue | undefined
): value is { readonly [key: string]: SoundValue } =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** What a `mark()` step marks where it stands in the chain: its moment, or its stretch's start and length; `null` for a step of another call. */
export function markedBy({
  call,
}: Pick<SoundStep, "call">): { at: number; length: number } | null {
  if (call.name !== "mark") {
    return null;
  }
  const [first] = call.args;
  if (typeof first === "number") {
    return { at: first, length: 0 };
  }
  if (isOptions(first) && typeof first.at === "number") {
    const length = Number(first.d ?? first.duration ?? 0);
    return { at: first.at, length: Number.isFinite(length) ? length : 0 };
  }
  return null;
}

/** The id of the marker the `k`-th `mark()` step that runs sets, in `track`. */
export const markerId = (track: string | null, k: number) =>
  `${track === null ? "" : `${track}/`}marker-${k + 1}`;

/** A marker audio.js placed, as the waveform draws it. */
interface Placed {
  label: string;
  length: number;
  time: number;
}

/** Markers of one kind, each told by its step: the n-th in time the n-th step by the time it marks where they are as many, else the nearest pairs first, each step and each marker told once. */
function pairsOf(
  shown: readonly Placed[],
  own: readonly { at: number; k: number }[]
) {
  const pairs = new Map<Placed, number>();
  if (shown.length === own.length) {
    for (const [index, marker] of shown.entries()) {
      pairs.set(marker, own[index]?.k ?? 0);
    }
    return pairs;
  }
  const nearest = own
    .flatMap(({ at, k }) =>
      shown.map((each) => ({ far: Math.abs(each.time - at), k, marker: each }))
    )
    .sort((a, b) => a.far - b.far);
  const taken = new Set<number>();
  for (const { k, marker } of nearest) {
    if (!(taken.has(k) || pairs.has(marker))) {
      taken.add(k);
      pairs.set(marker, k);
    }
  }
  return pairs;
}

/**
 * The markers a chain's `mark()` steps set, where audio.js placed them once
 * the steps after them were made (`markers` and `regions` of what it made),
 * each told by its step as audio.js's editor tells them: of its kind, a
 * moment or a stretch, the n-th in time is the step that marks the n-th time
 * where they are as many, else the nearest pairs first. In the steps' order,
 * so one with no name has the number of its step; one no step is told by (a
 * step after it repeated it) comes after them.
 */
export function markersOf(
  {
    markers,
    regions,
  }: {
    markers: readonly { label: string; time: number }[];
    regions: readonly { at: number; duration: number; label: string }[];
  },
  steps: readonly SoundStep[],
  track: string | null = null
): WaveformMarker[] {
  const calls = steps.flatMap((step) => {
    const marked = step.on ? markedBy(step) : null;
    return marked ? [marked] : [];
  });
  const told: (WaveformMarker | undefined)[] = calls.map(() => undefined);
  const others: WaveformMarker[] = [];
  const drawn = (marker: Placed, id: string) => ({
    id,
    time: marker.time,
    ...(marker.label ? { label: marker.label } : {}),
    ...(marker.length > 0 ? { length: marker.length } : {}),
    ...(track === null ? {} : { track }),
  });
  const kinds: [boolean, readonly Placed[]][] = [
    [true, markers.map((marker) => ({ ...marker, length: 0 }))],
    [
      false,
      regions.map(({ at, duration, label }) => ({
        label,
        length: duration,
        time: at,
      })),
    ],
  ];
  for (const [moment, placed] of kinds) {
    const shown = placed.toSorted((a, b) => a.time - b.time);
    const own = calls
      .map(({ at, length }, k) => ({ at, k, moment: length === 0 }))
      .filter((each) => each.moment === moment)
      .sort((a, b) => a.at - b.at);
    const pairs = pairsOf(shown, own);
    for (const marker of shown) {
      const k = pairs.get(marker);
      if (k === undefined) {
        const id = markerId(track, calls.length + others.length);
        others.push(drawn(marker, `${id}-more`));
      } else {
        told[k] = drawn(marker, markerId(track, k));
      }
    }
  }
  return [
    ...told.filter((marker): marker is WaveformMarker => marker !== undefined),
    ...others,
  ];
}

/** A step's stretch of the sound, as its call says it, `{ at, d }` among its arguments; else all of a sound `duration` long. */
export function rangeOfStep(
  { call }: Pick<SoundStep, "call">,
  duration: number
): readonly [number, number] {
  const options = call.args.findLast(
    (arg) => isOptions(arg) && typeof arg.at === "number"
  );
  if (!isOptions(options)) {
    return [0, duration];
  }
  const at = Number(options.at);
  const length = Number(options.d ?? options.duration ?? 0);
  return [at, at + (Number.isFinite(length) ? length : 0)];
}

/** What a step does, in words: its name in the list of edits, else its call's. */
export const wordsOfStep = ({ call }: Pick<SoundStep, "call">) =>
  listedEdit(call.name)?.label ?? call.name;

/** A step as an edit of the list, to mark over the sound: its call as written in `text`, its words, and the stretch it is over. */
export const stepEditOf = (
  step: SoundStep,
  text: string,
  duration: number
): CallEdit => ({
  calls: [text.slice(step.place.from + 1, step.place.to)],
  label: wordsOfStep(step),
  range: rangeOfStep(step, duration),
  track: null,
  type: "calls",
});

/** The calls whose marks need what audio.js plans of them on the sound they take: where a trim cuts, the gain a normalize takes. */
export const PLANNED_CALLS: ReadonlySet<string> = new Set([
  "normalize",
  "shrink",
  "trim",
]);

/** A call's numbers and words in their order, and the options it ends with. */
function argumentsOf({ call }: Pick<SoundStep, "call">) {
  const values = call.args.filter(
    (arg): arg is number | string =>
      typeof arg === "number" || typeof arg === "string"
  );
  const options = call.args.findLast(isOptions);
  return { options: isOptions(options) ? options : {}, values };
}

/** A fade's ramps, as audio.js reads its arguments: `fade(in, out?, curve?)`, a negative one a fade out, each from `at` where it is given, else at the start or the end. */
function fadeGuides(
  step: Pick<SoundStep, "call">,
  duration: number
): WaveformGuide[] {
  const { options, values } = argumentsOf(step);
  const [into, out] = values;
  const named = [options.curve, ...values.slice(1)].find(
    (each): each is WaveformFadeCurve =>
      typeof each === "string" &&
      FADE_CURVES.includes(each as WaveformFadeCurve)
  );
  const at = typeof options.at === "number" ? options.at : null;
  const ramp = (
    length: number,
    edge: "in" | "out",
    from: number
  ): WaveformGuide => ({
    curve: named ?? "linear",
    edge,
    range: [from, from + length],
    taken: true,
    type: "fade",
  });
  const guides: WaveformGuide[] = [];
  if (typeof into === "number" && into > 0) {
    guides.push(ramp(into, "in", at ?? 0));
  } else if (typeof into === "number" && into < 0) {
    guides.push(ramp(-into, "out", at ?? duration + into));
  }
  if (typeof out === "number" && out !== 0) {
    guides.push(ramp(Math.abs(out), "out", duration - Math.abs(out)));
  }
  return guides;
}

/** What goes of a sound `duration` long when only `[from, to]` is kept. */
const cutAround = (
  [from, to]: readonly [number, number],
  duration: number
): WaveformGuide[] => [
  ...(from > 0 ? [{ range: [0, from] as const, type: "cut" as const }] : []),
  ...(to < duration
    ? [{ range: [to, duration] as const, type: "cut" as const }]
    : []),
];

/** What audio.js plans a step to cut: a crop's two ends, a removal's stretch. */
const plannedCuts = (planned: readonly PlannedEdit[], duration: number) =>
  planned.flatMap(([type, { at, duration: length }]): WaveformGuide[] => {
    if (typeof at !== "number" || typeof length !== "number") {
      return [];
    }
    if (type === "crop") {
      return cutAround([at, at + length], duration);
    }
    return type === "remove" ? [{ range: [at, at + length], type: "cut" }] : [];
  });

/** The level a step leaves a stretch at, from `from` dB at its peak: a gain's, audio.js's planned gain of a normalize held under its ceiling. */
function levelAfter(
  step: Pick<SoundStep, "call">,
  from: number,
  planned: readonly PlannedEdit[] | null
) {
  if (step.call.name === "gain") {
    const { options, values } = argumentsOf(step);
    const [gain] = values;
    if (typeof gain !== "number") {
      return null;
    }
    return options.unit === "linear"
      ? from + 20 * Math.log10(Math.abs(gain))
      : from + gain;
  }
  const gain = planned?.find(([type]) => type === "gain")?.[1].value;
  const ceiling = planned?.find(([type]) => type === "ceiling")?.[1].limit;
  if (typeof gain !== "number") {
    return null;
  }
  return typeof ceiling === "number"
    ? Math.min(from + gain, ceiling)
    : from + gain;
}

/** Where a removal goes: its `at` and length as written, else the stretch its options say. */
function removedOf(
  step: Pick<SoundStep, "call">,
  range: readonly [number, number]
): WaveformGuide[] {
  const [at, length] = argumentsOf(step).values;
  const cut =
    typeof at === "number" && typeof length === "number"
      ? ([at, at + length] as const)
      : range;
  return [{ range: cut, type: "cut" }];
}

/** What a gain or a normalize leaves a stretch at: the peak it was and the one after, what is between veiled; silence as what goes. `null` in silence, or where it is not known. */
function levelGuides(
  step: SoundStep,
  range: readonly [number, number],
  { duration, peakOf, planned }: StepMeasures
): WaveformGuide[] | null {
  const from = peakOf(range);
  const db = from === null ? null : levelAfter(step, from, planned);
  if (from === null || db === null) {
    return null;
  }
  const whole = range[0] <= 0 && range[1] >= duration;
  return Number.isFinite(db)
    ? [{ db, from, ...(whole ? {} : { range }), type: "level" }]
    : [{ range, type: "cut" }];
}

/** What a step is measured by, to mark it over the sound it takes. */
interface StepMeasures {
  /** How long the sound it takes is, in seconds. */
  duration: number;
  /** The sound's peak over a stretch, in dB; `null` in silence. */
  peakOf: (range: readonly [number, number]) => number | null;
  /** What audio.js plans of the step on that sound (`plannedOf`), for the calls of `PLANNED_CALLS`. */
  planned: readonly PlannedEdit[] | null;
}

/** The marks of the steps that say what they do, by their call: `null` for any other. */
function marksOf(
  step: SoundStep,
  range: readonly [number, number],
  measures: StepMeasures
): WaveformGuide[] | null {
  const { duration, planned } = measures;
  switch (step.call.name) {
    case "fade":
      return fadeGuides(step, duration);
    case "crop":
      return cutAround(range, duration);
    case "remove":
      return removedOf(step, range);
    case "trim":
    case "shrink":
      return planned ? plannedCuts(planned, duration) : null;
    case "normalize":
      return levelGuides(step, range, measures);
    case "gain":
      return linePointsOf(step) ? null : levelGuides(step, range, measures);
    default:
      return null;
  }
}

/**
 * What a step does, as marks over the sound it takes, as audio.js's editor
 * shows a step whose settings are open: a gain or a normalize as the peak it
 * was and the one it leaves, what is between them veiled; a fade as its
 * ramps, what they take off veiled; a trim, a crop or a removal as what
 * goes. Any other step marks the stretch it is over, by its name and what it
 * is set to.
 */
export function stepGuides(
  step: SoundStep,
  measures: StepMeasures
): WaveformGuide[] {
  const range = rangeOfStep(step, measures.duration);
  const marked = marksOf(step, range, measures);
  if (marked) {
    return marked;
  }
  const { label, said } = stepFace(step);
  return [{ label: said ? `${label} ${said}` : label, range, type: "range" }];
}

/** The points of a gain written as a line, `.gain({ t, v })`; none for any other step. */
export function linePointsOf({
  call,
}: Pick<SoundStep, "call">): readonly WaveformGainPoint[] | null {
  const [line] = call.args;
  if (
    call.name !== "gain" ||
    !isOptions(line) ||
    !Array.isArray(line.t) ||
    !Array.isArray(line.v)
  ) {
    return null;
  }
  const values = line.v;
  return line.t.map(
    (at, index): WaveformGainPoint => [Number(at), Number(values[index] ?? 1)]
  );
}

/** The gain line the steps draw: the points of the last step that runs, while it is a gain written as a line; a line has all its points, and the next edit made over it takes it in. */
export function gainLineIn(steps: readonly SoundStep[]) {
  const last = steps.findLast((step) => step.on);
  return (last && linePointsOf(last)) ?? [];
}

/** The calls that put what follows elsewhere: a cue found before one of them is found again in the sound it makes. */
const MOVING = new Set([
  "copy",
  "crop",
  "crossfade",
  "cut",
  "insert",
  "move",
  "pad",
  "paste",
  "remove",
  "speed",
  "stretch",
  "write",
]);

/** The calls among `steps` that put a moment of the sound at another time, those that run: what follows them, or what they reach. A take written over it moves nothing. */
export const retimingOf = (steps: readonly SoundStep[]) =>
  steps.flatMap(({ call, on }) =>
    on &&
    (call.name === "warp" ||
      call.name === "reverse" ||
      (MOVING.has(call.name) && call.name !== "write"))
      ? [call]
      : []
  );

/** The cues found in a sound, each one moved where a warp of the steps put it: a stretched sound may not be found there again. A step that moves the sound leaves those found alone. */
export function cuesWarped(
  found: readonly number[],
  steps: readonly SoundStep[]
) {
  let placed: number[] = [];
  for (const { call, on } of steps) {
    if (!on) {
      continue;
    }
    if (call.name === "warp" && Array.isArray(call.args[0])) {
      for (const pair of call.args[0]) {
        const [from, to] = Array.isArray(pair) ? pair.map(Number) : [];
        if (from !== undefined && to !== undefined && from !== to) {
          placed = [
            ...placed.filter((cue) => Math.abs(cue - from) > SAME_CUE),
            to,
          ];
        }
      }
    } else if (MOVING.has(call.name)) {
      placed = [];
    }
  }
  return [
    ...found.filter((cue) =>
      placed.every((each) => Math.abs(each - cue) > SAME_CUE)
    ),
    ...placed,
  ].sort((a, b) => a - b);
}

/** Whether a channel's polarity is flipped by the steps that run: an odd count of flips, `.phase(180, { channel })`. */
export const flippedIn = (steps: readonly SoundStep[], channel: number) =>
  steps.filter(
    ({ call, on }) =>
      on &&
      call.name === "phase" &&
      call.args[0] === 180 &&
      isOptions(call.args[1]) &&
      call.args[1].channel === channel
  ).length %
    2 ===
  1;

/** What an edit asked of the editor says it did, its lengths in seconds as the ruler writes them: what its step of the script is called. */
export const wordsOfEdit = (edit: AskedEdit) =>
  wordsOf(edit, (length) => formatTime(length, 0.01));

/** Whose edits are marked over the sound once made: an agent's, anyone's, or no one's. */
export const GUIDED = ["agent", "every", "off"] as const;

export type Guided = (typeof GUIDED)[number];

/** What an edit says it did, its lengths in `seconds`. */
function wordsOf(edit: AskedEdit, seconds: (length: number) => string) {
  if (edit.type === "whole" || edit.type === "calls") {
    return edit.label;
  }
  return edit.type === "process"
    ? PROCESSES[edit.process](seconds(edit.range[1] - edit.range[0]))
    : describeEdit(edit, seconds);
}

/** What `edit` sets, over `audio`: a process, a change of the whole sound or one of the list's edits, the stretch it was made over. */
function guidesOver(edit: AskedEdit, audio: Audio | null) {
  if (
    edit.type === "process" ||
    edit.type === "whole" ||
    edit.type === "calls"
  ) {
    const label = wordsOf(edit, (length) => formatTime(length, 0.01));
    const over = edit.track === null ? {} : { track: edit.track };
    return [{ ...over, label, range: edit.range, type: "range" as const }];
  }
  const { channels, duration } = audio ?? { channels: [], duration: 0 };
  const track = audio?.tracks?.find(({ name }) => name === edit.track);
  const peak = peakIn(track?.channels ?? channels, edit.range, duration);
  return guidesOf(edit, { duration, peak });
}

/** The marks over the sound: those of the last edit made, until another, an undo or a press, or those an agent asked. */
export function createGuides(edits: {
  subscribe: (listener: () => void) => () => void;
}) {
  let guided: Guided = "agent";
  let guides: readonly WaveformGuide[] = [];
  /** Whether the marks stay as the script changes: those of a step whose settings are open, made again by what shows them. */
  let pinned = false;
  const listeners = new Set<() => void>();
  const set = (next: readonly WaveformGuide[]) => {
    if (next.length || guides.length) {
      guides = next;
      for (const listener of listeners) {
        listener();
      }
    }
  };
  // Made again or taken back, the sound is not the one they were over.
  edits.subscribe(() => {
    if (!pinned) {
      set([]);
    }
  });
  return {
    by: (next: Guided) => {
      guided = next;
      set([]);
    },
    clear: () => set([]),
    get: () => guides,
    /** Keeps the marks as the script changes, or lets a change take them off again. */
    pin: (on: boolean) => {
      pinned = on;
    },
    /** Marks `edit`, made by `source` in the sound as `audio` was. */
    mark: (edit: AskedEdit, source: string, audio: Audio | null) => {
      if (guided === "off" || (guided === "agent" && source !== "agent")) {
        return;
      }
      set(guidesOver(edit, audio));
    },
    /** Marks `edit` over `audio` whoever made it: a step of the script pointed at. */
    show: (edit: AskedEdit, audio: Audio | null) =>
      set(guidesOver(edit, audio)),
    set,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type Guides = ReturnType<typeof createGuides>;

/** A loop as a transport holds it: where it runs, in beats from the start, and whether it does. */
export interface TransportLoop {
  end: number;
  on: boolean;
  start: number;
}

/** The tempo the loop's beats are counted at: the sample's own tempo is not known, so a steady 120. */
export const TEMPO = 120;

/** Beats as seconds, at the tempo. */
export const secondsOf = (beats: number) => (beats * 60) / TEMPO;

/** Seconds as beats, at the tempo. */
export const beatsOf = (seconds: number) => (seconds * TEMPO) / 60;

/** The loop to start from: beats 4 to 8, off. */
export const FIRST_LOOP: TransportLoop = { end: 8, on: false, start: 4 };

/** The loop the transport bar and the waveform's region both show, held once: a change to either is the other's. */
export interface LoopStore {
  get: () => TransportLoop;
  set: (next: TransportLoop) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createLoopStore(first: TransportLoop = FIRST_LOOP): LoopStore {
  let loop = first;
  const listeners = new Set<() => void>();
  return {
    get: () => loop,
    set: (next) => {
      loop = next;
      for (const listener of listeners) {
        listener();
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** What the rows draw: the sound's shape, its frequencies over time, or the notes found in it. */
export const VIEW: ChoiceParameter = {
  default: "wave",
  id: "view",
  kind: "choice",
  label: "View",
  options: [
    { label: "Wave", value: "wave" },
    { label: "Spectrogram", value: "spectrogram" },
    { label: "Notes", value: "notes" },
  ],
};

/** What the caret plays while it is held or dragged: audio.js's ways to hear a moment, or nothing. */
export const SOUND_HELD: ChoiceParameter = {
  default: "hybrid",
  id: "scrub",
  kind: "choice",
  label: "Sound held",
  options: [
    ...Object.entries(SCRUB_METHODS).map(([value, label]) => ({
      label,
      value,
    })),
    { label: "Off", value: "off" },
  ],
};

/** Whether an edit is heard while it is made, as it will sound. */
export const EDIT_HEARD: ChoiceParameter = {
  default: "on",
  id: "audition",
  kind: "choice",
  label: "Edit heard",
  options: [
    { label: "As it goes", value: "on" },
    { label: "Once made", value: "off" },
  ],
};

/** Whose edits are marked over the sound once made. */
export const GUIDES: ChoiceParameter = {
  default: "agent",
  id: "guides",
  kind: "choice",
  label: "Guides",
  options: [
    { label: "An agent's", value: "agent" },
    { label: "Every edit's", value: "every" },
    { label: "Off", value: "off" },
  ],
};

/** Places of the sound with a name, in a strip over it. */
export const MARKERS: ToggleParameter = {
  default: true,
  id: "markers",
  kind: "toggle",
  label: "Markers",
};

/** A wave's channels in a row each, rather than over each other in one. */
export const CHANNELS: ToggleParameter = {
  default: false,
  id: "channels",
  kind: "toggle",
  label: "Channels apart",
};

/** The gain over time, as a line with points to drag. */
export const GAIN_LINE: ToggleParameter = {
  default: false,
  id: "gainLine",
  kind: "toggle",
  label: "Gain line",
};

/**
 * How an audio editor is set, each a parameter a menu and an agent change:
 * what the rows draw, what a held caret plays,
 * whether an edit is heard as it is made, whose edits are marked, the
 * markers' strip, a wave's channels apart and the gain line.
 */
export function createAudioEditorSettings() {
  return {
    audition: createParameter(EDIT_HEARD),
    channels: createParameter(CHANNELS),
    gainLine: createParameter(GAIN_LINE),
    guides: createParameter(GUIDES),
    markers: createParameter(MARKERS),
    scrub: createParameter(SOUND_HELD),
    view: createParameter(VIEW),
  };
}

export type AudioEditorSettings = ReturnType<typeof createAudioEditorSettings>;

/** The way to hear a moment set, or `null` for none. */
export const scrubMethodOf = (value: unknown) =>
  value === "off" ? null : (value as ScrubMethod);

/** The sound with no gain line to edit: the one it has is in its samples. */
export const withoutLine = (audio: Audio): Audio => ({
  ...audio,
  gainLine: undefined,
  tracks: audio.tracks?.map((track) => ({ ...track, gainLine: undefined })),
});

/** The sound with the cues put and taken off by hand. */
export const withCues = (
  audio: Audio,
  hand: readonly WaveformMarker[]
): Audio => ({
  ...audio,
  cues: cuesBy(audio.cues, hand, null),
  tracks: audio.tracks?.map((track) => ({
    ...track,
    cues: cuesBy(track.cues ?? [], hand, track.name),
  })),
});

/** The kinds of edit the list of edits offers, in its order: audio.js's. */
export const EDIT_KINDS = [
  "Silence",
  "Level",
  "Filter",
  "Dynamics",
  "Repair",
  "Time & pitch",
  "Effect",
  "Color",
  "Reverb",
  "Space",
] as const;

export type EditKind = (typeof EDIT_KINDS)[number];

/** A value an edit is made with, as audio.js's settings have it: a number in a range, with its unit, or one of a few. */
export interface EditSetting {
  /** Its values, where it is one of them. */
  choices?: readonly (number | string)[];
  default: number | string;
  /** Whether its range goes by ratio, as a frequency's. */
  log?: boolean;
  max?: number;
  min?: number;
  name: string;
  /** Whether audio.js has no default for it: a press writes this one. */
  required?: boolean;
  /** What it moves by. */
  step?: number;
  unit?: string;
}

/** An edit the list offers: one of audio.js's methods, under its kind. */
export interface ListedEdit {
  /** What it does, in a line. */
  about: string;
  kind: EditKind;
  /** Its name in the list. */
  label: string;
  /** What it learns from, to select first: denoise learns the noise where it plays alone. */
  learns?: string;
  /** audio.js's method, as the script calls it. */
  name: string;
  /** Its values in the order audio.js takes them, those a press writes first. */
  settings: readonly EditSetting[];
}

const setting = (
  name: string,
  min: number,
  max: number,
  value: number,
  unit = "",
  more: Partial<EditSetting> = {}
): EditSetting => ({ default: value, max, min, name, unit, ...more });
const hz = (name: string, value: number, min = 20, max = 20_000) =>
  setting(name, min, max, value, "Hz", { log: true });
const db = (name: string, min: number, max: number, value: number) =>
  setting(name, min, max, value, "dB", { step: 0.1 });
const sec = (name: string, max: number, value: number) =>
  setting(name, 0, max, value, "s", { step: 0.01 });
const times = (name: string, min: number, max: number, value: number) =>
  setting(name, min, max, value, "×", { step: 0.05 });
const choice = (
  name: string,
  choices: readonly (number | string)[],
  value: number | string = choices[0] ?? ""
): EditSetting => ({ choices, default: value, name });
const quality = (value = Math.SQRT1_2) =>
  setting("Q", 0.1, 30, value, "", { log: true });
const cutoff = (value: number) => ({ ...hz("freq", value), required: true });
const ORDER = choice("order", [2, 4, 6, 8]);

/**
 * audio.js's edits a press makes of the sound as it is: not those of a
 * range alone, another sound, the clipboard or a model to download, nor a
 * generator. Each as its kind, what it does, the values it takes first, and
 * its name in the list where its method's does not say it.
 */
const LISTED: readonly (readonly [
  name: string,
  kind: EditKind,
  about: string,
  settings?: readonly EditSetting[],
  label?: string,
])[] = [
  [
    "trim",
    "Silence",
    "Cut silence from both ends",
    [db("threshold", -80, 0, -40)],
    "Trim silence",
  ],
  [
    "shrink",
    "Silence",
    "Shorten pauses",
    [sec("gap", 2, 0.3), db("threshold", -80, 0, -40)],
    "Shrink pauses",
  ],
  [
    "pad",
    "Silence",
    "Add silence before and after",
    [sec("before", 5, 0.5), sec("after", 5, 0.5)],
    "Pad with silence",
  ],
  ["gain", "Level", "Change volume", [db("value", -36, 12, 0)]],
  [
    "normalize",
    "Level",
    "Set peak or loudness",
    [db("target", -36, 0, 0), choice("mode", ["peak", "lufs", "rms"])],
  ],
  [
    "fade",
    "Level",
    "Fade in and out",
    [
      sec("in", 5, 0.5),
      sec("out", 5, 0.5),
      choice("curve", ["linear", "exp", "log", "cos"]),
    ],
  ],
  [
    "pan",
    "Level",
    "Balance left and right",
    [setting("value", -1, 1, 0, "", { step: 0.01 })],
  ],
  ["remix", "Level", "Change channel count", [choice("channels", [1, 2], 2)]],
  [
    "dither",
    "Level",
    "Add dither for a lower bit depth",
    [setting("bits", 8, 24, 16, "bit", { step: 1 })],
  ],
  ["highpass", "Filter", "Cut lows", [cutoff(80), ORDER]],
  ["lowpass", "Filter", "Cut highs", [cutoff(8000), ORDER]],
  ["bandpass", "Filter", "Keep one band", [cutoff(1000), quality()]],
  ["notch", "Filter", "Remove one frequency", [cutoff(50), quality(30)]],
  [
    "allpass",
    "Filter",
    "Shift phase around a frequency",
    [hz("freq", 1000), quality()],
  ],
  [
    "phase",
    "Filter",
    "Turn the phase to lower the peaks, or flip polarity",
    [setting("angle", -180, 180, 0, "°", { step: 1 })],
  ],
  [
    "lowshelf",
    "Filter",
    "Boost or cut the lows",
    [hz("freq", 200), db("gain", -24, 24, 0), quality()],
  ],
  [
    "highshelf",
    "Filter",
    "Boost or cut the highs",
    [hz("freq", 8000), db("gain", -24, 24, 0), quality()],
  ],
  [
    "eq",
    "Filter",
    "Boost or cut a band",
    [hz("freq", 1000), db("gain", -24, 24, 0), quality(1)],
    "EQ",
  ],
  ["crossover", "Filter", "Split into frequency bands", [hz("freq", 1000)]],
  ["geq", "Filter", "Ten-band graphic EQ", [], "GEQ"],
  ["tilt", "Filter", "Tilt the tone darker or brighter"],
  ["baxandall", "Filter", "Bass and treble tone controls"],
  ["dyneq", "Filter", "EQ band that reacts to level", [], "DynEQ"],
  [
    "spectralTilt",
    "Filter",
    "Slope the spectrum by dB per octave",
    [],
    "Spectral tilt",
  ],
  ["moog", "Filter", "Moog ladder low-pass"],
  ["korg35", "Filter", "Korg MS-20 filter", [], "Korg35"],
  ["diode", "Filter", "Diode ladder filter (TB-303)"],
  ["oberheim", "Filter", "Oberheim SEM multimode filter"],
  ["variable", "Filter", "Smooth variable filter"],
  ["resonator", "Filter", "Ring at one frequency"],
  ["comb", "Filter", "Peaks and dips along one pitch's harmonics"],
  ["dcblocker", "Filter", "Remove DC offset", [], "DC blocker"],
  ["emphasis", "Filter", "Boost the highs, for de-emphasis to undo"],
  ["deemphasis", "Filter", "Undo pre-emphasis after decoding"],
  ["derivative", "Filter", "First difference"],
  ["integral", "Filter", "Running sum"],
  ["compressor", "Dynamics", "Even out loud and quiet parts"],
  ["limiter", "Dynamics", "Hold peaks under a ceiling"],
  ["gate", "Dynamics", "Silence the quiet parts"],
  ["expander", "Dynamics", "Push quiet parts further down"],
  ["deesser", "Dynamics", "Tame harsh s sounds"],
  ["leveler", "Dynamics", "Ride speech to an even level"],
  [
    "transientShaper",
    "Dynamics",
    "Shape attacks and sustain",
    [],
    "Transient shaper",
  ],
  ["softclip", "Dynamics", "Round off peaks"],
  ["compand", "Dynamics", "Custom level curve"],
  ["unlimit", "Dynamics", "Restore over-limited peaks"],
  ["multiband", "Dynamics", "Compress lows, mids, highs apart"],
  ["fet", "Dynamics", "Fast FET compressor (1176 style)", [], "FET"],
  ["opto", "Dynamics", "Smooth optical compressor (LA-2A style)"],
  ["varimu", "Dynamics", "Tube vari-mu compressor"],
  ["vca", "Dynamics", "Clean bus compressor", [], "VCA"],
  ["enhance", "Dynamics", "Repair and level a voice by what it measures"],
  ["deslop", "Dynamics", "Remaster a generated track by what it measures"],
  [
    "denoise",
    "Repair",
    "Remove a noise learned where it plays alone",
    [db("reduction", 0, 40, 12), db("threshold", -10, 10, 0)],
  ],
  ["omlsa", "Repair", "Reduce background noise that changes", [], "OMLSA"],
  ["wiener", "Repair", "Reduce noise, gentle"],
  ["specsub", "Repair", "Reduce noise by spectral subtraction"],
  ["dehum", "Repair", "Remove mains hum"],
  [
    "roomtone",
    "Repair",
    "Fill digital silence with the room tone",
    [db("threshold", -120, -60, -90)],
  ],
  [
    "azimuth",
    "Repair",
    "Line up a stereo pair in time and polarity",
    [setting("delay", -2, 2, 0, "ms", { step: 0.001 })],
  ],
  ["dewow", "Repair", "Correct wow and flutter"],
  [
    "deconstruct",
    "Repair",
    "Rebalance tones, noise and attacks",
    [
      db("tonal", -60, 12, 0),
      db("noise", -60, 12, 0),
      db("transient", -60, 12, 0),
    ],
  ],
  [
    "declick",
    "Repair",
    "Remove clicks",
    [
      setting("threshold", 2, 30, 8, "×", { step: 0.5 }),
      setting("longest", 0.5, 20, 6, "ms", { step: 0.5 }),
    ],
  ],
  ["decrackle", "Repair", "Remove vinyl crackle"],
  ["declip", "Repair", "Rebuild clipped peaks"],
  [
    "recover",
    "Repair",
    "Rebuild lost highs from a voice's harmonics",
    [hz("cutoff", 4000, 1000, 20_000)],
  ],
  ["deplosive", "Repair", "Soften p and b pops"],
  ["dewind", "Repair", "Reduce wind rumble"],
  ["debreath", "Repair", "Lower breaths between words"],
  ["desqueak", "Repair", "Lower string squeaks, harsh picks, amp hiss"],
  ["defeedback", "Repair", "Suppress feedback howl"],
  [
    "repeat",
    "Time & pitch",
    "Play it several times",
    [setting("times", 1, 16, 2, "×", { step: 1 })],
  ],
  ["reverse", "Time & pitch", "Play backwards"],
  [
    "speed",
    "Time & pitch",
    "Faster or slower, pitch follows",
    [setting("rate", 0.25, 4, 1, "×", { log: true, step: 0.01 })],
  ],
  [
    "stretch",
    "Time & pitch",
    "Longer or shorter, same pitch",
    [setting("factor", 0.25, 4, 1, "×", { log: true, step: 0.01 })],
  ],
  [
    "pitch",
    "Time & pitch",
    "Higher or lower, same length",
    [setting("semitones", -24, 24, 0, "st", { step: 1 })],
  ],
  [
    "intonation",
    "Time & pitch",
    "A voice's rises and falls, wider or flatter",
    [times("factor", 0, 3, 1)],
  ],
  [
    "modulation",
    "Time & pitch",
    "A voice's vibrato in each note, deeper or flatter",
    [times("factor", -1, 3, 1)],
  ],
  [
    "drift",
    "Time & pitch",
    "A voice's slow wander in each note, more or less",
    [times("factor", 0, 3, 1)],
  ],
  [
    "center",
    "Time & pitch",
    "Each note centred on its note, vibrato kept",
    [times("factor", 0, 2, 1)],
  ],
  [
    "formant",
    "Time & pitch",
    "Move a voice's formants, pitch kept",
    [setting("semitones", -12, 12, 0, "st", { step: 0.5 })],
  ],
  ["tune", "Time & pitch", "Snap pitch to a scale"],
  [
    "resample",
    "Time & pitch",
    "Change the sample rate",
    [
      {
        ...choice(
          "rate",
          [8000, 16_000, 22_050, 32_000, 44_100, 48_000, 96_000],
          48_000
        ),
        required: true,
        unit: "Hz",
      },
    ],
  ],
  ["delay", "Effect", "Echo"],
  ["pingpong", "Effect", "Echo bouncing left and right"],
  ["multitap", "Effect", "Several echoes"],
  ["chorus", "Effect", "Thicken with detuned copies"],
  ["flanger", "Effect", "Jet sweep"],
  ["phaser", "Effect", "Swirling phase sweep"],
  ["tremolo", "Effect", "Pulse the volume"],
  ["vibrato", "Effect", "Wobble the pitch"],
  ["autowah", "Effect", "Wah that follows the level"],
  ["wah", "Effect", "Swept wah"],
  ["ringmod", "Effect", "Metallic ring modulation"],
  ["freqshift", "Effect", "Shift every frequency by Hz"],
  ["graindelay", "Effect", "Granular echo"],
  ["stutter", "Effect", "Repeat slices"],
  ["tapestop", "Effect", "Tape slowing to a stop"],
  ["bitcrusher", "Effect", "Fewer bits, lower rate"],
  ["lofi", "Effect", "Worn tape and vinyl", [], "Lo-fi"],
  ["slew", "Effect", "Limit how fast the wave can move"],
  ["noiseshaper", "Effect", "Requantize with shaped noise"],
  [
    "codec",
    "Effect",
    "Hear it through a lossy codec",
    [
      choice("format", ["mp3", "aac", "opus", "vorbis"]),
      choice("bitrate", [32, 48, 64, 96, 128, 160, 192, 256, 320], 128),
    ],
  ],
  ["distortion", "Color", "Saturate by bending the wave non-linearly"],
  ["tube", "Color", "Warm tube saturation"],
  ["tape", "Color", "Tape saturation"],
  ["transistor", "Color", "Console saturation"],
  ["waveshaper", "Color", "Bend the wave through tanh or your own curve"],
  ["multisat", "Color", "Saturate bands apart"],
  ["exciter", "Color", "Add presence and air"],
  ["subbass", "Color", "Add perceived bass"],
  ["sbr", "Color", "Rebuild missing highs", [], "SBR"],
  ["amp", "Color", "Guitar tube amp"],
  ["cabinet", "Color", "Speaker cabinet"],
  ["freeverb", "Reverb", "Room reverb"],
  ["plate", "Reverb", "Plate reverb"],
  ["fdn", "Reverb", "Dense hall reverb", [], "FDN"],
  ["spring", "Reverb", "Spring reverb"],
  ["shimmer", "Reverb", "Reverb with rising octaves"],
  ["schroeder", "Reverb", "Classic Schroeder reverb"],
  [
    "vocals",
    "Space",
    "Keep or remove the centre voice",
    [choice("mode", ["isolate", "remove"])],
  ],
  ["isolate", "Space", "Keep the centre of the mix, drop the sides"],
  ["widener", "Space", "Widen the stereo image"],
  ["haas", "Space", "Stereo from a short delay"],
  ["panner", "Space", "Constant-power panner"],
  ["autopan", "Space", "Pan back and forth"],
  ["midside", "Space", "Mid/side width"],
  ["microshift", "Space", "Widen with detuned copies"],
  ["binaural", "Space", "Place around the head"],
  ["surround", "Space", "Upmix stereo to 5.1"],
  [
    "crossfeed",
    "Space",
    "Headphone crossfeed",
    [
      hz("freq", 700, 300, 1200),
      setting("level", 0, 1, 0.3, "", { step: 0.01 }),
    ],
  ],
];

/** A method's name as the list writes it: capitalized, its words apart. */
const nameOf = (name: string) =>
  `${name.charAt(0).toUpperCase()}${name.slice(1)}`;

/** Every edit the list offers, by kind, in audio.js's order. */
export const LISTED_EDITS: readonly ListedEdit[] = LISTED.map(
  ([name, kind, about, settings = [], label]) => ({
    about,
    kind,
    label: label ?? nameOf(name),
    name,
    settings,
    ...(name === "denoise" ? { learns: "where the noise plays alone" } : {}),
  })
);

/** A listed edit by its method's name. */
export const listedEdit = (name: string) =>
  LISTED_EDITS.find((edit) => edit.name === name);

/** The moment a `write()` step writes a file in at, `write(audio('take.wav'), { at })`: the place of a take; `null` for any other step. */
export function takeAt({ call }: Pick<SoundStep, "call">) {
  const [sound, options] = call.args;
  return call.name === "write" &&
    isChain(sound) &&
    typeof sound.source === "string" &&
    isOptions(options) &&
    !isChain(options) &&
    typeof options.at === "number"
    ? options.at
    : null;
}

/** The values a step sets its settings with: the numbers and texts its call takes first, before its options. */
const valuesOf = ({ call }: Pick<SoundStep, "call">) => {
  const values: (number | string)[] = [];
  for (const arg of call.args) {
    if (typeof arg !== "number" && typeof arg !== "string") {
      break;
    }
    values.push(arg);
  }
  return values;
};

/** A take's number, in its file's name: `take-2.wav`, `2`. */
const TAKE_NUMBER = /take-(\d+)/;

/** A step as its pill says it: the list's edit it makes, with its settings and the values it sets them with; what it is called and what it is set to. */
export interface StepFace {
  /** The edit of the list it makes; none for another call of audio.js. */
  edit: ListedEdit | null;
  /** What it is called: the list's name for it, else its call's. */
  label: string;
  /** What it is set to, as the list writes it: `80Hz`, `−40dB`. */
  said: string;
  /** Whether it is a take, a file written in its place. */
  take: boolean;
  /** The values it sets its settings with, in order. */
  values: readonly (number | string)[];
}

/** A step as its pill says it: a listed edit by its name and its values, a take by its number, a gain written as a line by its points, any other call by its name. */
export function stepFace(step: Pick<SoundStep, "call">): StepFace {
  const values = valuesOf(step);
  if (takeAt(step) !== null) {
    const [sound] = step.call.args;
    const file =
      isChain(sound) && typeof sound.source === "string" ? sound.source : "";
    return {
      edit: null,
      label: "Take",
      said: TAKE_NUMBER.exec(file)?.[1] ?? file,
      take: true,
      values,
    };
  }
  const line = linePointsOf(step);
  if (line) {
    const points = `${line.length} point${line.length === 1 ? "" : "s"}`;
    return {
      edit: null,
      label: "Gain line",
      said: points,
      take: false,
      values,
    };
  }
  const edit = listedEdit(step.call.name) ?? null;
  return {
    edit,
    label: edit?.label ?? nameOf(step.call.name),
    said: edit && values.length ? valuesText(edit, values) : "",
    take: false,
    values,
  };
}

/** A step's call written again with `values` for its settings, in order, its other arguments as `text` writes them: a change of the text, in place, in its comment where it is turned off. */
export function settingsChange(
  step: Pick<SoundStep, "call" | "place" | "places">,
  text: string,
  values: readonly (number | string)[]
) {
  const kept = step.places
    .slice(valuesOf(step).length)
    .map(({ from, to }) => text.slice(from, to));
  const args = [...values.map(literal), ...kept].join(", ");
  return {
    from: step.place.from + 1,
    insert: `${step.call.name}(${args})`,
    to: step.place.to,
  };
}

/** The steps of a chain as its pills show them, its marks left to the markers' strip: each by its place among the chain's steps, with what its pill says, and the name of the group it is in. */
export function pillsOf<Step extends SoundStep>({
  groups,
  steps,
}: Pick<SoundChain, "groups"> & { steps: readonly Step[] }) {
  return steps.flatMap((step, index) =>
    step.call.name === "mark"
      ? []
      : [
          {
            face: stepFace(step),
            group:
              step.group === undefined
                ? null
                : (groups[step.group]?.name ?? null),
            index,
            step,
          },
        ]
  );
}

/**
 * The move a step dragged along the row makes where it is let go: from its
 * place to where it lands, among the pills as they are `now`. It was lifted
 * from `from` among those there `was`, and lands at `landed` of them, once it
 * left its place. Where the script changed meanwhile, both are found again: it
 * goes before the step it was dropped before, or the one after where that one
 * is gone. `null` for a step that is gone, or that is there already.
 */
export function dropOf(
  { from, landed }: { from: number; landed: number },
  was: readonly { step: { id: number } }[],
  now: readonly { step: { id: number } }[]
) {
  const places = now.map(({ step }) => step.id);
  const place = places.indexOf(was[from]?.step.id ?? Number.NaN);
  if (place === -1) {
    return null;
  }
  const others = places.toSpliced(place, 1);
  const before = was
    .toSpliced(from, 1)
    .slice(landed)
    .find(({ step }) => others.includes(step.id));
  const to = before ? others.indexOf(before.step.id) : others.length;
  return to === place ? null : { place, to };
}

/**
 * The calls a script's code offers after a dot: the list's edits first, kind
 * by kind, each with what it does, its settings, and the values a press of it
 * writes, then audio.js's other calls (`soundCalls()`), their parameters'
 * names where audio.js says them.
 */
export function scriptCalls(calls: readonly SoundCallInfo[]): {
  args?: string;
  info?: string;
  name: string;
  params: string;
  section?: string;
}[] {
  const listed = new Set(LISTED_EDITS.map(({ name }) => name));
  return [
    ...EDIT_KINDS.flatMap((kind) =>
      LISTED_EDITS.filter((edit) => edit.kind === kind).map((edit) => ({
        args: pressedValues(edit).map(literal).join(", "),
        info: edit.about,
        name: edit.name,
        params: edit.settings.map((each) => each.name).join(", "),
        section: kind,
      }))
    ),
    ...calls
      .filter(({ name }) => !listed.has(name))
      .map(({ name, params }) => ({ name, params: params.join(", ") })),
  ];
}

/** The values a press makes an edit with: what audio.js cannot do without, else its first setting; none for one that learns, or that takes none. */
export function pressedValues(edit: ListedEdit): readonly (number | string)[] {
  if (edit.learns) {
    return [];
  }
  const needed = edit.settings.filter(({ required }) => required);
  if (needed.length) {
    return needed.map((each) => each.default);
  }
  const [first] = edit.settings;
  return first ? [first.default] : [];
}

/** A value as the list writes it, its unit right after it: −40dB, 8kHz, 0.5s, 1.25×. */
export function formatValue(
  value: number | string,
  { step, unit = "" }: Pick<EditSetting, "step" | "unit"> = {}
) {
  if (typeof value !== "number") {
    return value;
  }
  if (!Number.isFinite(value)) {
    return `${value < 0 ? "−" : ""}∞${unit}`;
  }
  let digits = 2;
  if ((step !== undefined && step >= 1) || Math.abs(value) >= 100) {
    digits = 0;
  } else if (Math.abs(value) >= 10) {
    digits = 1;
  }
  const text =
    unit === "Hz" && Math.abs(value) >= 1000
      ? `${Number((value / 1000).toFixed(2))}kHz`
      : `${Number(value.toFixed(digits))}${unit}`;
  return value < 0 ? `−${text.slice(1)}` : text;
}

/** Whether a drag sets a value of a row: a number, of a setting with a range rather than choices. */
export const dragsValue = (
  param: EditSetting | undefined,
  value: number | string | undefined
) =>
  Boolean(
    param &&
      !param.choices &&
      param.min !== undefined &&
      param.max !== undefined &&
      typeof value === "number" &&
      !Number.isNaN(value)
  );

const clampPlace = (place: number) => Math.min(1, Math.max(0, place));

/** A value's place along its setting's range, 0 to 1, as a drag moves it: by ratio for a frequency's or a Q's. An infinite value stands at its end. */
export function placeOf(param: EditSetting, value: number) {
  const { log, max = 1, min = 0 } = param;
  if (value === Number.POSITIVE_INFINITY) {
    return 1;
  }
  if (value === Number.NEGATIVE_INFINITY) {
    return 0;
  }
  return clampPlace(
    log && min > 0
      ? Math.log(value / min) / Math.log(max / min)
      : (value - min) / (max - min)
  );
}

/** What a setting moves by around a value: its step, one by ratio to three figures, one with no step to a thousandth of its range. */
function stepAround(param: EditSetting, value: number) {
  const { log, max = 1, min = 0, step } = param;
  return (
    step ??
    (log
      ? Math.max(
          0.01,
          10 ** (Math.floor(Math.log10(Math.max(value, 1e-9))) - 2)
        )
      : (max - min) / 1000)
  );
}

/** The value `count` steps of `by` from 0, without the digits a float adds. */
const stepped = (count: number, by: number) =>
  Number(
    (count * by).toFixed(Math.max(0, Math.min(6, Math.ceil(-Math.log10(by)))))
  );

/** `value` on its setting's step. */
function roundedTo(param: EditSetting, value: number) {
  const by = stepAround(param, value);
  return stepped(Math.round(value / by), by);
}

/** The value at a place along a setting's range, 0 to 1, rounded to its step: one by ratio to three figures, one with no step to a thousandth of its range. */
export function valueAt(param: EditSetting, place: number) {
  const { log, max = 1, min = 0 } = param;
  const at = clampPlace(place);
  const raw = log && min > 0 ? min * (max / min) ** at : min + at * (max - min);
  return roundedTo(param, raw);
}

/** The next value a setting can take after `value`, up (`1`) or down (`-1`), as an arrow key moves it: the end of its range past the last. */
export function valueBeside(param: EditSetting, value: number, way: 1 | -1) {
  const { max = 1, min = 0 } = param;
  const from = Math.min(max, Math.max(min, value));
  // Down from a power of ten, one by ratio moves by the finer step under it.
  const by = stepAround(param, way < 0 ? from * (1 - 1e-9) : from);
  let count = Math.round(from / by);
  while ((stepped(count, by) - from) * way <= 0) {
    count += way;
  }
  return Math.min(max, Math.max(min, stepped(count, by)));
}

/** The signs `formatValue` writes that a number is not read with: a times or a degree after it. */
const SIGNS = /[×°]\s*$/;

/** The value a person types for a setting, as `formatValue` writes it or nearly (`−4.5dB`, `-4,5`, `1.2k`, `1.2 kHz`), in its range and on its step: `undefined` for text that names none. */
export function parseValue(param: EditSetting, text: string) {
  const { max = 1, min = 0, name, unit } = param;
  const read = parseOf(
    { default: min, id: name, label: name, max, min, unit },
    text.replace("−", "-").replace(SIGNS, "")
  );
  return typeof read === "number"
    ? Math.min(max, Math.max(min, roundedTo(param, read)))
    : undefined;
}

/** An edit's values as its row says them, each with its unit, parted by commas. */
export const valuesText = (
  edit: ListedEdit,
  values: readonly (number | string)[]
) =>
  values
    .map((value, index) => formatValue(value, edit.settings[index]))
    .join(", ");

/** A value as a script writes it. */
const literal = (value: number | string) =>
  typeof value === "string" ? `'${value}'` : String(value);

/** A stretch as audio.js takes it. */
const spanOf = ([from, to]: readonly [number, number]) =>
  `{ at: ${time(from)}, d: ${time(to - from)} }`;

/**
 * The call an edit of the list makes, with `values`: over `over`, the
 * stretch selected, where there is one; one that learns learns there, and
 * acts on all of the sound.
 */
export function listedCall(
  edit: ListedEdit,
  values: readonly (number | string)[],
  over: readonly [number, number] | null = null
) {
  const written = values.map(literal);
  if (edit.learns && over) {
    written.push(`{ noise: ${spanOf(over)} }`);
  } else if (over) {
    written.push(spanOf(over));
  }
  return `${edit.name}(${written.join(", ")})`;
}

/** What is known of the sound a list's edit is made on: how long it is, its channels, what is selected and where the caret is. */
export interface EditedSound {
  caret: number;
  channels: number;
  duration: number;
  /** The stretch selected; `null` for none, or for all of the sound. */
  selection: readonly [number, number] | null;
}

/** The list's edit `edit` with `values`, made on the sound as it is: over what is selected, or all of it. */
export function listedEditOf(
  edit: ListedEdit,
  values: readonly (number | string)[],
  { duration, selection }: EditedSound
): CallEdit {
  const over = edit.learns ? null : selection;
  const shown = valuesText(edit, values);
  return {
    calls: [listedCall(edit, values, edit.learns ? selection : over)],
    label: shown ? `${edit.label} ${shown}` : edit.label,
    range: over ?? [0, duration],
    track: null,
    type: "calls",
  };
}

/** Silence put in at the caret: a second of it, as audio.js's list puts it. */
export const silenceAt = (
  seconds: number,
  { caret, duration }: EditedSound
): CallEdit => ({
  calls: [`insert(${seconds}, { at: ${time(caret)} })`],
  label: `${formatValue(seconds, { unit: "s" })} of silence inserted`,
  range: [caret, Math.min(duration, caret + seconds)],
  track: null,
  type: "calls",
});

/** A call as an agent or a page writes it, `trim(-40)` or `reverse`, read: the edit it is and its values; `null` for one the list does not offer, or values that are no numbers or words. */
export function readListedCall(call: string) {
  const match = CALL.exec(call.trim());
  const edit = match?.[1] ? listedEdit(match[1]) : undefined;
  if (!(match && edit)) {
    return null;
  }
  const written = match[2]?.trim() ? match[2].split(",") : [];
  const values: (number | string)[] = [];
  for (const each of written) {
    const text = each.trim();
    const quoted = QUOTED.exec(text);
    if (quoted?.[1] !== undefined) {
      values.push(quoted[1]);
    } else if (text && Number.isFinite(Number(text))) {
      values.push(Number(text));
    } else {
      return null;
    }
  }
  return { edit, values: values.length ? values : pressedValues(edit) };
}

const CALL = /^([A-Za-z][\w]*)(?:\(([^(){}[\]]*)\))?$/;
const QUOTED = /^['"]([\w.-]*)['"]$/;

/** The one automatic edit: audio.js's enhance, which measures the sound and builds its chain, a song's at −14 LUFS. */
export const AUTO_EDIT = {
  about:
    "Repairs what it finds, −14 LUFS. One edit: its chain is what it measures",
  call: "enhance('music')",
  label: "Repair and level this sound",
  values: "music",
} as const;

/** A recipe: a goal's whole chain of audio.js's edits, put on the sound at once, one step of undo. */
export interface EditRecipe {
  about: string;
  /** Its calls, in order. */
  calls: readonly string[];
  /** The channels a sound must have for it, where it needs them: a stereo trick's two. */
  channels?: number;
  /** Its calls for a sound of one channel, where they differ: a record's, which has no sides. */
  mono?: readonly string[];
  name: string;
}

const STAGED = "normalize(-18, 'lufs', { ceiling: false })";
const GLUED = "vca({ threshold: -24, ratio: 2, attack: 30, release: 300 })";
const STREAMED = "normalize(-14, 'lufs', { ceiling: -1 })";
const MID_SIDE = "midside({ mode: 'encode' })";
const BACK_TO_SIDES = "midside({ mode: 'decode' })";

/**
 * audio.js's recipes, those the editor makes as they are written: the first
 * the list offers, then the rest, each a goal's whole chain. Their numbers
 * and where they come from are audio.js's.
 */
export const EDIT_RECIPES: readonly EditRecipe[] = [
  {
    about:
      "Clipped peaks rebuilt, clicks and hum taken out where they are found, the peak at −1 dB",
    calls: ["declip()", "declick()", "dehum()", "normalize(-1)"],
    name: "Repair a damaged recording",
  },
  {
    about: "ACX: RMS −23 to −18 dB, peaks under −3 dB, room tone",
    calls: [
      "declick()",
      "deplosive()",
      "highpass(80)",
      "dehum()",
      "omlsa({ gMin: -12 })",
      "normalize(-20, 'rms', { ceiling: -3.5 })",
      "trim()",
      "pad(1.5, 2)",
      "roomtone()",
      "resample(44100)",
    ],
    name: "Audiobook chapter",
  },
  {
    about: "Clicks, crackle, rumble and wow off a transfer, the bass kept",
    calls: [
      "declip()",
      "declick()",
      "decrackle()",
      MID_SIDE,
      "highpass(100, 4, { channel: 1 })",
      BACK_TO_SIDES,
      "highpass(20, 4)",
      "dewow()",
    ],
    mono: [
      "declip()",
      "declick()",
      "decrackle()",
      "highpass(20, 4)",
      "dewow()",
    ],
    name: "Restore a vinyl record",
  },
  {
    about: "Glued 2:1, at the players' level: −14 LUFS, peaks under −1 dBTP",
    calls: ["highpass(20, 4)", STAGED, GLUED, STREAMED],
    name: "Master a song for streaming",
  },
  {
    about:
      "The lows a decibel up, tape's saturation and soft top, glued 2:1, at the players' level",
    calls: [
      "highpass(20, 4)",
      STAGED,
      "lowshelf(100, 1)",
      "tape({ mix: 0.5 })",
      GLUED,
      STREAMED,
    ],
    name: "Master a song, warm",
  },
  {
    about: "Mouth clicks, plosive thumps, breaths pulled down",
    calls: ["declick()", "deplosive()", "debreath({ range: -12 })"],
    name: "Breaths, clicks, pops",
  },
  {
    about:
      "Corrective EQ, glue, tone, the limiter, 44.1 kHz, then 16-bit dither, last of all",
    calls: [
      "highpass(20, 4)",
      STAGED,
      "eq(250, -1, 1)",
      GLUED,
      "highshelf(10000, 1)",
      STREAMED,
      "resample(44100)",
      "dither(16)",
    ],
    name: "Mastering chain, dither last",
  },
  {
    about: "A bus compressor's gentle 2:1, about 1 dB, holding a mix together",
    calls: [STAGED, GLUED],
    name: "Mix-bus glue",
  },
  {
    about: "Sibilance around 7.5 kHz pulled down, after the compression",
    calls: [
      "normalize(-18, 'lufs')",
      "deesser({ mode: 'band', fc: 7500, Q: 1 })",
    ],
    name: "De-ess a voice",
  },
  {
    about:
      "Fast peaks caught, then an even level: series compression, as Universal Audio pairs them",
    calls: [
      "highpass(80)",
      STAGED,
      "fet({ threshold: -12, ratio: 4, attack: 0.2, release: 50 })",
      "opto({ threshold: -20, ratio: 3 })",
      "deesser()",
      "normalize(-18, 'lufs')",
    ],
    name: "Vocal, 1176 into LA-2A",
  },
  {
    about:
      "Lows 50 to 150 Hz up 2 dB, the top rolled off as tape does, after a light 1.4:1 compression",
    calls: [
      STAGED,
      "compressor({ threshold: -24, ratio: 1.4, attack: 10, release: 150 })",
      "eq(90, 2, 0.9)",
      "tape({ mix: 0.5 })",
      "normalize(-18, 'lufs')",
    ],
    name: "Warm a vocal",
  },
  {
    about:
      "Boost and cut the lows at once: weight at 30 Hz, less mud at 120 Hz",
    calls: ["lowshelf(60, 4)", "eq(120, -2, 1)"],
    name: "Pultec low end",
  },
  {
    about: "Below 120 Hz the same in both speakers, as vinyl and clubs need",
    calls: [MID_SIDE, "highpass(120, 4, { channel: 1 })", BACK_TO_SIDES],
    channels: 2,
    name: "Mono bass",
  },
  {
    about: "Less mud and fizz, low end in mono, some dynamics back",
    calls: [
      MID_SIDE,
      "highpass(120, { channel: 1 })",
      BACK_TO_SIDES,
      "eq(500, -2, 1)",
      "dyneq({ fc: 6500, threshold: -30, ratio: 3 })",
      "unlimit({ amount: 3 })",
      "normalize('spotify')",
    ],
    channels: 2,
    name: "AI track, settled",
  },
  {
    about: "A narrow, worn line: 300 Hz to 3.4 kHz, as ITU-T G.712 has it",
    calls: [
      "remix(1)",
      "highpass(300, 4)",
      "lowpass(3400, 4)",
      "distortion({ drive: 0.2 })",
      "normalize(-18, 'lufs')",
    ],
    name: "Telephone",
  },
  {
    about: "Trim the silence, then repeat",
    calls: ["trim()", "repeat(4)"],
    name: "Loop",
  },
];

/** A recipe's calls for a sound of `channels`: a record's for one channel where it has them. */
export const recipeCalls = (recipe: EditRecipe, channels: number) =>
  channels === 1 && recipe.mono ? recipe.mono : recipe.calls;

/** Whether a recipe is for a sound of `channels`. */
export const recipeFits = (recipe: EditRecipe, channels: number) =>
  !recipe.channels || recipe.channels === channels;

/** A recipe made on the sound as it is: its whole chain, one step. */
export const recipeEditOf = (
  recipe: EditRecipe,
  { channels, duration }: EditedSound
): CallEdit => ({
  calls: recipeCalls(recipe, channels),
  label: recipe.name,
  range: [0, duration],
  track: null,
  type: "calls",
});

/** The automatic edit made on the sound as it is. */
export const autoEditOf = ({ duration }: EditedSound): CallEdit => ({
  calls: [AUTO_EDIT.call],
  label: AUTO_EDIT.label,
  range: [0, duration],
  track: null,
  type: "calls",
});

/**
 * The list of edits as an agent reads and drives it: every edit a press
 * makes, by kind, as its row says it, and the recipes; `edit` makes one,
 * written as a call (`trim(-40)`, `reverse`), over what is selected; `recipe`
 * puts a recipe on by its name.
 */
export function createEditListModel({
  ask,
  sound,
}: {
  /** Makes the edit: what it refuses, if it says so, is what the agent hears. */
  // biome-ignore lint/suspicious/noConfusingVoidType: a host may say nothing
  ask: (edit: CallEdit, source: string) => ModelCallResult | void;
  /** The sound as it is now; `null` while there is none. */
  sound: () => EditedSound | null;
}): Model {
  const read = () => {
    const now = sound();
    return {
      kinds: EDIT_KINDS.map((kind) => ({
        edits: LISTED_EDITS.filter((edit) => edit.kind === kind).map((edit) => {
          const values = pressedValues(edit);
          return {
            about: edit.about,
            call: `${edit.name}${values.length ? `(${values.map(literal).join(", ")})` : ""}`,
            name: edit.label,
            value: edit.learns
              ? `select ${edit.learns} first`
              : valuesText(edit, values),
          };
        }),
        kind,
      })),
      recipes: EDIT_RECIPES.filter((recipe) =>
        recipeFits(recipe, now?.channels ?? 0)
      ).map(({ about, calls, name }) => ({ about, edits: calls.length, name })),
      selection: now?.selection ?? null,
    };
  };
  const call: Model["agent"]["call"] = (action, [what], { source }) => {
    const now = sound();
    if (!now) {
      return { error: "There is no sound yet.", ok: false };
    }
    if (action === "recipe") {
      const recipe = EDIT_RECIPES.find(({ name }) => name === what);
      if (!(recipe && recipeFits(recipe, now.channels))) {
        return {
          error: "No such recipe for this sound: read the list for theirs.",
          ok: false,
        };
      }
      return ask(recipeEditOf(recipe, now), source) ?? { ok: true };
    }
    const asked = action === "edit" ? readListedCall(String(what)) : null;
    if (!asked) {
      return {
        error:
          "An edit is one the list offers, written as a call: trim(-40), reverse.",
        ok: false,
      };
    }
    if (asked.edit.learns && !now.selection) {
      return { error: `Select ${asked.edit.learns} first.`, ok: false };
    }
    return (
      ask(listedEditOf(asked.edit, asked.values, now), source) ?? { ok: true }
    );
  };
  return {
    agent: { actions: ["edit", "recipe"], call, component: "edit-list", read },
    id: "edit-list",
    label: "Edit list",
    subscribe: () => () => undefined,
  };
}