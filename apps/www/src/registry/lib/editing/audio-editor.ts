import type { ChoiceParameter, ToggleParameter } from "@/engine/device";
import { SCRUB_METHODS, type ScrubMethod } from "@/engine/scrub";
import { createModelHistory } from "@/models/history";
import type {
  Model,
  ModelCallResult,
  ModelChange,
  Source,
} from "@/models/model";
import { createParameter } from "@/models/parameter";
import {
  formatTime,
  markersAfter,
  type WaveformClip,
  type WaveformEdit,
  type WaveformGainPoint,
  type WaveformGuide,
  type WaveformMarker,
  type WaveformTrack,
} from "@/registry/primitives/waveform/core";
import { describeEdit, overOf } from "@/registry/primitives/waveform/edits";
import { guidesOf, peakIn } from "@/registry/primitives/waveform/guides";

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

/** An edit asked of the editor: one the waveform asks, a process of a stretch, or a change of the whole sound. */
export type AskedEdit = WaveformEdit | ProcessEdit | WholeEdit;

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
  if (edit.type === "process") {
    return `.${edit.process}({ at: ${at}, d: ${length} })`;
  }
  if (edit.type === "whole") {
    return changeOf(edit.change);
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

const NONE: readonly WaveformMarker[] = [];

/**
 * The edits made to the sound and the markers put over it, a model a
 * history tracks: each edit, and each change of the markers, is one step of
 * undo, with who made it, so what an agent did can be taken back alone.
 */
export function createEdits() {
  const history = createModelHistory();
  let steps: readonly Step[] = [];
  let edits: readonly MadeEdit[] = [];
  const listeners = new Set<() => void>();
  const changes = new Set<(change: ModelChange) => void>();
  const put = (next: readonly Step[]) => {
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
  const model = {
    get: () => steps,
    id: "edits",
    label: "Edits",
    set: (
      value: unknown,
      { reason, source }: { reason: string; source: Source }
    ) => {
      const previous = steps;
      put(value as readonly Step[]);
      for (const listener of changes) {
        listener({ previous, reason, source, type: "commit", value });
      }
      return { ok: true };
    },
    subscribe: (listener: (change: ModelChange) => void) => {
      changes.add(listener);
      return () => {
        changes.delete(listener);
      };
    },
  };
  history.track(model);
  const markers = () => steps.at(-1)?.markers ?? NONE;
  const cues = () => steps.at(-1)?.cues ?? NONE;
  const add = (step: Step, source: Source) =>
    model.set([...steps, step], {
      reason: step.edit ? "edit" : "mark",
      source,
    });
  /** The step `edit` makes of a sound `duration` long: the markers go with what it moves, and a process or a change of the whole sound moves none. */
  const stepAfter = (edit: MadeEdit, duration: number): Step => {
    if (edit.type === "cue") {
      return { cues: handAfter(cues(), edit), edit: null, markers: markers() };
    }
    if (edit.type === "process" || edit.type === "whole") {
      return { cues: cues(), edit, markers: markers() };
    }
    return {
      cues: markersAfter(cues(), edit, duration),
      edit,
      markers: markersAfter(markers(), edit, duration),
    };
  };
  return {
    /** Makes an edit of a sound `duration` long, asked by `source`: the markers go with what it moves. */
    add: (edit: MadeEdit, duration = 0, source: Source = "programmatic") =>
      add(stepAfter(edit, duration), source),
    canRedo: () => history.canRedo(),
    canUndo: () => history.canUndo(),
    /** The cues put and taken off by hand. */
    cues,
    get: () => edits,
    /** Undo and redo of the edits, for the history buttons and their keys. */
    history,
    mark: (next: readonly WaveformMarker[], source: Source = "programmatic") =>
      add({ cues: cues(), edit: null, markers: next }, source),
    markers,
    redo: () => {
      history.redo();
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    undo: () => {
      history.undo();
    },
  };
}

export type Edits = ReturnType<typeof createEdits>;

/** Whose edits are marked over the sound once made: an agent's, anyone's, or no one's. */
export const GUIDED = ["agent", "every", "off"] as const;

export type Guided = (typeof GUIDED)[number];

/** What an edit says it did, its lengths in `seconds`. */
function wordsOf(edit: AskedEdit, seconds: (length: number) => string) {
  if (edit.type === "whole") {
    return edit.label;
  }
  return edit.type === "process"
    ? PROCESSES[edit.process](seconds(edit.range[1] - edit.range[0]))
    : describeEdit(edit, seconds);
}

/** What `edit` sets, over `audio`: a process or a change of the whole sound, the stretch it was made over. */
function guidesOver(edit: AskedEdit, audio: Audio | null) {
  if (edit.type === "process" || edit.type === "whole") {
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
export function createGuides(edits: Pick<Edits, "subscribe">) {
  let guided: Guided = "agent";
  let guides: readonly WaveformGuide[] = [];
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
  edits.subscribe(() => set([]));
  return {
    by: (next: Guided) => {
      guided = next;
      set([]);
    },
    clear: () => set([]),
    get: () => guides,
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

/** A step of the script: the call audio.js makes, and what it does in words. */
export interface ScriptStep {
  call: string;
  /** Its own while it is made, whatever comes before it. */
  id: number;
  words: string;
}

const ids = new WeakMap<object, number>();
let lastId = 0;
const idOf = (edit: object) => {
  const known = ids.get(edit);
  if (known !== undefined) {
    return known;
  }
  lastId += 1;
  ids.set(edit, lastId);
  return lastId;
};

/** The steps of the script, in the order they were made. */
export const stepsOf = (sound: { edits: Pick<Edits, "get"> }): ScriptStep[] =>
  sound.edits.get().map((edit) => ({
    call: stepOf(edit),
    id: idOf(edit),
    words: wordsOf(edit, (seconds) => formatTime(seconds, 0.01)),
  }));

/**
 * The script of the edits as an agent reads it, beside the waveform: its
 * steps, and the one pointed at, whose marks are over the sound as a person
 * pointing at it sees them.
 */
export function createScriptModel(sound: {
  edits: Pick<Edits, "get" | "subscribe">;
  /** Marks the step at `index` over the sound; `null` takes the marks off. Whether there was such a step. */
  point: (index: number | null) => boolean;
}) {
  let pointed: number | null = null;
  const listeners = new Set<(change: ModelChange) => void>();
  const point = (index: number | null, source = "agent") => {
    const previous = pointed;
    pointed = index !== null && sound.point(index) ? index : null;
    if (index === null) {
      sound.point(null);
    }
    for (const listener of listeners) {
      listener({
        previous,
        reason: "point",
        source,
        type: "commit",
        value: pointed,
      });
    }
    return pointed;
  };
  // Made again or taken back, the step pointed at is another.
  sound.edits.subscribe(() => {
    pointed = null;
  });
  const model: Model = {
    agent: {
      actions: ["point", "clearPoint"],
      call: (action, [index]): ModelCallResult => {
        if (action === "clearPoint") {
          point(null);
          return { ok: true };
        }
        const count = sound.edits.get().length;
        if (
          action !== "point" ||
          !Number.isInteger(index) ||
          (index as number) < 0 ||
          (index as number) >= count
        ) {
          return {
            error: count
              ? `A step is from 0 to ${count - 1}.`
              : "The script has no step: make an edit first.",
            ok: false,
          };
        }
        return { ok: true, pointed: point(index as number) };
      },
      component: "script",
      read: () => ({ pointed, steps: stepsOf(sound) }),
    },
    id: "script",
    label: "Script",
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return { model, point, pointed: () => pointed };
}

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
