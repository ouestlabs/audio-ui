import { createUndoStack } from "@ui-sdk/core";
import {
  markersAfter,
  type WaveformClip,
  type WaveformEdit,
  type WaveformMarker,
} from "@/components/audio-ui/waveform/core";

import { overOf } from "@/components/audio-ui/waveform/core/edits";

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

/** An edit as it is kept: a paste with what it needs of the sound as it was then. */
export type MadeEdit = WaveformEdit & {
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
  (track !== null && Boolean(edit.across?.includes(track))) ||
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

/** The sounds of the mix by name, with the script of each: those given, then those a stretch carried under the last made. */
export function tracksIn(
  given: Readonly<Record<string, string>>,
  edits: readonly MadeEdit[]
): Record<string, string> {
  const all = { ...given };
  for (const edit of edits) {
    if (edit.type === "move" && edit.made && edit.into && edit.sound) {
      all[edit.into] =
        edit.to > 0
          ? `${edit.sound}.insert(${time(edit.to)}, { at: 0 })`
          : edit.sound;
    }
  }
  return all;
}

/** What was done: an edit, with where it took the markers and the cues; or other ones alone. */
interface Step {
  /** The cues put by hand, `on`, and those taken off, `off`: they go with the sound as markers do. */
  cues: readonly WaveformMarker[];
  edit: MadeEdit | null;
  markers: readonly WaveformMarker[];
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
    const { points } = edit;
    return points.length
      ? `.gain({ t: [${points.map((point) => time(point[0])).join(", ")}], v: [${points.map((point) => point[1]).join(", ")}] })`
      : "";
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
const MOVES: ReadonlySet<WaveformEdit["type"]> = new Set([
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

const NONE: readonly WaveformMarker[] = [];

/** The edits made to the sound and the markers put over it, which an undo takes back in their turn and a redo makes again. */
export function createEdits() {
  const stack = createUndoStack<readonly Step[]>([]);
  let steps: readonly Step[] = [];
  let edits: readonly MadeEdit[] = [];
  const listeners = new Set<() => void>();
  const put = (next: readonly Step[] | undefined) => {
    if (!next) {
      return;
    }
    steps = next;
    const made = next.flatMap(({ edit }) => (edit ? [edit] : []));
    // The same list while the edits are: markers change no sound.
    if (
      made.length !== edits.length ||
      made.some((edit, index) => edit !== edits[index])
    ) {
      edits = made;
    }
    for (const listener of listeners) {
      listener();
    }
  };
  const markers = () => steps.at(-1)?.markers ?? NONE;
  const cues = () => steps.at(-1)?.cues ?? NONE;
  const add = (step: Step) => {
    const next = [...steps, step];
    stack.record(next);
    put(next);
  };
  return {
    /** Makes an edit of a sound `duration` long: the markers go with what it moves. */
    add: (edit: MadeEdit, duration = 0) =>
      add(
        edit.type === "cue"
          ? {
              cues: handAfter(cues(), edit),
              edit: null,
              markers: markers(),
            }
          : {
              cues: markersAfter(cues(), edit, duration),
              edit,
              markers: markersAfter(markers(), edit, duration),
            }
      ),
    canRedo: () => stack.canRedo(),
    canUndo: () => stack.canUndo(),
    get: () => edits,
    mark: (next: readonly WaveformMarker[]) =>
      add({ cues: cues(), edit: null, markers: next }),
    /** The cues put and taken off by hand. */
    cues,
    markers,
    redo: () => put(stack.redo()),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    undo: () => put(stack.undo()),
  };
}

export type Edits = ReturnType<typeof createEdits>;
