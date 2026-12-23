import type { ParameterDescriptor } from "@/lib/engine/device";
import type { Scale } from "@/lib/engine/pitch";
import { noteName, parseNote } from "@/lib/engine/pitch";
import type { WarpMode } from "@/lib/engine/playback";
import { DEFAULT_TEMPO } from "@/lib/engine/time";
import { dragStep } from "../gesture";
import type { AgentFace, ModelCallResult, ModelChange, Source } from "../model";
import type { ChangeOrigin } from "../parameter";
import {
  beatsLong,
  LENGTH_TAKES,
  noteValueOf,
  type Places,
  POSITION_TAKES,
  placesOf,
  type Signature,
} from "../time";

import { followCrossfades, isCrossed, keptCrossfades } from "./crossfades";

const ACCENTS = /\p{Diacritic}/gu;
const DIGITS = /^\d+$/;
/** A note name as audio.js reads one: `C4`, `c#3`, `Bb2`. */
const NOTE_NAME = /^[A-Ga-g][#b]?-?\d+$/;
const fold = (text: string) =>
  text.normalize("NFD").replace(ACCENTS, "").trim().toLowerCase();
const AGENT_ITEMS = 50;

/** The MIDI pitch a note name or a number names, or `undefined`. */
function pitchOf(asked: unknown): number | undefined {
  if (typeof asked === "number") {
    return asked;
  }
  if (typeof asked !== "string") {
    return;
  }
  if (DIGITS.test(asked.trim())) {
    return Number(asked);
  }
  return NOTE_NAME.test(asked.trim()) ? parseNote(asked.trim()) : undefined;
}

/** What a clip is drawn in: a hue, the screen's own ink when it has none. */
export const CLIP_COLORS = [
  "red",
  "orange",
  "yellow",
  "green",
  "blue",
  "purple",
] as const;
export type ClipColor = (typeof CLIP_COLORS)[number];
/** A colour of the user's own, as a CSS hex such as `#3e63dd`. */
export type OwnColor = `#${string}`;

/** Each clip colour, light enough to read on a dark screen and dark enough on a light one. */
export const CLIP_HUES: Record<ClipColor, string> = {
  blue: "oklch(0.66 0.16 255)",
  green: "oklch(0.66 0.16 150)",
  orange: "oklch(0.7 0.16 55)",
  purple: "oklch(0.66 0.16 305)",
  red: "oklch(0.64 0.2 25)",
  yellow: "oklch(0.76 0.15 90)",
};

/** The CSS colour a clip or a track is drawn in: its hue's, or its own. */
export const hueOf = (color: ClipColor | OwnColor) =>
  color.startsWith("#") ? color : CLIP_HUES[color as ClipColor];

const OWN_COLOR = /^#[0-9a-f]{6}$/i;

/** Whether a clip or a track can wear `wanted`: one of the hues, or a colour of the user's own as a hex such as `#3e63dd`. */
export const wearable = (wanted: unknown): wanted is ClipColor | OwnColor =>
  typeof wanted === "string" &&
  (CLIP_COLORS.includes(wanted as ClipColor) || OWN_COLOR.test(wanted));

/**
 * The piece of a clip from `from` to `to`, two beats of the arrangement, its
 * source following the cut: a reversed one plays it from the other end. A fade
 * stays with the edge it is on; an edge the cut makes gets the fade `cut`
 * gives at its place, in beats, no longer than half the piece (CLP-006), and
 * none without it.
 */
export function pieceOf(
  item: Item,
  from: number,
  to: number,
  cut?: (at: number) => number
): Item {
  const end = item.start + item.length;
  const start = Math.max(from, item.start);
  const stop = Math.min(to, end);
  const length = stop - start;
  const made = (at: number) =>
    cut
      ? { [at === start ? "fadeIn" : "fadeOut"]: Math.min(cut(at), length / 2) }
      : {};
  const played = item.reversed ? end - stop : start - item.start;
  const { crossfade, ...rest } = item;
  return {
    ...rest,
    ...(crossfade && start === item.start && length >= crossfade
      ? { crossfade }
      : {}),
    ...(item.fadeIn
      ? { fadeIn: start > item.start ? 0 : Math.min(item.fadeIn, length) }
      : {}),
    ...(item.fadeOut
      ? { fadeOut: stop < end ? 0 : Math.min(item.fadeOut, length) }
      : {}),
    ...(start > item.start ? made(start) : {}),
    ...(stop < end ? made(stop) : {}),
    length,
    offset: (item.offset ?? 0) + played,
    start,
  };
}

/**
 * A track plays one clip at a time: each clip just placed (`placed`) wins,
 * and the clips it lands on are trimmed, split around it, or taken off,
 * their source following the cut. `named` names a new piece.
 */
export function resolveOverlaps(
  items: readonly Item[],
  placed: ReadonlySet<string>,
  named: () => string
): Item[] {
  let next = [...items];
  for (const id of placed) {
    const top = next.find((item) => item.id === id);
    if (!top) {
      continue;
    }
    const end = top.start + top.length;
    next = next.flatMap((item): Item[] => {
      const itemEnd = item.start + item.length;
      if (
        item.id === top.id ||
        item.lane !== top.lane ||
        isCrossed(item, top) ||
        isCrossed(top, item) ||
        itemEnd <= top.start ||
        item.start >= end
      ) {
        return [item];
      }
      const pieces: Item[] = [];
      if (item.start < top.start) {
        pieces.push(pieceOf(item, item.start, top.start));
      }
      if (itemEnd > end) {
        pieces.push({
          ...pieceOf(item, end, itemEnd),
          id: pieces.length > 0 ? named() : item.id,
        });
      }
      return pieces;
    });
  }
  return next.sort((a, b) => a.start - b.start || a.lane.localeCompare(b.lane));
}

/** What an agent's `add` or `remove` takes: one item, or a list of them. */
const listOf = (args: unknown[]): unknown[] =>
  Array.isArray(args[0]) ? args[0] : args;

/**
 * What a sequence holds: steps on rows, notes on pitches, automation points
 * on one lane, or clips on tracks. One model for all four.
 */
export type SequenceKind = "clips" | "notes" | "points" | "steps";

/** How a fade rises or falls: evenly, quick then slow, slow then quick, or eased at both ends. */
export type FadeShape = "fast" | "linear" | "slow" | "smooth";

const FADE_SHAPES: readonly string[] = ["fast", "linear", "slow", "smooth"];

/** One dated item. `lane` is a row's or a track's id, or a MIDI pitch for a note. */
export interface Item {
  /** How likely a note is to play each time it comes round, above 0 and up to 1: left out, it always plays. */
  chance?: number;
  /** The colour a clip is drawn in: one of the hues, or the user's own. */
  color?: ClipColor | OwnColor;
  /** Beats a clip shares with the one before it on its track, both fading over them. */
  crossfade?: number;
  /** How an automation point bends toward the next, from -1 to 1. */
  curve?: number;
  /** How far a note's velocity may stray each time it plays, up (positive) or down, as a share of the full range: left out, it never strays. */
  deviation?: number;
  /** A clip's fade in from its start, and fade out to its end, in beats. */
  fadeIn?: number;
  /** How a clip's fade in rises. @default "linear" */
  fadeInShape?: FadeShape;
  fadeOut?: number;
  /** How a clip's fade out falls. @default "linear" */
  fadeOutShape?: FadeShape;
  /** A clip's own gain, in dB: what it plays, that much louder or quieter. Left out, 0. */
  gain?: number;
  id: string;
  lane: string;
  /** Beats it lasts. */
  length: number;
  /**
   * The stretch of what a clip plays that it plays over and over past its
   * end, `[start, end]` in beats of its source: its `offset` then counts
   * through the turns, so a piece cut from it goes on where it was. `null`
   * switched off, where its kind would loop: a MIDI clip loops its whole
   * source unless it says otherwise.
   */
  loop?: readonly [number, number] | null;
  /** A clip or a note deactivated: it stays where it is and is not played. */
  muted?: boolean;
  /** A clip's name. */
  name?: string;
  /** Where in its source a clip begins, in beats: what trimming its start moves. */
  offset?: number;
  /** What a joined clip plays in its source's place, each from the source's start. */
  parts?: readonly Item[];
  /** A clip that plays its stretch of the source backwards. */
  reversed?: boolean;
  /** A clip of notes' scale, its root a pitch class from 0 (C): what its roll lights while it is shown. */
  scale?: Scale;
  /** What a clip plays, a recording or a file, which its pieces and copies keep: without one, its name says it. */
  source?: string;
  /** Beats from the start. */
  start: number;
  /** How far a clip of notes swings, 0 to 100: each note on an off-beat of `swingStep`, late by up to a third of a step. Left out, straight. */
  swing?: number;
  /** The steps a clip of notes swings by, in beats: 0.25, sixteenths, or 0.5, eighths. @default 0.25 */
  swingStep?: number;
  /** A clip of notes played that many semitones up (positive) or down: left out, as written. */
  transpose?: number;
  /** An automation point's value. */
  value?: number;
  /** How hard a step or a note plays, above 0 and up to 1. */
  velocity?: number;
  /** How a clip of sound plays at another tempo than its recording's: with its pitch moving with its speed (`repitch`, the default), in slices that keep its attacks (`beats`), or in grains that keep a held note (`tones`). */
  warp?: WarpMode;
}

/** A row of steps or a track of clips: the id its items hold, and the name a person and an agent use. */
export interface Lane {
  /** Not shown, as a track's take lanes are while they are hidden: its items stay, and it is named still. */
  hidden?: boolean;
  id: string;
  label: string;
  /** The lane an automation lane is under: its track's. */
  of?: string;
  /** What an automation lane's points are values of: they hold to its range, a switch's 0 and 1, a choice's indexes. */
  parameter?: ParameterDescriptor;
  /** For a row of steps: how many steps it plays, fewer than the sequence's. It loops at its own length, and a step past its end is refused. */
  steps?: number;
}

/** The values a lane's points take, from its parameter: a switch's 0 and 1, a choice's indexes; `undefined` without one. */
export function rangeOfParameter(
  parameter: ParameterDescriptor | undefined
): { max: number; min: number } | undefined {
  if (!parameter) {
    return;
  }
  if (parameter.kind === "toggle") {
    return { max: 1, min: 0 };
  }
  if (parameter.kind === "choice") {
    return { max: parameter.options.length - 1, min: 0 };
  }
  return { max: parameter.max, min: parameter.min };
}

export interface SequenceSpec {
  id: string;
  kind: SequenceKind;
  label: string;
  /** Rows of steps, tracks of clips or automation lanes, as they start. Notes have pitches; points without lanes one lane. */
  lanes?: readonly Lane[];
  /** Beats the sequence lasts. */
  length: number;
  /** For notes, the lowest and highest MIDI pitch; for points, the lowest and highest value. */
  range?: { max: number; min: number };
  /** How points' values spread up a view, as their parameter's do: a cutoff on `"log"`. @default "linear" */
  scale?: "db" | "linear" | "log";
  signature?: Signature;
  /** The grid an item starts on and lasts, in beats: 0.25 is a sixteenth. */
  step: number;
  /** The unit points' values are in, as their parameter's: `"Hz"`, `"dB"`. */
  unit?: string;
}

/** One change of a sequence: every verb is one or several of these, applied at once. */
export type Edit =
  | { item: Omit<Item, "id"> & { id?: string }; type: "add" }
  | { fields: Partial<Omit<Item, "id">>; id: string; type: "set" }
  | { id: string; type: "remove" };

/** What a guard is told of a batch of edits before it is applied, and how to refuse it. */
export interface SequenceDetails extends Required<ChangeOrigin> {
  /** Refuses the change, saying `why` to whoever asked for it. */
  cancel: (why?: string) => void;
  readonly canceled: boolean;
}

export interface Sequence {
  readonly agent: AgentFace;
  /** Starts a gesture: the edits until `end` are one commit, and one step of undo, as a drag is. Says whether it opened one: `false` when one was open. */
  begin: (origin?: ChangeOrigin) => boolean;
  /** Drops a gesture: the items back as they were before it, and no commit. */
  cancel: () => void;
  readonly confirm?: string;
  /** Applies several edits as one change, one commit and one step of undo. */
  edit: (edits: readonly Edit[], origin?: ChangeOrigin) => ModelCallResult;
  /** Ends a gesture, and commits it when the items changed. */
  end: () => void;
  get: () => readonly Item[];
  guard: (
    listener: (edits: readonly Edit[], details: SequenceDetails) => void
  ) => () => void;
  readonly id: string;
  readonly label: string;
  /** A lane as a person reads it: a row's name, `"C4"` for 60. */
  laneName: (lane: string) => string;
  /** The rows or tracks shown now, in order: the spec's, until `setLanes` gives others; with `hidden`, the hidden ones too, in their places. */
  lanes: (options?: { hidden?: boolean }) => readonly Lane[];
  /** Beats it lasts, now: its places' length, a meter's, else `spec.length`. */
  length: () => number;
  select: (ids: readonly string[], origin?: ChangeOrigin) => ModelCallResult;
  /** The ids selected now. */
  selection: () => readonly string[];
  /** Puts back a whole list of items, as undo does: they need not end before the length, which an undo puts back too. */
  set: (items: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Gives it other rows or tracks, renamed, moved, added, hidden or taken away, as the model of its tracks does: the items stay as they are, and a change is told, not committed. */
  setLanes: (lanes: readonly Lane[], origin?: ChangeOrigin) => void;
  readonly spec: SequenceSpec;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
}

/** What an agent gives a note besides: its chance (1, always, clears it), its deviation (0, none, clears it), and whether it is active. */
function noteFieldsOf(asked: Record<string, unknown>): Partial<Item> {
  const { active, chance, deviation } = asked;
  return {
    ...(typeof chance === "number"
      ? { chance: chance >= 1 ? undefined : Math.max(0, chance) }
      : {}),
    ...(typeof deviation === "number"
      ? {
          deviation:
            deviation === 0 ? undefined : Math.max(-1, Math.min(1, deviation)),
        }
      : {}),
    ...(typeof active === "boolean"
      ? { muted: active ? undefined : true }
      : {}),
  };
}

/**
 * A sequence: dated items on lanes, steps, notes, automation points or clips,
 * with no framework and no DOM. A step grid, a piano roll, an automation lane,
 * an arrangement and an agent all change it through the same verbs, each a
 * batch of edits that makes one commit, in bars, note values and lane names.
 */
export function createSequence(
  spec: SequenceSpec,
  options: {
    confirm?: string;
    items?: readonly Item[];
    /** What tells it its places' length may have changed, as a meter's `subscribe` does: the change is told to its listeners, so a step grid draws its steps again. */
    lengthChanges?: (listener: () => void) => () => void;
    /** What an item an edit adds becomes: a clip of sound laid down gets the fades of its edges (CLP-006). A list put in place (`set`), an undo's, is kept as it is. */
    laid?: (
      item: Omit<Item, "id"> & { id?: string }
    ) => Omit<Item, "id"> & { id?: string };
    /** What names a place in bars: a meter's, through its changes. */
    places?: Places;
  } = {}
): Sequence {
  const signature = spec.signature ?? DEFAULT_TEMPO;
  const places = options.places ?? placesOf(signature);
  const lengthNow = () => places.length?.() ?? spec.length;
  let items: readonly Item[] = options.items ?? [];
  /** Every lane, the hidden ones in their places, and the ones shown. */
  let lanes: readonly Lane[] = spec.lanes ?? [];
  let lanesShown = lanes.filter((lane) => !lane.hidden);
  let selection: readonly string[] = [];
  let gesture:
    | {
        origin: Required<ChangeOrigin>;
        start: readonly Item[];
        touched: Set<string>;
      }
    | undefined;
  const pieceId = () => {
    made += 1;
    return `n${made}`;
  };
  /** The ids an edit places: what it adds and what it moves or resizes. */
  const placedBy = (edits: readonly Edit[], added: readonly string[]) =>
    new Set([
      ...added,
      ...edits.flatMap((each) =>
        each.type === "set" &&
        ("start" in each.fields ||
          "length" in each.fields ||
          "lane" in each.fields)
          ? [each.id]
          : []
      ),
    ]);
  let made = items.length;
  const listeners = new Set<(change: ModelChange) => void>();
  // A length that follows the places' (a meter's) is told as it changes, the items as they are, so a grid draws its steps again.
  let lengthKnown = lengthNow();
  options.lengthChanges?.(() => {
    const now = lengthNow();
    if (now === lengthKnown) {
      return;
    }
    lengthKnown = now;
    for (const listener of listeners) {
      listener({
        gesture: false,
        previous: items,
        reason: "length",
        source: "programmatic",
        type: "change",
        value: items,
      });
    }
  });
  const guards = new Set<
    (edits: readonly Edit[], details: SequenceDetails) => void
  >();

  const laneName = (lane: string) => {
    if (spec.kind === "notes") {
      return noteName(Number(lane));
    }
    return lanes.find((each) => each.id === lane)?.label ?? lane;
  };

  /** The lane a text or a number names, as the sequence stores it. */
  const laneOf = (asked: unknown): string | undefined => {
    if (spec.kind === "points" && lanes.length === 0) {
      return asked === undefined || asked === "" ? "" : undefined;
    }
    if (spec.kind === "notes") {
      const pitch = pitchOf(asked);
      const { max = 127, min = 0 } = spec.range ?? {};
      return pitch !== undefined && pitch >= min && pitch <= max
        ? String(pitch)
        : undefined;
    }
    if (typeof asked !== "string") {
      return;
    }
    const wanted = fold(asked);
    return lanes.find(
      (lane) => fold(lane.id) === wanted || fold(lane.label) === wanted
    )?.id;
  };

  const lanesTake = () => {
    if (spec.kind === "notes") {
      const { max = 127, min = 0 } = spec.range ?? {};
      return `a note from ${noteName(min)} to ${noteName(max)}, such as "C4"`;
    }
    if (spec.kind === "points" && lanes.length === 0) {
      return "no lane";
    }
    return `one of ${lanes.map((lane) => lane.label).join(", ")}`;
  };

  /** The problem with an item, or `undefined` when it fits the sequence; `held` holds it before the end too. */
  const problemOf = (
    item: Omit<Item, "id">,
    held = true
  ): string | undefined => {
    if (
      item.start < 0 ||
      (held && item.start + item.length > lengthNow() + 1e-9)
    ) {
      return `${places.nameOf(item.start)} for ${noteValueOf(item.length, signature)} is outside the sequence, which ends at ${places.nameOf(lengthNow())}.`;
    }
    const steps = item.start / spec.step;
    // A clip is recorded and cut anywhere, a note drawn on a triplet or with the snap off, a point of automation put anywhere: the grid pulls them, and holds nothing.
    const anywhere =
      spec.kind === "clips" ||
      spec.kind === "notes" ||
      (spec.kind === "points" && lanes.length > 0);
    if (!anywhere && Math.abs(steps - Math.round(steps)) > 1e-9) {
      return `${places.nameOf(item.start)} is not on the grid of ${noteValueOf(spec.step, signature)}.`;
    }
    const row =
      spec.kind === "steps"
        ? lanes.find((each) => each.id === item.lane)
        : undefined;
    // Put back whole, as an undo does, a step may lie past its row's end: the row's length comes back with it.
    if (held && row?.steps !== undefined && steps >= row.steps - 1e-9) {
      return `${places.nameOf(item.start)} is past the end of ${row.label}, which plays ${row.steps} steps.`;
    }
    if (
      item.velocity !== undefined &&
      !(item.velocity > 0 && item.velocity <= 1)
    ) {
      return `Velocity is how hard, above 0 and up to 1. ${item.velocity} is not.`;
    }
    return valueProblem(item);
  };

  /** The problem with a point's value: out of its lane's range, or the spec's. */
  const valueProblem = (item: Omit<Item, "id">): string | undefined => {
    const range =
      spec.kind === "points"
        ? (rangeOfParameter(
            lanes.find((each) => each.id === item.lane)?.parameter
          ) ?? spec.range)
        : undefined;
    if (
      range &&
      item.value !== undefined &&
      (item.value < range.min - 1e-9 || item.value > range.max + 1e-9)
    ) {
      return `A point's value goes from ${range.min} to ${range.max}. ${item.value} is not.`;
    }
  };

  /** The items after `edits`, or why they can't be applied; `held` holds them before the end. */
  const after = (
    edits: readonly Edit[],
    held = true
  ): { error: string } | { added: string[]; next: Item[] } => {
    const next = [...items];
    const added: string[] = [];
    for (const edit of edits) {
      if (edit.type === "add") {
        made += 1;
        const item = { ...edit.item, id: edit.item.id ?? `n${made}` };
        const problem = problemOf(item, held);
        if (problem) {
          return { error: problem };
        }
        next.push(item);
        added.push(item.id);
        continue;
      }
      const index = next.findIndex((each) => each.id === edit.id);
      if (index < 0) {
        return {
          error: `No item "${edit.id}" in ${spec.label}. Read the sequence for the ids it has.`,
        };
      }
      if (edit.type === "remove") {
        next.splice(index, 1);
        continue;
      }
      const item = { ...(next[index] as Item), ...edit.fields };
      const problem = problemOf(item, held);
      if (problem) {
        return { error: problem };
      }
      next[index] = item;
    }
    next.sort((a, b) => a.start - b.start || a.lane.localeCompare(b.lane));
    return { added, next };
  };

  const emit = (previous: readonly Item[], origin: Required<ChangeOrigin>) => {
    const change = { ...origin, previous, value: items };
    for (const listener of listeners) {
      listener({ ...change, gesture: gesture !== undefined, type: "change" });
      if (!gesture) {
        listener({ ...change, type: "commit" });
      }
    }
  };

  /** The clips once some were placed: crossfades follow, and what lies under is cut, at the end of a gesture when there is one. */
  const placedOver = (
    previous: readonly Item[],
    next: readonly Item[],
    placed: ReadonlySet<string>
  ) => {
    const followed = followCrossfades(previous, next);
    if (gesture) {
      for (const id of placed) {
        gesture.touched.add(id);
      }
      return followed;
    }
    return keptCrossfades(resolveOverlaps(followed, placed, pieceId));
  };

  const apply = (
    edits: readonly Edit[],
    origin: ChangeOrigin,
    held: boolean
  ): ModelCallResult => {
    const full = {
      reason: origin.reason ?? "edit",
      source: origin.source ?? ("programmatic" as Source),
    };
    const result = after(edits, held);
    if ("error" in result) {
      return { error: result.error, ok: false };
    }
    let canceled = false;
    let why: string | undefined;
    const details: SequenceDetails = {
      ...full,
      cancel: (said) => {
        canceled = true;
        why ??= said;
      },
      get canceled() {
        return canceled;
      },
    };
    for (const listener of guards) {
      listener(edits, details);
    }
    if (canceled) {
      return {
        error: `The change was refused: ${why ?? `${spec.label} stays as it was.`}`,
        ok: false,
      };
    }
    const previous = items;
    items =
      spec.kind === "clips"
        ? placedOver(previous, result.next, placedBy(edits, result.added))
        : result.next;
    const known = new Set(items.map((item) => item.id));
    selection = selection.filter((id) => known.has(id));
    emit(previous, full);
    return result.added.length > 0
      ? { added: result.added, count: items.length, ok: true }
      : { count: items.length, ok: true };
  };
  const { laid } = options;
  const edit = (edits: readonly Edit[], origin: ChangeOrigin = {}) =>
    apply(
      laid
        ? edits.map((each) =>
            each.type === "add" ? { item: laid(each.item), type: "add" } : each
          )
        : edits,
      origin,
      true
    );

  /** What a clip says of itself when it is not as it came: its colour, that it is silent, backwards or joined. */
  const dressOf = (item: Item) => ({
    ...(item.color ? { color: item.color } : {}),
    ...(item.crossfade
      ? { crossfade: noteValueOf(item.crossfade, signature) }
      : {}),
    ...(item.muted ? { active: false } : {}),
    ...(item.reversed ? { reversed: true } : {}),
    ...(item.parts ? { joined: item.parts.length } : {}),
  });

  /** Where an item is, as an agent reads it: its lane, but for points on one lane, and its length, but for points. */
  const placeOf = (item: Item) => {
    if (spec.kind !== "points") {
      return {
        lane: laneName(item.lane),
        length: noteValueOf(item.length, signature),
      };
    }
    return lanes.length > 0 ? { lane: laneName(item.lane) } : {};
  };

  /** An item as an agent reads it, in bars, note values and lane names. */
  const describe = (item: Item) => ({
    id: item.id,
    ...placeOf(item),
    start: places.nameOf(item.start),
    ...(item.curve === undefined ? {} : { curve: item.curve }),
    ...(item.fadeIn ? { fadeIn: noteValueOf(item.fadeIn, signature) } : {}),
    ...(item.fadeOut ? { fadeOut: noteValueOf(item.fadeOut, signature) } : {}),
    ...(item.fadeInShape ? { fadeInShape: item.fadeInShape } : {}),
    ...(item.fadeOutShape ? { fadeOutShape: item.fadeOutShape } : {}),
    ...(item.velocity === undefined ? {} : { velocity: item.velocity }),
    ...(item.chance === undefined ? {} : { chance: item.chance }),
    ...(item.deviation === undefined ? {} : { deviation: item.deviation }),
    ...(item.value === undefined ? {} : { value: item.value }),
    ...(item.name === undefined ? {} : { name: item.name }),
    ...dressOf(item),
  });

  /** An item an agent names: by id, or by `{ lane, at }`. */
  const find = (asked: unknown): Item | undefined => {
    if (typeof asked === "string") {
      return items.find((item) => item.id === asked);
    }
    if (asked && typeof asked === "object") {
      const { at, lane } = asked as { at?: unknown; lane?: unknown };
      const where = places.parse(at);
      const row = laneOf(lane);
      return items.find(
        (item) =>
          item.lane === row &&
          where !== undefined &&
          Math.abs(item.start - where) < 1e-9
      );
    }
  };

  const notFound = (asked: unknown): ModelCallResult => ({
    error: `No item ${JSON.stringify(asked)} in ${spec.label}: name one by its id, or by { lane, at }.`,
    ok: false,
  });

  /** What an agent's `add` asks for, read into an item, or why it can't be. */
  const itemFrom = (
    asked: Record<string, unknown>
  ): { error: string } | { item: Omit<Item, "id"> } => {
    const lane = laneOf(asked.lane);
    if (lane === undefined) {
      return { error: (laneError(asked.lane) as { error: string }).error };
    }
    const start = places.parse(asked.at ?? asked.start);
    if (start === undefined) {
      return {
        error: `${POSITION_TAKES} ${JSON.stringify(asked.at ?? asked.start)} is not.`,
      };
    }
    let length: number | undefined = 0;
    if (spec.kind !== "points") {
      length =
        asked.length === undefined
          ? spec.step
          : beatsLong(asked.length, signature);
    }
    if (length === undefined) {
      return {
        error: `${LENGTH_TAKES} ${JSON.stringify(asked.length)} is not.`,
      };
    }
    return { item: { lane, length, start, ...contentOf(asked) } };
  };

  /** The fields of an item its kind has: a velocity, a value or a name. */
  const contentOf = (asked: Record<string, unknown>): Partial<Item> => {
    if (spec.kind === "points") {
      return { value: typeof asked.value === "number" ? asked.value : 0 };
    }
    if (spec.kind === "clips") {
      return { name: typeof asked.name === "string" ? asked.name : "Clip" };
    }
    return {
      velocity: typeof asked.velocity === "number" ? asked.velocity : 0.8,
      ...(spec.kind === "notes" ? noteFieldsOf(asked) : {}),
    };
  };

  const laneError = (asked: unknown): ModelCallResult => ({
    error: `${spec.label} takes ${lanesTake()} as its lane. ${JSON.stringify(asked)} is not.`,
    ok: false,
  });

  /** The ids of the items an agent names, or the first it names that isn't there. */
  const idsOf = (
    asked: unknown[]
  ): { ids: string[] } | { missing: unknown } => {
    const ids: string[] = [];
    for (const each of asked) {
      const item = find(each);
      if (!item) {
        return { missing: each };
      }
      ids.push(item.id);
    }
    return { ids };
  };

  /** Where `move` takes an item: a new place, a new lane, or both; anything but an object, neither. */
  const movedTo = (
    asked: unknown
  ): { error: ModelCallResult } | { fields: Partial<Item> } => {
    const to = (
      typeof asked === "object" && asked !== null ? asked : {}
    ) as Record<string, unknown>;
    const fields: Partial<Item> = {};
    if (to.at !== undefined) {
      const start = places.parse(to.at);
      if (start === undefined) {
        return {
          error: {
            error: `${POSITION_TAKES} ${JSON.stringify(to.at)} is not.`,
            ok: false,
          },
        };
      }
      fields.start = start;
    }
    if (to.lane !== undefined) {
      const lane = laneOf(to.lane);
      if (lane === undefined) {
        return { error: laneError(to.lane) };
      }
      fields.lane = lane;
    }
    return { fields };
  };

  type Verb = (args: unknown[], origin: ChangeOrigin) => ModelCallResult;
  /** A verb on one item an agent names first. */
  const onItem =
    (
      verb: (
        item: Item,
        args: unknown[],
        origin: ChangeOrigin
      ) => ModelCallResult
    ): Verb =>
    (args, origin) => {
      const item = find(args[0]);
      return item ? verb(item, args, origin) : notFound(args[0]);
    };

  const verbs: Record<string, Verb> = {
    add: (args, origin) => {
      const edits: Edit[] = [];
      for (const each of listOf(args)) {
        const read = itemFrom((each ?? {}) as Record<string, unknown>);
        if ("error" in read) {
          return { error: read.error, ok: false };
        }
        edits.push({ item: read.item, type: "add" });
      }
      return edit(edits, origin);
    },
    move: onItem((item, args, origin) => {
      const moved = movedTo(args[1]);
      return "error" in moved
        ? moved.error
        : edit([{ fields: moved.fields, id: item.id, type: "set" }], origin);
    }),
    remove: (args, origin) => {
      const named = idsOf(listOf(args));
      return "missing" in named
        ? notFound(named.missing)
        : edit(
            named.ids.map((id) => ({ id, type: "remove" as const })),
            origin
          );
    },
    resize: onItem((item, args, origin) => {
      const length = beatsLong(args[1], signature);
      return length === undefined
        ? {
            error: `${LENGTH_TAKES} ${JSON.stringify(args[1])} is not.`,
            ok: false,
          }
        : edit([{ fields: { length }, id: item.id, type: "set" }], origin);
    }),
    select: (args, origin) => {
      const named = idsOf(listOf(args));
      return "missing" in named
        ? notFound(named.missing)
        : select(named.ids, origin);
    },
    split: onItem((item, args, origin) => {
      const at = places.parse(args[1]);
      if (
        at === undefined ||
        at <= item.start ||
        at >= item.start + item.length
      ) {
        return {
          error: `split takes a position inside the item, between ${places.nameOf(item.start)} and ${places.nameOf(item.start + item.length)}. ${JSON.stringify(args[1])} is not.`,
          ok: false,
        };
      }
      const { id: _, ...rest } = pieceOf(item, at, item.start + item.length);
      return edit(
        [
          { fields: pieceOf(item, item.start, at), id: item.id, type: "set" },
          { item: rest, type: "add" },
        ],
        origin
      );
    }),
    set: onItem((item, args, origin) => {
      const fields = (args[1] ?? {}) as Record<string, unknown>;
      const allowed = Object.fromEntries(
        (
          [
            "velocity",
            "value",
            "name",
            "curve",
            "fadeIn",
            "fadeOut",
            "fadeInShape",
            "fadeOutShape",
          ] as const
        )
          .filter((key) => fields[key] !== undefined)
          .filter(
            (key) =>
              !key.endsWith("Shape") ||
              FADE_SHAPES.includes(String(fields[key]))
          )
          .map((key) => [key, fields[key]])
      ) as Partial<Item>;
      return edit(
        [
          {
            fields: {
              ...allowed,
              ...(spec.kind === "notes" ? noteFieldsOf(fields) : {}),
            },
            id: item.id,
            type: "set",
          },
        ],
        origin
      );
    }),
  };

  const call = (
    action: string,
    args: unknown[],
    origin: ChangeOrigin
  ): ModelCallResult => (verbs[action] ?? verbs.set)(args, origin);

  const select = (
    ids: readonly string[],
    origin: ChangeOrigin = {}
  ): ModelCallResult => {
    const known = new Set(items.map((item) => item.id));
    const unknown = ids.find((id) => !known.has(id));
    if (unknown) {
      return notFound(unknown);
    }
    selection = [...ids];
    const full = {
      reason: origin.reason ?? "select",
      source: origin.source ?? ("programmatic" as Source),
    };
    for (const listener of listeners) {
      listener({
        ...full,
        gesture: false,
        previous: items,
        type: "change",
        value: items,
      });
    }
    return { ok: true, selected: selection.length };
  };

  const read = () => {
    const shown = items.slice(0, AGENT_ITEMS).map(describe);
    return {
      count: items.length,
      grid: noteValueOf(spec.step, signature),
      items: shown,
      kind: spec.kind,
      length: places.nameOf(lengthNow()),
      // A person's drag holds them: what an agent changes meanwhile goes into it.
      ...(gesture ? { gesture: gesture.origin.reason } : {}),
      ...(spec.lanes ? { lanes: lanes.map((lane) => lane.label) } : {}),
      ...(items.length > AGENT_ITEMS
        ? { more: items.length - AGENT_ITEMS }
        : {}),
      selection: [...selection],
    };
  };

  return {
    agent: {
      actions: ["add", "move", "resize", "split", "remove", "set", "select"],
      call,
      component: "sequence",
      read,
    },
    begin: (origin = {}) => {
      if (gesture) {
        return false;
      }
      gesture = {
        origin: {
          reason: origin.reason ?? "drag",
          source: origin.source ?? "programmatic",
        },
        start: items,
        touched: new Set(),
      };
      return true;
    },
    cancel: () => {
      const ended = gesture;
      gesture = undefined;
      if (!ended || ended.start === items) {
        return;
      }
      const previous = items;
      items = ended.start;
      for (const listener of listeners) {
        listener({
          ...ended.origin,
          gesture: false,
          previous,
          reason: "cancel",
          type: "change",
          value: items,
        });
      }
    },
    confirm: options.confirm,
    edit,
    end: () => {
      const ended = gesture;
      gesture = undefined;
      if (ended && spec.kind === "clips" && ended.touched.size > 0) {
        items = keptCrossfades(resolveOverlaps(items, ended.touched, pieceId));
      }
      if (ended && ended.start !== items) {
        const change = { ...ended.origin, previous: ended.start, value: items };
        for (const listener of listeners) {
          listener({ ...change, type: "commit" });
        }
      }
    },
    get: () => items,
    guard: (listener) => {
      guards.add(listener);
      return () => guards.delete(listener);
    },
    id: spec.id,
    label: spec.label,
    laneName,
    lanes: (asked) => (asked?.hidden ? lanes : lanesShown),
    length: lengthNow,
    select,
    selection: () => selection,
    set: (next, origin = {}) => {
      if (!Array.isArray(next)) {
        return { error: "set takes a list of items.", ok: false };
      }
      const previous = items;
      const edits: Edit[] = [
        ...previous.map((item) => ({ id: item.id, type: "remove" as const })),
        ...(next as Item[]).map((item) => ({ item, type: "add" as const })),
      ];
      return apply(edits, { reason: "set", ...origin }, false);
    },
    setLanes: (next, origin = {}) => {
      lanes = next;
      lanesShown = next.filter((lane) => !lane.hidden);
      for (const listener of listeners) {
        listener({
          gesture: false,
          previous: items,
          reason: origin.reason ?? "lanes",
          source: origin.source ?? "programmatic",
          type: "change",
          value: items,
        });
      }
    },
    spec,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** A step sequence as a step grid takes it: a row per lane, a cell per step. */
export interface StepGrid {
  pattern: boolean[][];
  rows: string[];
  velocities: number[][];
}

/** Each lane's step at `index`, from the items: the grid a Sequencer shows, a row per lane there is now. */
export function stepGridOf(sequence: Sequence): StepGrid {
  const lanes = sequence.lanes();
  const { step } = sequence.spec;
  const steps = Math.round(sequence.length() / step);
  // A row plays its own steps, fewer than the sequence's: it is as long as it plays.
  const own = (lane: Lane) =>
    Math.max(1, Math.min(steps, Math.round(lane.steps ?? steps)));
  const pattern = lanes.map((lane) =>
    new Array<boolean>(own(lane)).fill(false)
  );
  const velocities = lanes.map((lane) =>
    new Array<number>(own(lane)).fill(0.8)
  );
  for (const item of sequence.get()) {
    const row = lanes.findIndex((lane) => lane.id === item.lane);
    const at = Math.round(item.start / step);
    if (row >= 0 && at < (pattern[row]?.length ?? 0)) {
      (pattern[row] as boolean[])[at] = true;
      (velocities[row] as number[])[at] = item.velocity ?? 0.8;
    }
  }
  return { pattern, rows: lanes.map((lane) => lane.label), velocities };
}

/**
 * The steps a sequence of steps plays over its length: a row shorter than the
 * sequence plays its steps again from its own end, so it loops at its own
 * length and starts again with the sequence. Each copy keeps its step's
 * fields, its id the step's and its turn (`"n3@2"`); a step past its row's end
 * is not played.
 */
export function unfoldSteps(
  sequence: Pick<Sequence, "get" | "lanes" | "length" | "spec">
): Item[] {
  const { step } = sequence.spec;
  const total = sequence.length();
  const loops = new Map(
    sequence
      .lanes()
      .flatMap((lane) =>
        lane.steps === undefined ? [] : [[lane.id, lane.steps * step] as const]
      )
  );
  return sequence.get().flatMap((item) => {
    const loop = loops.get(item.lane);
    if (loop === undefined || loop <= 0 || loop >= total - 1e-9) {
      return [item];
    }
    if (item.start >= loop - 1e-9) {
      return [];
    }
    const copies: Item[] = [item];
    for (
      let turn = 1, start = item.start + loop;
      start < total - 1e-9;
      turn += 1, start += loop
    ) {
      copies.push({ ...item, id: `${item.id}@${turn}`, start });
    }
    return copies;
  });
}

/** The edits that take the sequence to `pattern`, a row per lane there is now: a step on is an item, a step off none. */
export function stepEdits(
  sequence: Sequence,
  pattern: readonly (readonly boolean[])[],
  velocities?: readonly (readonly number[])[]
): Edit[] {
  const lanes = sequence.lanes();
  const { step } = sequence.spec;
  const edits: Edit[] = [];
  const items = sequence.get();
  lanes.forEach((lane, row) => {
    (pattern[row] ?? []).forEach((on, at) => {
      const start = at * step;
      const item = items.find(
        (each) => each.lane === lane.id && Math.abs(each.start - start) < 1e-9
      );
      const velocity = velocities?.[row]?.[at];
      if (on && !item) {
        edits.push({
          item: {
            lane: lane.id,
            length: step,
            start,
            velocity: velocity ?? 0.8,
          },
          type: "add",
        });
      } else if (!on && item) {
        edits.push({ id: item.id, type: "remove" });
      } else if (
        on &&
        item &&
        velocity !== undefined &&
        velocity !== item.velocity
      ) {
        edits.push({ fields: { velocity }, id: item.id, type: "set" });
      }
    });
  });
  return edits;
}

/** The reasons of a step grid's stroke: a press, the paint it goes on into, a drag across the velocities. */
const STROKES = new Set(["drag", "paint", "press"]);

/**
 * What a step grid's change does to a step sequence: a press and the paint
 * it goes on into, or a drag across a row's velocities, go on as one gesture,
 * which the grid's commit ends (`sequence.end()`), so a stroke is one commit
 * and one step of undo; a step refused closes the gesture it opened
 * (`dragStep`); any other change, a key, a paste or a reset, is one at once.
 * Without `velocities`, the steps keep theirs.
 */
export function stepChange(
  sequence: Sequence,
  pattern: readonly (readonly boolean[])[],
  velocities: readonly (readonly number[])[] | undefined,
  origin: ChangeOrigin
): ModelCallResult {
  const edit = () =>
    sequence.edit(stepEdits(sequence, pattern, velocities), origin);
  return STROKES.has(origin.reason ?? "")
    ? dragStep(sequence, origin, edit)
    : edit();
}

/** An item a view asks for: one of the sequence's, by its id, or a new one, without. */
export type Wanted = Omit<Item, "id"> & { id?: string };

const SAME_FIELDS = [
  "curve",
  "fadeIn",
  "fadeInShape",
  "fadeOut",
  "fadeOutShape",
  "lane",
  "length",
  "name",
  "offset",
  "start",
  "value",
  "velocity",
] as const;

/** What a note holds besides: how likely it plays, how far its velocity strays, whether it is deactivated. */
const NOTE_FIELDS = [...SAME_FIELDS, "chance", "deviation", "muted"] as const;

/** The edits that take the sequence to `wanted`: what is gone removed, what is new added, what moved set. */
export function itemEdits(
  sequence: Sequence,
  wanted: readonly Wanted[],
  fields: readonly (keyof Omit<Item, "id">)[] = SAME_FIELDS
): Edit[] {
  const items = new Map(sequence.get().map((item) => [item.id, item]));
  const kept = new Set<string>();
  const edits: Edit[] = [];
  for (const each of wanted) {
    const item = each.id === undefined ? undefined : items.get(each.id);
    if (!item) {
      edits.push({ item: each, type: "add" });
      continue;
    }
    kept.add(item.id);
    const changed = Object.fromEntries(
      fields
        .filter((key) => each[key] !== item[key])
        .map((key) => [key, each[key]])
    ) as Partial<Item>;
    if (Object.keys(changed).length > 0) {
      edits.push({ fields: changed, id: item.id, type: "set" });
    }
  }
  for (const id of items.keys()) {
    if (!kept.has(id)) {
      edits.push({ id, type: "remove" });
    }
  }
  return edits;
}

/** A note as a piano roll holds it. */
export interface RollNote {
  /** How likely it plays each time it comes round, 0 to 1; left out, always. */
  chance?: number;
  /** How far its velocity may stray each time it plays, as a share of the range; left out, none. */
  deviation?: number;
  /** A piano roll's note id, a string or a number: the sequence keeps it as text. */
  id: number | string;
  length: number;
  /** Deactivated: it stays on the roll and does not play. */
  muted?: boolean;
  pitch: number;
  start: number;
  /** How hard, 0 to 1; a piano roll leaves it out for full. */
  velocity?: number;
}

/** The notes of a note sequence, as a piano roll takes them: in beats, by MIDI pitch. */
export function rollNotesOf(sequence: Sequence): RollNote[] {
  return sequence.get().map((item) => ({
    id: item.id,
    length: item.length,
    pitch: Number(item.lane),
    start: item.start,
    velocity: item.velocity ?? 0.8,
    ...(item.chance === undefined ? {} : { chance: item.chance }),
    ...(item.deviation === undefined ? {} : { deviation: item.deviation }),
    ...(item.muted ? { muted: true } : {}),
  }));
}

/**
 * What a piano roll's change does to a note sequence: a drag or a draw goes on
 * as one gesture, which the roll's commit ends (`sequence.end()`), so it is one
 * commit and one step of undo; a step refused closes the gesture it opened
 * (`dragStep`); a drag given up (`"cancel"`) puts the notes back as they were
 * before it, nothing committed; any other change is one at once.
 */
export function rollChange(
  sequence: Sequence,
  notes: readonly RollNote[],
  origin: ChangeOrigin
): ModelCallResult {
  if (origin.reason === "cancel") {
    sequence.cancel();
    return { ok: true };
  }
  const edit = () => sequence.edit(rollEdits(sequence, notes), origin);
  return origin.reason === "drag" || origin.reason === "draw"
    ? dragStep(sequence, origin, edit)
    : edit();
}

/** The edits that take a note sequence to the notes a piano roll reports. */
export function rollEdits(
  sequence: Sequence,
  notes: readonly RollNote[]
): Edit[] {
  return itemEdits(
    sequence,
    notes.map((note) => ({
      id: String(note.id),
      lane: String(note.pitch),
      length: note.length,
      start: note.start,
      velocity: note.velocity ?? 1,
      // Kept only where they differ from what a note does unsaid: always played, never straying, active.
      chance:
        note.chance === undefined || note.chance >= 1 ? undefined : note.chance,
      deviation: note.deviation ? note.deviation : undefined,
      muted: note.muted ? true : undefined,
    })),
    NOTE_FIELDS
  );
}

/** A clip as a timeline holds it: where it is, how long, where in its source it begins. */
export interface TimelineClipValue {
  fadeIn: number;
  fadeInShape?: FadeShape;
  fadeOut: number;
  fadeOutShape?: FadeShape;
  length: number;
  offset: number;
  start: number;
}

const clipFrom = (item: Item) => ({
  color: item.color,
  id: item.id,
  muted: item.muted === true,
  name: item.name ?? "Clip",
  reversed: item.reversed === true,
  value: {
    fadeIn: item.fadeIn ?? 0,
    ...(item.fadeInShape ? { fadeInShape: item.fadeInShape } : {}),
    fadeOut: item.fadeOut ?? 0,
    ...(item.fadeOutShape ? { fadeOutShape: item.fadeOutShape } : {}),
    length: item.length,
    offset: item.offset ?? 0,
    start: item.start,
  } satisfies TimelineClipValue,
});

const drawn = new WeakMap<Item, ReturnType<typeof clipFrom>>();

/** The clip an item is: the same one while the item is, so a view renders the clips that changed and no other. */
function clipOf(item: Item) {
  let clip = drawn.get(item);
  if (!clip) {
    clip = clipFrom(item);
    drawn.set(item, clip);
  }
  return clip;
}

/** A clip sequence's tracks and their clips, as a timeline draws them. */
export function tracksOf(sequence: Sequence) {
  const items = sequence.get();
  return sequence.lanes().map((lane) => ({
    clips: items.filter((item) => item.lane === lane.id).map(clipOf),
    id: lane.id,
    label: lane.label,
  }));
}

/** The edit a clip's new place asks for: its start, its length and its offset. */
export function clipEdits(
  sequence: Sequence,
  id: string,
  value: Partial<TimelineClipValue> & { lane?: string }
): Edit[] {
  const item = sequence.get().find((each) => each.id === id);
  if (!item) {
    return [];
  }
  const length = value.length ?? item.length;
  // Reversed, its source is read from its end: the end trimmed is what moves in it, not the start.
  const offset =
    item.reversed && length !== item.length
      ? Math.max(
          0,
          (item.offset ?? 0) +
            (value.start === undefined || value.start === item.start
              ? item.length - length
              : 0)
        )
      : (value.offset ?? item.offset);
  return itemEdits(
    sequence,
    sequence.get().map((each) =>
      each.id === id
        ? {
            ...each,
            fadeIn: value.fadeIn ?? each.fadeIn,
            fadeInShape: value.fadeInShape ?? each.fadeInShape,
            fadeOut: value.fadeOut ?? each.fadeOut,
            fadeOutShape: value.fadeOutShape ?? each.fadeOutShape,
            lane: value.lane ?? each.lane,
            length: value.length ?? each.length,
            offset,
            start: value.start ?? each.start,
          }
        : each
    )
  );
}

/** What a sequence has selected, from the first selected item's start to the last one's end, or `null`. */
export function selectionOf(
  sequence: Pick<Sequence, "get" | "selection">
): readonly [number, number] | null {
  const chosen = new Set(sequence.selection());
  let from = Number.POSITIVE_INFINITY;
  let to = Number.NEGATIVE_INFINITY;
  for (const item of sequence.get()) {
    if (chosen.has(item.id)) {
      from = Math.min(from, item.start);
      to = Math.max(to, item.start + item.length);
    }
  }
  return to > from ? [from, to] : null;
}