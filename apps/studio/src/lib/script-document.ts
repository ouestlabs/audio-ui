import {
  isChain,
  readScript,
  ScriptError,
  type ScriptPlace,
  type SoundChain,
  type SoundScript,
  type SoundStep,
  type SoundValue,
  type ValuePlace,
} from "@/lib/engine/sound";
import { createModelHistory, type ModelHistory } from "@/lib/models/history";
import type { Model, ModelCallResult, ModelChange } from "@/lib/models/model";
import type { ChangeOrigin } from "@/lib/models/parameter";

/** A change of a script's text: what stands from `from` to `to` replaced by `insert`. */
export interface TextChange {
  readonly from: number;
  readonly insert: string;
  readonly to: number;
}

/** The script as its document holds it: its text, what the step that made it did, and what was selected when that step was taken. */
export interface ScriptState {
  /** What was selected on the page when the step was taken, which its undo gives back. */
  readonly before?: unknown;
  /** What the step that made this text did, in a few words: what its undo is called. */
  readonly name: string;
  /** The step of the chain edited the sound is heard up to, by its place among its steps, -1 for none of them; left out for them all. */
  readonly shown?: number;
  readonly text: string;
}

/** The script as read: its sounds and their steps; or why it does not read, and where it stops. */
export type ScriptReading =
  | { readonly ok: true; readonly script: SoundScript }
  | { readonly at: number; readonly error: string; readonly ok: false };

/** A step of the chain edited, and what tells it from the others. */
export interface ScriptStep extends SoundStep {
  /** The same for as long as the step is there, wherever it moves and whatever it is set to: a new one for a step added, or brought back. */
  readonly id: number;
}

/** Who asks for a step and why, and what the step is called. */
export interface StepOrigin extends ChangeOrigin {
  /** What the step does, in a few words: what its undo is called. */
  name?: string;
}

/** Something wrong with a script, where it stands in its text: where its reading stops, or a step the engine refused. */
export interface ScriptProblem {
  readonly from: number;
  readonly message: string;
  readonly to: number;
}

/** What is selected on the page: a document keeps it with each step, and undo and redo give it back. It stays out of the script. */
export interface PageSelection {
  get: () => unknown;
  set: (selection: unknown) => void;
}

/** A script of audio.js as an editor's document: its text, what it reads into, and the changes that rewrite it, each a step of its history. */
export interface ScriptDocument extends Model {
  /** Adds calls at the end of the chain edited, before a closing `save()` or `play()`, a line each: `gain(-3)`, `.copy(…).paste(…)`. */
  add: (calls: unknown, origin?: StepOrigin) => ModelCallResult;
  /** Adds calls at the end of the chain edited as a group, under a comment with its name. */
  addGroup: (
    name: unknown,
    calls: unknown,
    origin?: StepOrigin
  ) => ModelCallResult;
  /** Opens a gesture, such as a slider's drag: its changes are one step, at `end`. Whether it opened one. */
  begin: (origin?: ChangeOrigin) => boolean;
  /** Gives up the gesture: the text as it was at `begin`, and no step. */
  cancel: () => void;
  /** Makes text changes as one step. */
  change: (
    changes: readonly TextChange[],
    origin?: StepOrigin
  ) => ModelCallResult;
  /** Writes into the sound `sound` from now on: by its name or its place among the sounds. Another sound than before tells the listeners, a change of no step, for what reads its steps. */
  edit: (sound: unknown) => ModelCallResult;
  /** The sound the changes write into, by its place among the sounds: the last, until another is edited. */
  edited: () => number;
  /** Closes the gesture: its changes one step, none where it is back where it began. */
  end: () => void;
  /** Ends a run of typing: the next key typed is a step of its own. */
  endTyping: () => void;
  get: () => ScriptState;
  /** Groups the steps `first` to `last` of the chain edited under `name`: a comment over them, they set in under it. */
  group: (
    first: unknown,
    last: unknown,
    name: unknown,
    origin?: StepOrigin
  ) => ModelCallResult;
  /** The script as it is heard: the chain edited cut after the step shown, a closing `save()` or `play()` kept; the whole text where all of it is heard. */
  heard: () => string;
  readonly history: ModelHistory;
  /** Moves a step of the chain edited to the place `to` among its steps. */
  move: (step: unknown, to: unknown, origin?: StepOrigin) => ModelCallResult;
  read: () => ScriptReading;
  /** Takes a step of the chain edited away; a group it was alone in goes with it. */
  remove: (step: unknown, origin?: StepOrigin) => ModelCallResult;
  /** Names a group of the chain edited anew. */
  renameGroup: (
    group: unknown,
    name: unknown,
    origin?: StepOrigin
  ) => ModelCallResult;
  /** Puts a state back, as undo does: no step of its own. */
  set: (value: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Sets an argument of a step of the chain edited in place: `path` its place among the arguments, then keys into an object or places in a list (`[1, "d"]`); one missing at the end is added. */
  setArgument: (
    step: unknown,
    path: unknown,
    value: unknown,
    origin?: StepOrigin
  ) => ModelCallResult;
  /**
   * Hears the sound up to the step `step` of the chain edited, by its place
   * among its steps, -1 for the sound it starts from alone: the steps after
   * it are not heard, and calls added go after it, heard in turn. `null`, or
   * its last step, hears all of it. No step of the history: undo and redo
   * give the step shown back with the text.
   */
  show: (step: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** The step the sound is heard up to, by its place among the chain edited's steps, -1 for none of them; `null` for all of them. */
  shown: () => number | null;
  /** The steps of the chain edited, those turned off among them, each with its `id`; none while the script does not read. */
  steps: () => readonly ScriptStep[];
  text: () => string;
  /** Turns a step of the chain edited off: its call commented out where it stands. */
  turnOff: (step: unknown, origin?: StepOrigin) => ModelCallResult;
  /** Turns a step of the chain edited back on: its comment's marks taken out. */
  turnOn: (step: unknown, origin?: StepOrigin) => ModelCallResult;
  /** The text as typed: each key's text joins the step of the keys before it, until typing pauses. */
  type: (text: string, origin?: ChangeOrigin) => void;
  /** Takes a group's comment away, its steps set back. */
  ungroup: (group: unknown, origin?: StepOrigin) => ModelCallResult;
  /** Where the steps not heard stand: from the end of the step shown to the end of the chain edited, or to a closing `save()` or `play()`; `null` where all of it is heard. */
  unheard: () => ScriptPlace | null;
  /** Puts a whole text in place of the script's, one step; a text that does not read is refused. */
  write: (text: unknown, origin?: StepOrigin) => ModelCallResult;
}

/** How long typing pauses before its step is taken, in milliseconds: the next key then makes a step of its own. */
const TYPING_PAUSE = 600;

const refuse = (error: string) => ({ error, ok: false as const });

/** The steps of a script that does not read: the same list each time, for a page that compares what it read. */
const NO_STEPS: readonly ScriptStep[] = [];

/** A line's end, which no group's name holds. */
const LINE_BREAK = /[\n\r]/;
/** The space a comment's marks leave after them, and before them. */
const FIRST_SPACE = /^ /;
const LAST_SPACE = / $/;

/** Where the line holding `at` begins. */
const lineStart = (text: string, at: number) =>
  text.lastIndexOf("\n", at - 1) + 1;

/** Where the line holding `at` ends: before its newline, or at the end of the text. */
const lineEnd = (text: string, at: number) => {
  const end = text.indexOf("\n", at);
  return end === -1 ? text.length : end;
};

/** What the line holding `at` is set in by. */
const indentOf = (text: string, at: number) => {
  const start = lineStart(text, at);
  let first = start;
  while (text[first] === " " || text[first] === "\t") {
    first += 1;
  }
  return text.slice(start, first);
};

/** Whether what stands at `place` has its line to itself. */
const ownsLine = (text: string, { from, to }: ScriptPlace) =>
  text.slice(lineStart(text, from), from).trim() === "" &&
  text.slice(to, lineEnd(text, to)).trim() === "";

/** Where a step stands: its comment, for one turned off. */
const ownOf = (step: SoundStep) => step.comment ?? step.place;

/** Where a step stands with what goes with it: its line and the newline before it where it has the line to itself, else itself alone. */
const blockOf = (text: string, step: SoundStep): ScriptPlace => {
  const own = ownOf(step);
  return ownsLine(text, own)
    ? {
        from: Math.max(0, lineStart(text, own.from) - 1),
        to: lineEnd(text, own.to),
      }
    : own;
};

/** A step as it was written, and its id. */
interface KeptStep {
  readonly call: string;
  readonly id: number;
}

/** The name of a call as written: `.gain` of `.gain(-3)`. */
const calledIn = (call: string) => call.slice(0, call.indexOf("("));

/**
 * The ids the steps written as `calls` keep from the steps `was`, before a
 * change of the script: those it left at both ends keep theirs; between them,
 * the same call its own, wherever it went, then the next one of the same
 * name, set otherwise. None for a step that was not there.
 */
function idsKept(was: readonly KeptStep[], calls: readonly string[]) {
  const most = Math.min(was.length, calls.length);
  let start = 0;
  while (start < most && was[start]?.call === calls[start]) {
    start += 1;
  }
  let end = 0;
  while (end < most - start && was.at(-1 - end)?.call === calls.at(-1 - end)) {
    end += 1;
  }
  const left = was.slice(start, was.length - end);
  const take = (fits: (call: string) => boolean) => {
    const at = left.findIndex(({ call }) => fits(call));
    return at === -1 ? undefined : left.splice(at, 1)[0]?.id;
  };
  const between = calls.slice(start, calls.length - end);
  const same = between.map((call) => take((each) => each === call));
  return [
    ...was.slice(0, start).map(({ id }) => id),
    ...between.map(
      (call, index) =>
        same[index] ?? take((each) => calledIn(each) === calledIn(call))
    ),
    ...was.slice(was.length - end).map(({ id }) => id),
  ];
}

/** The text with `changes` made, the last first, so each place holds for those before it. */
export const changed = (text: string, changes: readonly TextChange[]) =>
  [...changes]
    .sort((a, b) => b.from - a.from || b.to - a.to)
    .reduce(
      (out, { from, insert, to }) =>
        out.slice(0, from) + insert + out.slice(to),
      text
    );

/** Whether a value is one a script writes: a number, a text, a switch, nothing, or a list or an object of them. */
function isValue(value: unknown): value is SoundValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return true;
  }
  if (typeof value === "number") {
    return !Number.isNaN(value);
  }
  if (Array.isArray(value)) {
    return value.every(isValue);
  }
  return (
    typeof value === "object" &&
    Object.getPrototypeOf(value) === Object.prototype &&
    Object.values(value as object).every(isValue)
  );
}

/** A name a script writes a key without quotes. */
const BARE_KEY = /^[A-Za-z_$][\w$]*$/;

/** A value as a script writes it: texts in single quotes, an object's keys bare where they can be. */
export function writeValue(value: SoundValue): string {
  if (isChain(value)) {
    return writeChain(value);
  }
  if (typeof value === "string") {
    return `'${value.replaceAll("\\", "\\\\").replaceAll("'", "\\'").replaceAll("\n", "\\n")}'`;
  }
  if (Array.isArray(value)) {
    return `[${value.map(writeValue).join(", ")}]`;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value);
    return entries.length === 0
      ? "{}"
      : `{ ${entries
          .map(
            ([key, each]) =>
              `${BARE_KEY.test(key) ? key : writeValue(key)}: ${writeValue(each)}`
          )
          .join(", ")} }`;
  }
  return String(value);
}

/** A sound and the calls that run on it, as a script writes it: no comment, no step turned off. */
export const writeChain = ({ calls, source }: SoundChain): string =>
  `audio(${source === undefined ? "" : writeValue(source)})${calls
    .map(({ args, name }) => `.${name}(${args.map(writeValue).join(", ")})`)
    .join("")}`;

/** The text of the calls `asked` holds: one text, or a list of them joined, each with its dot. */
const callsText = (asked: unknown) => {
  if (Array.isArray(asked)) {
    return asked
      .map((each) => String(each).trim())
      .map((each) => (each.startsWith(".") ? each : `.${each}`))
      .join("");
  }
  return typeof asked === "string" ? asked.trim() : "";
};

/** The calls `asked` holds, each as written, a dot before it: one text of them (`gain(-3)`, `.a().b()`) or a list; or why they are none. */
function callsOf(asked: unknown): readonly string[] | string {
  const written = callsText(asked);
  if (!written) {
    return "Give calls to add, as a script writes them: gain(-3).";
  }
  const probe = `audio()${written.startsWith(".") ? "" : "."}${written}`;
  try {
    const { sounds } = readScript(probe);
    const [sound] = sounds;
    if (!sound || sounds.length > 1 || sound.chain.steps.length === 0) {
      return `${written} is not calls of a sound.`;
    }
    return sound.chain.steps.map(({ place }) =>
      probe.slice(place.from, place.to)
    );
  } catch (error) {
    return `${written} is not calls of a sound: ${(error as Error).message}.`;
  }
}

/** A name for a group: some text on one line, which ends no comment. */
const groupName = (name: unknown) =>
  typeof name === "string" &&
  name.trim() !== "" &&
  !LINE_BREAK.test(name) &&
  !name.includes("*/")
    ? name.trim()
    : null;

/** The change that sets what stands at `path` into the value at `place` to `written`: a key missing at its end is added to its object; or why it cannot be set. */
function settingOf(
  place: ValuePlace,
  path: readonly unknown[],
  written: string
): TextChange | string {
  let at = place;
  for (const [index, key] of path.entries()) {
    const next =
      typeof key === "number" ? at.items?.[key] : at.keys?.[String(key)];
    if (next) {
      at = next;
      continue;
    }
    const { keys } = at;
    if (index < path.length - 1 || typeof key !== "string" || !keys) {
      return `There is no ${String(key)} to set there.`;
    }
    const entry = `${BARE_KEY.test(key) ? key : writeValue(key)}: ${written}`;
    const last = Object.values(keys).reduce(
      (end, each) => Math.max(end, each.to),
      -1
    );
    return last === -1
      ? { from: at.from, insert: `{ ${entry} }`, to: at.to }
      : { from: last, insert: `, ${entry}`, to: last };
  }
  return { from: at.from, insert: written, to: at.to };
}

/** The change that sets argument `index` of `step`, or what stands at `path` within it, to `written`: the next argument, or a key missing at the end of its path, is added; or why it cannot be set. */
function argumentSetting(
  step: SoundStep,
  index: number,
  path: readonly unknown[],
  written: string
): TextChange | string {
  const place = step.places[index];
  if (place) {
    return settingOf(place, path, written);
  }
  const count = step.places.length;
  if (index !== count || path.length > 0) {
    return `${step.call.name}() takes ${count} argument${count === 1 ? "" : "s"} here: set one of them, or add the next.`;
  }
  const close = step.place.to - 1;
  return { from: close, insert: count ? `, ${written}` : written, to: close };
}

/** Whether `value` is a state a document holds. */
const isState = (value: unknown): value is ScriptState =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as ScriptState).text === "string" &&
  typeof (value as ScriptState).name === "string";

/**
 * A script of audio.js as an editor's document: the text is all there is of
 * the sound's edits. Every change rewrites it, a call added at the end of the
 * chain edited, an argument set in place, a step taken away, turned off and
 * on (its call commented out where it stands), moved or grouped, each one
 * step of its history named by what it did, with what was selected on the
 * page then, which undo gives back, and what was selected when it was undone,
 * which redo gives back. Typing until it pauses is one step; a gesture's
 * changes are one step at its end. It reads the text with the engine's
 * reader, which runs nothing.
 */
export function createScriptDocument({
  confirm,
  id = "script",
  label = "Script",
  selection,
  text: start = "",
}: {
  /** What an agent is asked to confirm before it changes the script. */
  confirm?: string;
  id?: string;
  label?: string;
  /** What is selected on the page, which each step keeps and undo and redo give back. */
  selection?: PageSelection;
  /** The script it starts from, with nothing to undo. */
  text?: string;
} = {}): ScriptDocument {
  let state: ScriptState = { name: "", text: start };
  let chosen: number | string | null = null;
  let gesture: {
    from: ScriptState;
    origin: ChangeOrigin;
    selection: unknown;
  } | null = null;
  let typing: ReturnType<typeof setTimeout> | undefined;
  let typed = false;
  // What was selected when a state's step was undone, for its redo.
  const afters = new WeakMap<ScriptState, unknown>();
  const listeners = new Set<(change: ModelChange) => void>();
  let cache: { reading: ScriptReading; text: string } | undefined;

  const read = (): ScriptReading => {
    if (cache?.text !== state.text) {
      let reading: ScriptReading;
      try {
        reading = { ok: true, script: readScript(state.text) };
      } catch (error) {
        reading = {
          at: error instanceof ScriptError ? error.at : 0,
          error: (error as Error).message,
          ok: false,
        };
      }
      cache = { reading, text: state.text };
    }
    return cache.reading;
  };

  /** The sound edited, by its place among `sounds`: the one chosen, else the last. */
  const editedIn = (sounds: SoundScript["sounds"]) => {
    const named =
      typeof chosen === "string"
        ? sounds.findIndex((sound) => sound.name === chosen)
        : (chosen ?? -1);
    return named >= 0 && named < sounds.length ? named : sounds.length - 1;
  };

  /** Tells the listeners: a change, and its commit unless a gesture is open. */
  const put = (next: ScriptState, origin: ChangeOrigin, reason: string) => {
    const previous = state;
    state = next;
    const told = {
      previous,
      reason: origin.reason ?? reason,
      source: origin.source ?? ("programmatic" as const),
      value: next,
    };
    for (const listener of listeners) {
      listener({ ...told, gesture: gesture !== null, type: "change" });
      if (!gesture) {
        listener({ ...told, type: "commit" });
      }
    }
  };

  /** Ends the gesture as it began: a last change, and no step. */
  const putBack = (reason: string) => {
    const open = gesture;
    if (!open) {
      return;
    }
    gesture = null;
    const previous = state;
    state = open.from;
    for (const listener of listeners) {
      listener({
        gesture: false,
        previous,
        reason,
        source: open.origin.source ?? "programmatic",
        type: "change",
        value: state,
      });
    }
  };

  const endTyping = () => {
    clearTimeout(typing);
    typing = undefined;
    typed = false;
  };

  /** Makes `changes` one step named `name`: what was selected kept with it, and the step shown, `shown` where the change moves it. */
  const step = (
    changes: readonly TextChange[],
    origin: StepOrigin,
    name: string,
    made: Record<string, unknown> = {},
    shown = shownKept()
  ): ModelCallResult => {
    endTyping();
    const text = changed(state.text, changes);
    if (text !== state.text) {
      put(
        {
          before: gesture ? gesture.selection : selection?.get(),
          name: origin.name ?? name,
          ...(shown === undefined ? {} : { shown }),
          text,
        },
        origin,
        name
      );
    }
    return { ok: true, ...made };
  };

  /** The step `current` shows among `steps`, -1 for none of them: `null` for all, as its last or one past it is. */
  const shownIn = (current: ScriptState, steps: readonly SoundStep[]) => {
    const at = current.shown;
    return at === undefined || at >= steps.length - 1 ? null : Math.max(-1, at);
  };

  /** The step `at` as a state keeps it among `count` steps: left out where it is the last, or past it. */
  const shownFor = (at: number, count: number) =>
    at >= count - 1 ? undefined : Math.max(-1, at);

  /** `current` showing the step `at`, or all of it where `at` is left out. */
  const withShown = (current: ScriptState, at?: number): ScriptState => ({
    ...("before" in current ? { before: current.before } : {}),
    name: current.name,
    ...(at === undefined ? {} : { shown: at }),
    text: current.text,
  });

  /** How many steps are heard, those before a step moved from `from` to `to` among them, as it was heard or not: a step moved among the steps heard stays heard, one moved among the others stays unheard. */
  const heardAfterMove = (heard: number, from: number, to: number) => {
    if (from < heard) {
      return to <= heard - 1 ? heard : heard - 1;
    }
    return to < heard ? heard + 1 : heard;
  };

  /** The script as read, and the chain edited, or why a change cannot be made. */
  const editing = () => {
    const reading = read();
    if (!reading.ok) {
      return refuse(`The script does not read: ${reading.error}.`);
    }
    const sound = reading.script.sounds[editedIn(reading.script.sounds)];
    if (!sound) {
      return refuse("The script has no sound to edit: audio(…).");
    }
    return { ok: true as const, sound, text: state.text };
  };

  /** The step shown as a state keeps it: left out where all of it is heard, so steps added after the last stay heard; as it was while the script does not read. */
  const shownKept = () => {
    const found = editing();
    return found.ok
      ? (shownIn(state, found.sound.chain.steps) ?? undefined)
      : state.shown;
  };

  /** The steps given last, the sound they are of, and each as it was written: what those of the next text keep their ids from. */
  let listed: {
    kept: readonly KeptStep[];
    read: readonly SoundStep[];
    sound?: string | null;
    steps: readonly ScriptStep[];
  } = { kept: [], read: NO_STEPS, steps: NO_STEPS };
  let lastId = 0;
  const stepsNow = () => {
    const found = editing();
    if (!found.ok) {
      return NO_STEPS;
    }
    const { chain, name } = found.sound;
    if (chain.steps !== listed.read) {
      const calls = chain.steps.map(({ place }) =>
        found.text.slice(place.from, place.to)
      );
      const ids = idsKept(name === listed.sound ? listed.kept : [], calls);
      const kept = calls.map((call, index) => {
        const same = ids[index];
        if (same === undefined) {
          lastId += 1;
        }
        return { call, id: same ?? lastId };
      });
      listed = {
        kept,
        read: chain.steps,
        sound: name,
        steps: chain.steps.map((each, index) => ({
          ...each,
          id: kept[index]?.id ?? 0,
        })),
      };
    }
    return listed.steps;
  };

  /** Where what is not heard stands: after the step shown, to the end of the chain edited or before its closing step. */
  const cutOf = (): ScriptPlace | null => {
    const found = editing();
    if (!found.ok) {
      return null;
    }
    const { sound, text } = found;
    const { steps } = sound.chain;
    const shown = shownIn(state, steps);
    const next = shown === null ? undefined : steps[shown + 1];
    if (shown === null || !next) {
      return null;
    }
    const after = steps[shown];
    const closing = closingOf(steps);
    const from = after ? blockOf(text, after).to : blockOf(text, next).from;
    const to = closing ? blockOf(text, closing).from : sound.chain.place.to;
    return from < to ? { from, to } : null;
  };

  /** A step of the chain edited, by its place among its steps. */
  const stepOf = (asked: unknown) => {
    const found = editing();
    if (!found.ok) {
      return found;
    }
    const { steps } = found.sound.chain;
    const at = Number(asked);
    const each = Number.isInteger(at) ? steps[at] : undefined;
    if (!each) {
      return refuse(
        steps.length
          ? `A step is from 0 to ${steps.length - 1}.`
          : "The sound edited has no step."
      );
    }
    return { ...found, at, step: each, steps };
  };

  /** A group of the chain edited, by its place among its groups. */
  const groupOf = (asked: unknown) => {
    const found = editing();
    if (!found.ok) {
      return found;
    }
    const { groups } = found.sound.chain;
    const at = Number(asked);
    const each = Number.isInteger(at) ? groups[at] : undefined;
    if (!each) {
      return refuse(
        groups.length
          ? `A group is from 0 to ${groups.length - 1}.`
          : "The sound edited has no group."
      );
    }
    return { ...found, group: each };
  };

  /** The last step of `steps` where it closes the chain, `save()` or `play()`: what is added goes before it, and what is cut stops there. */
  const closingOf = (steps: readonly SoundStep[]) => {
    const last = steps.at(-1);
    return last?.on && (last.call.name === "save" || last.call.name === "play")
      ? last
      : undefined;
  };

  /** Where calls added to the chain edited go, what their lines are set in by, and the place the first of them takes among its steps: after the step shown, else at its end. */
  const endOf = () => {
    const found = editing();
    if (!found.ok) {
      return found;
    }
    const { sound, text } = found;
    const { steps } = sound.chain;
    const lined = steps.filter(
      (each) => each.group === undefined && ownsLine(text, ownOf(each))
    );
    const lastLined = lined.at(-1);
    const indent = lastLined
      ? indentOf(text, ownOf(lastLined).from)
      : `${indentOf(text, sound.place.from)}  `;
    const shown = shownIn(state, steps);
    // After the step shown, set in as its line is, in its group where it is in one; before the first, as the first.
    const next = shown === null ? undefined : steps[shown + 1];
    if (shown !== null && next) {
      const after = steps[shown];
      const beside = after ?? next;
      return {
        at: after ? blockOf(text, after).to : blockOf(text, next).from,
        indent: ownsLine(text, ownOf(beside))
          ? indentOf(text, ownOf(beside).from)
          : indent,
        ok: true as const,
        place: shown + 1,
        shown,
      };
    }
    const closing = closingOf(steps);
    return {
      at: closing ? blockOf(text, closing).from : sound.chain.place.to,
      indent,
      ok: true as const,
      place: closing ? steps.length - 1 : steps.length,
      shown: null,
    };
  };

  const add: ScriptDocument["add"] = (asked, origin = {}) => {
    const calls = callsOf(asked);
    if (typeof calls === "string") {
      return refuse(calls);
    }
    const end = endOf();
    if (!end.ok) {
      return end;
    }
    return step(
      [
        {
          from: end.at,
          insert: calls.map((call) => `\n${end.indent}${call}`).join(""),
          to: end.at,
        },
      ],
      origin,
      `Add ${calls.map((call) => call.slice(1, call.indexOf("("))).join(", ")}`,
      { step: end.place },
      // What is added after the step shown is heard: it is shown after them.
      end.shown === null ? undefined : end.shown + calls.length
    );
  };

  const addGroup: ScriptDocument["addGroup"] = (name, asked, origin = {}) => {
    const named = groupName(name);
    if (!named) {
      return refuse("A group's name is some text on one line.");
    }
    const calls = callsOf(asked);
    if (typeof calls === "string") {
      return refuse(calls);
    }
    const end = endOf();
    if (!end.ok) {
      return end;
    }
    return step(
      [
        {
          from: end.at,
          insert: `\n${end.indent}// ${named}${calls.map((call) => `\n${end.indent}  ${call}`).join("")}`,
          to: end.at,
        },
      ],
      origin,
      named,
      { step: end.place },
      end.shown === null ? undefined : end.shown + calls.length
    );
  };

  const setArgument: ScriptDocument["setArgument"] = (
    asked,
    path,
    value,
    origin = {}
  ) => {
    const found = stepOf(asked);
    if (!found.ok) {
      return found;
    }
    if (!isValue(value)) {
      return refuse(
        "A value is a number, a text, true or false, null, or a list or an object of them."
      );
    }
    const { step: chosenStep, text } = found;
    const [first, ...rest] = Array.isArray(path) ? path : [path];
    const setting = argumentSetting(
      chosenStep,
      Number(first),
      rest,
      writeValue(value)
    );
    if (typeof setting === "string") {
      return refuse(setting);
    }
    return text.slice(setting.from, setting.to) === setting.insert
      ? { ok: true }
      : step([setting], origin, `Set ${chosenStep.call.name}`);
  };

  const remove: ScriptDocument["remove"] = (asked, origin = {}) => {
    const found = stepOf(asked);
    if (!found.ok) {
      return found;
    }
    const { at, sound, step: taken, text } = found;
    const changes: TextChange[] = [{ ...blockOf(text, taken), insert: "" }];
    const group =
      taken.group === undefined ? undefined : sound.chain.groups[taken.group];
    // A group with no step left goes with its last.
    if (group && group.steps[0] === at && group.steps[1] === at) {
      const head = group.place;
      changes.push({
        from: Math.max(0, lineStart(text, head.from) - 1),
        insert: "",
        to: lineEnd(text, head.to),
      });
    }
    // The step shown stays: the one before it where it is the one taken away.
    const shown = shownIn(state, sound.chain.steps);
    const heard = shown === null ? null : shown + 1;
    return step(
      changes,
      origin,
      `Remove ${taken.call.name}`,
      {},
      heard === null
        ? undefined
        : shownFor(
            (at < heard ? heard - 1 : heard) - 1,
            sound.chain.steps.length - 1
          )
    );
  };

  const turnOff: ScriptDocument["turnOff"] = (asked, origin = {}) => {
    const found = stepOf(asked);
    if (!found.ok) {
      return found;
    }
    const { step: chosenStep, text } = found;
    if (!chosenStep.on) {
      return { ok: true };
    }
    const { from, to } = chosenStep.place;
    const name = `Turn off ${chosenStep.call.name}`;
    if (ownsLine(text, chosenStep.place)) {
      return step([{ from, insert: "// ", to: from }], origin, name);
    }
    const written = text.slice(from, to);
    if (written.includes("*/")) {
      return refuse(
        `${chosenStep.call.name}() holds */, which would end its comment early: put it on a line of its own first.`
      );
    }
    return step([{ from, insert: `/* ${written} */`, to }], origin, name);
  };

  const turnOn: ScriptDocument["turnOn"] = (asked, origin = {}) => {
    const found = stepOf(asked);
    if (!found.ok) {
      return found;
    }
    const { step: chosenStep, text } = found;
    const { comment } = chosenStep;
    if (chosenStep.on || !comment) {
      return { ok: true };
    }
    const name = `Turn on ${chosenStep.call.name}`;
    if (text.startsWith("//", comment.from)) {
      const marks = text[comment.from + 2] === " " ? 3 : 2;
      return step(
        [{ from: comment.from, insert: "", to: comment.from + marks }],
        origin,
        name
      );
    }
    const inner = text.slice(comment.from + 2, comment.to - 2);
    return step(
      [
        {
          from: comment.from,
          insert: inner.replace(FIRST_SPACE, "").replace(LAST_SPACE, ""),
          to: comment.to,
        },
      ],
      origin,
      name
    );
  };

  const move: ScriptDocument["move"] = (asked, to, origin = {}) => {
    const found = stepOf(asked);
    if (!found.ok) {
      return found;
    }
    const { at, step: moved, steps, text } = found;
    const place = Number(to);
    const target = Number.isInteger(place) ? steps[place] : undefined;
    if (!target) {
      return refuse(`A step goes to a place from 0 to ${steps.length - 1}.`);
    }
    if (place === at) {
      return { ok: true };
    }
    const later = place > at;
    // Each step heard or not as it was: the steps heard counted again.
    const shown = shownIn(state, steps);
    const heard =
      shown === null
        ? undefined
        : shownFor(heardAfterMove(shown + 1, at, place) - 1, steps.length);
    const own = ownOf(moved);
    const there = ownOf(target);
    const name = `Move ${moved.call.name}`;
    if (ownsLine(text, own) && ownsLine(text, there)) {
      const line = text.slice(lineStart(text, own.from), lineEnd(text, own.to));
      const block = `\n${indentOf(text, there.from)}${line.trimStart()}`;
      const landing = later
        ? lineEnd(text, there.to)
        : Math.max(0, lineStart(text, there.from) - 1);
      return step(
        [
          { ...blockOf(text, moved), insert: "" },
          { from: landing, insert: block, to: landing },
        ],
        origin,
        name,
        {},
        heard
      );
    }
    const landing = later ? there.to : there.from;
    return step(
      [
        { ...own, insert: "" },
        { from: landing, insert: text.slice(own.from, own.to), to: landing },
      ],
      origin,
      name,
      {},
      heard
    );
  };

  const group: ScriptDocument["group"] = (first, last, name, origin = {}) => {
    const named = groupName(name);
    if (!named) {
      return refuse("A group's name is some text on one line.");
    }
    const from = stepOf(Math.min(Number(first), Number(last)));
    const to = stepOf(Math.max(Number(first), Number(last)));
    if (!(from.ok && to.ok)) {
      return from.ok ? to : from;
    }
    const { at: firstAt, steps, text } = from;
    const grouped = steps.slice(firstAt, to.at + 1);
    if (grouped.some((each) => each.group !== undefined)) {
      return refuse("A step is in one group at most.");
    }
    if (grouped.some((each) => !ownsLine(text, ownOf(each)))) {
      return refuse("The steps grouped each have a line of their own.");
    }
    const head = ownOf(from.step);
    const at = Math.max(0, lineStart(text, head.from) - 1);
    return step(
      [
        {
          from: at,
          insert: `\n${indentOf(text, head.from)}// ${named}`,
          to: at,
        },
        ...grouped.map((each) => {
          const line = lineStart(text, ownOf(each).from);
          return { from: line, insert: "  ", to: line };
        }),
      ],
      origin,
      `Group ${named}`
    );
  };

  const ungroup: ScriptDocument["ungroup"] = (asked, origin = {}) => {
    const found = groupOf(asked);
    if (!found.ok) {
      return found;
    }
    const { group: taken, sound, text } = found;
    const head = taken.place;
    const indent = indentOf(text, head.from).length;
    const changes: TextChange[] = [
      {
        from: Math.max(0, lineStart(text, head.from) - 1),
        insert: "",
        to: lineEnd(text, head.to),
      },
    ];
    for (const each of sound.chain.steps.slice(
      taken.steps[0],
      taken.steps[1] + 1
    )) {
      const line = lineStart(text, ownOf(each).from) + indent;
      const set = text.slice(line, line + 2) === "  " ? 2 : 0;
      changes.push({ from: line, insert: "", to: line + set });
    }
    return step(changes, origin, `Ungroup ${taken.name}`);
  };

  const renameGroup: ScriptDocument["renameGroup"] = (
    asked,
    name,
    origin = {}
  ) => {
    const found = groupOf(asked);
    if (!found.ok) {
      return found;
    }
    const named = groupName(name);
    if (!named) {
      return refuse("A group's name is some text on one line.");
    }
    return step(
      [{ ...found.group.place, insert: `// ${named}` }],
      origin,
      `Rename ${found.group.name}`
    );
  };

  const write: ScriptDocument["write"] = (text, origin = {}) => {
    if (typeof text !== "string") {
      return refuse("A script is some text: audio('take.wav').gain(-3).");
    }
    try {
      readScript(text);
    } catch (error) {
      return refuse(`The script does not read: ${(error as Error).message}.`);
    }
    return step(
      [{ from: 0, insert: text, to: state.text.length }],
      origin,
      "Write the script"
    );
  };

  const edit: ScriptDocument["edit"] = (sound) => {
    const reading = read();
    const sounds = reading.ok ? reading.script.sounds : [];
    const found =
      typeof sound === "string"
        ? sounds.findIndex((each) => each.name === sound)
        : Number(sound);
    if (!(Number.isInteger(found) && found >= 0 && found < sounds.length)) {
      return refuse(
        `No sound is ${JSON.stringify(sound)}: name one, or give its place from 0 to ${sounds.length - 1}.`
      );
    }
    const was = editedIn(sounds);
    chosen = typeof sound === "string" ? sound : found;
    // What reads the steps of the sound edited follows, all of them heard; no step of the history.
    if (found !== was) {
      const previous = state;
      state = withShown(state);
      document.history.replace(id, previous, state);
      for (const listener of listeners) {
        listener({
          gesture: false,
          previous,
          reason: "edit",
          source: "programmatic",
          type: "change",
          value: state,
        });
      }
    }
    return { edited: found, ok: true };
  };

  /** The step the sound is heard up to, as `shown` gives it. */
  const shownNow = () => {
    const found = editing();
    return found.ok ? shownIn(state, found.sound.chain.steps) : null;
  };

  const show: ScriptDocument["show"] = (asked, origin = {}) => {
    const found = editing();
    if (!found.ok) {
      return found;
    }
    const { steps } = found.sound.chain;
    const at = asked === null || asked === undefined ? null : Number(asked);
    if (
      at !== null &&
      !(Number.isInteger(at) && at >= -1 && at < Math.max(steps.length, 1))
    ) {
      return refuse(
        `A step shown is from -1, the sound it starts from, to ${steps.length - 1}, or null for all of it.`
      );
    }
    const next = at === null ? undefined : shownFor(at, steps.length);
    // The steps after it unheard, and dimmed where they show; no step of the history.
    if ((next ?? null) !== shownIn(state, steps)) {
      const previous = state;
      state = withShown(state, next);
      // The step the history holds this text at shows it too: undo comes back to it.
      document.history.replace(id, previous, state);
      for (const listener of listeners) {
        listener({
          gesture: false,
          previous,
          reason: "show",
          source: origin.source ?? "programmatic",
          type: "change",
          value: state,
        });
      }
    }
    return { ok: true, shown: next ?? null };
  };

  const edited = () => {
    const reading = read();
    return reading.ok ? editedIn(reading.script.sounds) : 0;
  };

  const actions: Record<
    string,
    (args: unknown[], origin: ChangeOrigin) => ModelCallResult
  > = {
    add: ([calls], origin) => add(calls, origin),
    edit: ([sound]) => edit(sound),
    group: ([first, last, name], origin) => group(first, last, name, origin),
    move: ([which, to], origin) => move(which, to, origin),
    remove: ([which], origin) => remove(which, origin),
    rename: ([which, name], origin) => renameGroup(which, name, origin),
    set: ([which, path, value], origin) =>
      setArgument(which, path, value, origin),
    show: ([which], origin) => show(which, origin),
    turnOff: ([which], origin) => turnOff(which, origin),
    turnOn: ([which], origin) => turnOn(which, origin),
    ungroup: ([which], origin) => ungroup(which, origin),
    write: ([text], origin) => write(text, origin),
  };

  const document: ScriptDocument = {
    add,
    addGroup,
    agent: {
      actions: Object.keys(actions),
      call: (action, args, origin) =>
        actions[action]?.(args, origin) ??
        refuse(`The script has no ${action}.`),
      component: "script",
      read: () => {
        const reading = read();
        if (!reading.ok) {
          return { at: reading.at, error: reading.error, text: state.text };
        }
        return {
          edited: editedIn(reading.script.sounds),
          sounds: reading.script.sounds.map((sound) => ({
            name: sound.name,
            steps: sound.chain.steps.map((each) => ({
              call: state.text.slice(each.place.from, each.place.to),
              on: each.on,
              ...(each.group === undefined
                ? {}
                : { group: sound.chain.groups[each.group]?.name }),
            })),
          })),
          shown: shownNow(),
          text: state.text,
        };
      },
    },
    begin: (origin = {}) => {
      if (gesture) {
        return false;
      }
      endTyping();
      gesture = { from: state, origin, selection: selection?.get() };
      return true;
    },
    cancel: () => putBack("cancel"),
    change: (changes, origin = {}) =>
      step(changes, origin, origin.reason ?? "Edit the script"),
    ...(confirm ? { confirm } : {}),
    edit,
    edited,
    end: () => {
      const open = gesture;
      if (!open || state === open.from) {
        gesture = null;
        return;
      }
      const { from } = open;
      if (state.text === from.text && state.shown === from.shown) {
        putBack(open.origin.reason ?? "drag");
        return;
      }
      gesture = null;
      for (const listener of listeners) {
        listener({
          previous: from,
          reason: open.origin.reason ?? "drag",
          source: open.origin.source ?? "programmatic",
          type: "commit",
          value: state,
        });
      }
    },
    endTyping,
    get: () => state,
    group,
    heard: () => {
      const cut = cutOf();
      return cut
        ? state.text.slice(0, cut.from) + state.text.slice(cut.to)
        : state.text;
    },
    history: createModelHistory(),
    id,
    label,
    move,
    read,
    remove,
    renameGroup,
    set: (value, origin = {}) => {
      if (!isState(value)) {
        return refuse("A state of the script is { text, name }.");
      }
      endTyping();
      const leaving = state;
      if (origin.reason === "undo") {
        afters.set(leaving, selection?.get());
      }
      put(value, origin, "set");
      if (origin.reason === "undo") {
        selection?.set(leaving.before);
      } else if (origin.reason === "redo" && afters.has(value)) {
        selection?.set(afters.get(value));
      }
      return { ok: true };
    },
    setArgument,
    show,
    shown: shownNow,
    steps: stepsNow,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    text: () => state.text,
    turnOff,
    turnOn,
    type: (text, origin = {}) => {
      if (text === state.text) {
        return;
      }
      // The step shown stays as typing goes, by its place.
      const shown = shownKept();
      const next: ScriptState = {
        before: typed ? state.before : selection?.get(),
        name: "Typing",
        ...(shown === undefined ? {} : { shown }),
        text,
      };
      if (typed) {
        document.history.join(() => put(next, origin, "typing"));
      } else {
        put(next, origin, "typing");
      }
      typed = true;
      clearTimeout(typing);
      typing = setTimeout(endTyping, TYPING_PAUSE);
    },
    ungroup,
    unheard: cutOf,
    write,
  };
  document.history.track(document);
  return document;
}

/**
 * What is wrong with a document's script, where it stands: where its reading
 * stops, and why; else each step of the chain edited that `refused`, the
 * engine's error, names (`audio.js has no fadeout().`, `denoise: needs the
 * noise…`), none where it names none.
 */
export function problemsOf(
  document: ScriptDocument,
  refused = ""
): ScriptProblem[] {
  const reading = document.read();
  const { length } = document.text();
  if (!reading.ok) {
    const from = Math.max(0, Math.min(reading.at, length - 1));
    return [{ from, message: reading.error, to: Math.min(length, from + 1) }];
  }
  return refused
    ? document
        .steps()
        .filter(
          ({ call, on }) =>
            on &&
            (refused.includes(`${call.name}(`) ||
              refused.startsWith(`${call.name}:`))
        )
        .map(({ place }) => ({
          from: place.from + 1,
          message: refused,
          to: place.to,
        }))
    : [];
}