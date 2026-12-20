import { parseNote, rollScale } from "@/lib/engine/pitch";
import { DEFAULT_TEMPO } from "@/lib/engine/time";
import {
  chopNotes,
  deleteTime,
  duplicateAfter,
  duplicateTime,
  findNotes,
  fitNotesToScale,
  humanizeNotes,
  insertTime,
  invertNotes,
  joinNotes,
  legatoNotes,
  moveNotes,
  type Note,
  type NoteId,
  type NoteQuery,
  quantizeNotes,
  type RollBounds,
  rampVelocity,
  reverseNotes,
  selectionSpan,
  setChance,
  splitNotes,
  stepNotes,
  stretchNotes,
  toggleMuted,
} from "@/components/audio-ui/piano-roll/edits";
import type { RollScale } from "@/components/audio-ui/piano-roll/rows";
import type { TimeAxis } from "../axis";
import type { GridModel } from "../grid";
import type { AgentFace, ModelCallResult, ModelChange, Source } from "../model";
import type { ChangeOrigin } from "../parameter";
import { rollEdits, rollNotesOf, type Sequence } from "../sequence";
import { beatsLong, noteValueOf, type Places } from "../time";
import { type NoteTools, scaleNameOf } from "./tools";

/** The notes a command takes: those named, by id, one or a list; none named, those selected, else every note. */
type Asked = unknown;

export interface NoteCommands {
  /** Plays notes again (`true`), or keeps them silent where they are (`false`); none given, the other one, as `0` does. */
  activate: (
    on?: boolean,
    notes?: Asked,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  readonly agent: AgentFace;
  /** Sets how likely the notes play each time round, from 0 to 1: 1 always, 0.5 every other time on average. */
  chance: (
    value: unknown,
    notes?: Asked,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Chops each note into `parts` notes of the same length, a step long at least: a held note becomes a repeated one. @default 2 */
  chop: (
    parts?: unknown,
    notes?: Asked,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /**
   * Takes a stretch of time out of the notes, two places in bars of the
   * source, else the time the notes named or selected cover: the notes inside
   * it go, those after it move back by its length.
   */
  deleteTime: (
    span?: unknown,
    notes?: Asked,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Copies the notes right after themselves, one selection's length on, and selects the copies. */
  duplicate: (notes?: Asked, origin?: ChangeOrigin) => ModelCallResult;
  /** Repeats a stretch of time right after itself, as `deleteTime` takes one, and selects the copies. */
  duplicateTime: (
    span?: unknown,
    notes?: Asked,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /**
   * Selects the notes that match every condition asked: `pitch` (`"C"`, `"F#"`,
   * a list), `velocity`, `length` and `chance` (a value or `[from, to]`),
   * `active`, `scale` (`"in"` or `"out"` of the scale lit, else the last one),
   * `every` (`2` for every other one), `invert`.
   */
  find: (query: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Moves the notes out of the scale lit, else the last one lit, to the nearest pitch in it. */
  fit: (notes?: Asked, origin?: ChangeOrigin) => ModelCallResult;
  /** Loosens the notes as a player would: each start by up to `timing` either way (a 64th), each velocity by up to `velocity` (0.1). */
  humanize: (
    amount?: unknown,
    notes?: Asked,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  readonly id: string;
  /** Opens silence as long as a stretch of time where it starts, as `deleteTime` takes one: the notes from there on move later. */
  insertTime: (
    span?: unknown,
    notes?: Asked,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Turns the notes upside down: the highest becomes the lowest. */
  invert: (notes?: Asked, origin?: ChangeOrigin) => ModelCallResult;
  /** Joins the notes that share a pitch into one, from the earliest start to the latest end. */
  join: (notes?: Asked, origin?: ChangeOrigin) => ModelCallResult;
  readonly label: string;
  /** Has each note end where the next starts; the last ones reach where the clip loops, else where its source ends. */
  legato: (notes?: Asked, origin?: ChangeOrigin) => ModelCallResult;
  /** Moves the notes `count` octaves up, down for a negative count, together: none leaves the roll. */
  octave: (
    count: unknown,
    notes?: Asked,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Puts the notes' starts on the grid shown, the snap on or off: their lengths stay. */
  quantize: (notes?: Asked, origin?: ChangeOrigin) => ModelCallResult;
  /** Sets the velocities along a line, from `from` on the earliest note to `to` on the latest; left out, each end's own. */
  ramp: (
    from?: unknown,
    to?: unknown,
    notes?: Asked,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Plays the notes backwards: each lands where it would end, mirrored across their span. */
  reverse: (notes?: Asked, origin?: ChangeOrigin) => ModelCallResult;
  /** Splits the notes that hold a place in bars of the source, else the transport's place in it. */
  split: (
    at?: unknown,
    notes?: Asked,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Moves the notes `steps` steps up, down for a negative count: steps of the scale lit, a note out of it going to the next pitch in it, else semitones. */
  step: (
    steps: unknown,
    notes?: Asked,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Makes the notes `factor` times as long from where the earliest starts: 2 plays them at half the speed. */
  stretch: (
    factor: unknown,
    notes?: Asked,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
}

/** The quietest a command leaves a note: a ramp or a humanize can reach 0, which the notes take for no velocity. */
const QUIETEST = 1 / 127;
/** What a humanize moves, unless asked: a start by up to a 64th either way, a velocity by up to a tenth. */
const HUMANIZE = { timing: 0.0625, velocity: 0.1 };
/** A pitch class by its name, with no octave: `C`, `F#`, `Bb`. */
const PITCH_CLASS = /^[a-g][#b]?$/i;
const SPAN_TAKES =
  'A stretch of time is two places in bars of the clip\'s source, as ["2.1", "3.1"].';

/** A pitch class asked for, by name or from 0 (C) to 11; `undefined` when it is none. */
function pitchClassAsked(asked: unknown): number | undefined {
  if (typeof asked === "number") {
    return Number.isInteger(asked) && asked >= 0 && asked < 12
      ? asked
      : undefined;
  }
  const name = typeof asked === "string" ? asked.trim() : "";
  return PITCH_CLASS.test(name) ? parseNote(`${name}4`) % 12 : undefined;
}

/** A range asked for, `[from, to]` or one value, each read by `read`; `undefined` when it is none. */
function rangeAsked(
  asked: unknown,
  read: (each: unknown) => number | undefined
): readonly [number, number] | undefined {
  const [from, to] = (Array.isArray(asked) ? asked : [asked, asked]).map(read);
  return from === undefined || to === undefined || to < from
    ? undefined
    : [from, to];
}

const level = (asked: unknown) =>
  typeof asked === "number" && asked >= 0 && asked <= 1 ? asked : undefined;

const FIND_TAKES =
  'Find takes what the notes match: { pitch: "C" or a list, velocity, length, chance (a value or [from, to]), active, scale: "in" or "out", every: 2, invert }.';

/** How each condition a find asks for goes into its query, `scale` the one lit or last lit: `false` when its value is not one. */
const FIND_READS: Record<
  string,
  (value: unknown, query: NoteQuery, scale: RollScale) => boolean
> = {
  active: (value, query) => {
    query.muted = value === false;
    return typeof value === "boolean";
  },
  chance: (value, query) => {
    query.chance = rangeAsked(value, level);
    return query.chance !== undefined;
  },
  every: (value, query) => {
    const fine =
      typeof value === "number" && Number.isInteger(value) && value > 0;
    if (fine) {
      query.every = { count: value, offset: 0 };
    }
    return fine;
  },
  invert: (value, query) => {
    query.invert = value === true;
    return typeof value === "boolean";
  },
  length: (value, query) => {
    query.length = rangeAsked(value, (each) => beatsLong(each, DEFAULT_TEMPO));
    return query.length !== undefined;
  },
  pitch: (value, query) => {
    const classes = [value].flat().map(pitchClassAsked);
    const fine = classes.length > 0 && !classes.includes(undefined);
    if (fine) {
      query.pitchClasses = classes as number[];
    }
    return fine;
  },
  scale: (value, query, scale) => {
    query.scale = { scale, within: value === "in" };
    return value === "in" || value === "out";
  },
  velocity: (value, query) => {
    query.velocity = rangeAsked(value, level);
    return query.velocity !== undefined;
  },
};

/** How far a humanize moves the notes, each one left out its own; `undefined` when it is not an amount. */
function amountOf(asked: unknown) {
  if (asked === undefined) {
    return HUMANIZE;
  }
  if (typeof asked !== "object" || asked === null) {
    return;
  }
  const { timing, velocity } = asked as Record<string, unknown>;
  let by: number | undefined = HUMANIZE.timing;
  if (timing !== undefined) {
    by = timing === 0 ? 0 : beatsLong(timing, DEFAULT_TEMPO);
  }
  const spread = velocity === undefined ? HUMANIZE.velocity : level(velocity);
  return by === undefined || spread === undefined
    ? undefined
    : { timing: by, velocity: spread };
}

/**
 * The commands of the clip view's notes, with no framework and no DOM: what
 * its Notes menu does in every view, and an agent asks for. Each takes the
 * notes named, else the notes selected, else every note, and is one step of
 * undo, written to the clip's source as an edit of the roll is.
 */
export function createNoteCommands(options: {
  /** The notes' time axis: quantize puts them on its grid. */
  axis: TimeAxis;
  /** Where the notes' last ones reach for a legato, in beats of the source: where the clip loops, else where its source ends. */
  end: () => number;
  /** The grid over `axis`, as its menu names it. */
  grid: GridModel;
  id?: string;
  label?: string;
  notes: Sequence;
  /** Places in bars of the notes' source. */
  places: Places;
  /** Where the transport is in the notes' source, in beats: where a split cuts with no place asked. */
  position: () => number;
  /** A humanize's chance, 0 to 1. @default Math.random */
  random?: () => number;
  /** Why the notes take no command now, such as no MIDI clip shown; nothing when they do. */
  refusal?: () => string | undefined;
  /** The scale a step moves the notes along, the one lit, and the one a fit moves them into, else the last one lit. */
  tools: Pick<NoteTools, "get" | "lastScale">;
}): NoteCommands {
  const { axis, notes, places } = options;
  const random = options.random ?? Math.random;
  const { step } = notes.spec;
  const range = notes.spec.range ?? { max: 127, min: 0 };
  const bounds = (): RollBounds => ({
    duration: notes.length(),
    maxPitch: range.max,
    minLength: step,
    minPitch: range.min,
  });
  const refuse = (error: string): ModelCallResult => ({ error, ok: false });

  /** The grid's step, the snap on or off: a quantize is asked for. Never finer than the notes' step while it follows the zoom. */
  const quantum = () => {
    const { division, triplet } = axis.grid();
    const { grid } = axis.state();
    return division === "adaptive" && !triplet ? Math.max(step, grid) : grid;
  };
  const quantumName = () => {
    const by = quantum();
    return by === axis.state().grid
      ? options.grid.stepName()
      : noteValueOf(by, DEFAULT_TEMPO);
  };

  /** Ids no note has, as the roll makes them. */
  const idsFrom = () => {
    const taken = new Set(notes.get().map((item) => item.id));
    let made = 0;
    return (): NoteId => {
      let id = `note-${made}`;
      while (taken.has(id)) {
        made += 1;
        id = `note-${made}`;
      }
      taken.add(id);
      return id;
    };
  };

  /** The notes asked for, and whether they are the selection; or why there are none. */
  const chosen = (
    asked: Asked
  ): { error: string } | { ids: Set<NoteId>; selected: boolean } => {
    const why = options.refusal?.();
    if (why) {
      return { error: why };
    }
    const items = notes.get();
    if (asked !== undefined) {
      const ids = new Set<NoteId>();
      for (const each of [asked].flat()) {
        const item = items.find((one) => one.id === String(each));
        if (!item) {
          return { error: `No note is ${JSON.stringify(each)}.` };
        }
        ids.add(item.id);
      }
      return ids.size > 0
        ? { ids, selected: false }
        : { error: "Name the notes by their ids." };
    }
    const held = notes.selection();
    if (held.length > 0) {
      return { ids: new Set(held), selected: true };
    }
    return items.length > 0
      ? { ids: new Set(items.map((item) => item.id)), selected: false }
      : { error: "The clip has no notes." };
  };

  /** Writes `next` as one step, then selects `select` when given: nothing changed, nothing written. */
  const write = (
    command: string,
    next: readonly Note[],
    origin: ChangeOrigin,
    select?: readonly NoteId[]
  ): ModelCallResult => {
    const source = origin.source ?? ("programmatic" as Source);
    const edits = rollEdits(
      notes,
      next.map((note) =>
        note.velocity !== undefined && note.velocity < QUIETEST
          ? { ...note, velocity: QUIETEST }
          : note
      )
    );
    if (edits.length === 0) {
      return { changed: 0, ok: true };
    }
    const result = notes.edit(edits, { reason: command, source });
    if (!result.ok) {
      return result;
    }
    if (select) {
      const known = new Set(notes.get().map((item) => item.id));
      notes.select(
        select.map(String).filter((id) => known.has(id)),
        { reason: command, source }
      );
    }
    return { changed: edits.length, ok: true };
  };

  /** A command on the notes asked for: `how` gives the notes it leaves, and those to select, or why it does nothing. */
  const run = (
    command: string,
    asked: Asked,
    origin: ChangeOrigin,
    how: (
      all: Note[],
      ids: Set<NoteId>,
      selected: boolean
    ) => Note[] | string | { notes: Note[]; select?: readonly NoteId[] }
  ): ModelCallResult => {
    const found = chosen(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    const made = how(rollNotesOf(notes), found.ids, found.selected);
    if (typeof made === "string") {
      return refuse(made);
    }
    return Array.isArray(made)
      ? write(command, made, origin)
      : write(command, made.notes, origin, made.select);
  };

  /** The notes asked for and the pieces cut from them, while the selection was asked for: the selection holds the same notes. */
  const piecesOf = (
    ids: ReadonlySet<NoteId>,
    added: readonly NoteId[],
    selected: boolean
  ) => (selected ? [...ids, ...added] : undefined);

  /** The stretch of time asked for: two places, else the time the notes named or selected cover. */
  const spanAsked = (
    span: unknown,
    asked: Asked
  ): { error: string } | { from: number; to: number } => {
    const why = options.refusal?.();
    if (why) {
      return { error: why };
    }
    if (span !== undefined && span !== null) {
      const pair = Array.isArray(span) ? span.map(places.parse) : [];
      const [from, to] = pair;
      return pair.length === 2 &&
        from !== undefined &&
        to !== undefined &&
        to > from
        ? { from, to }
        : { error: `${SPAN_TAKES} ${JSON.stringify(span)} is not.` };
    }
    if (asked === undefined && notes.selection().length === 0) {
      return {
        error: `Select notes, or give a stretch of time. ${SPAN_TAKES}`,
      };
    }
    const found = chosen(asked);
    if ("error" in found) {
      return found;
    }
    const covered = selectionSpan(rollNotesOf(notes), found.ids);
    return covered
      ? { from: covered.start, to: covered.end }
      : { error: "The notes cover no time." };
  };

  /** A command on a stretch of time: `how` gives the notes it leaves, and the copies to select. */
  const onTime = (
    command: string,
    span: unknown,
    asked: Asked,
    origin: ChangeOrigin,
    how: (
      all: Note[],
      from: number,
      to: number
    ) => Note[] | { added: NoteId[]; notes: Note[] }
  ): ModelCallResult => {
    const found = spanAsked(span, asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    const made = how(rollNotesOf(notes), found.from, found.to);
    return Array.isArray(made)
      ? write(command, made, origin)
      : write(command, made.notes, origin, made.added);
  };

  const quantize: NoteCommands["quantize"] = (asked, origin = {}) =>
    run("quantize", asked, origin, (all, ids) => {
      const by = quantum();
      return quantizeNotes(
        all,
        ids,
        (start) => Math.round(start / by) * by,
        bounds()
      );
    });

  const duplicate: NoteCommands["duplicate"] = (asked, origin = {}) =>
    run("duplicate", asked, origin, (all, ids) => {
      const made = duplicateAfter(all, ids, idsFrom(), bounds());
      return made
        ? { notes: made.notes, select: made.copies }
        : "The clip has no room after the notes for their copies.";
    });

  const legato: NoteCommands["legato"] = (asked, origin = {}) =>
    run("legato", asked, origin, (all, ids) =>
      legatoNotes(all, ids, step, options.end())
    );

  const reverse: NoteCommands["reverse"] = (asked, origin = {}) =>
    run("reverse", asked, origin, reverseNotes);

  const invert: NoteCommands["invert"] = (asked, origin = {}) =>
    run("invert", asked, origin, invertNotes);

  const join: NoteCommands["join"] = (asked, origin = {}) =>
    run("join", asked, origin, joinNotes);

  const split: NoteCommands["split"] = (at, asked, origin = {}) => {
    const where = at === undefined ? options.position() : places.parse(at);
    if (where === undefined) {
      return refuse(
        `Split takes a place in bars of the clip's source, as "1.3". ${JSON.stringify(at)} is not.`
      );
    }
    return run("split", asked, origin, (all, ids, selected) => {
      const made = splitNotes(all, ids, where, idsFrom());
      return made.added.length > 0
        ? { notes: made.notes, select: piecesOf(ids, made.added, selected) }
        : `No note holds ${places.nameOf(where)}.`;
    });
  };

  const chop: NoteCommands["chop"] = (parts, asked, origin = {}) => {
    const count = parts === undefined ? 2 : parts;
    if (!(typeof count === "number" && Number.isInteger(count) && count > 1)) {
      return refuse(
        `Chop takes how many parts, 2 or more. ${JSON.stringify(parts)} is not.`
      );
    }
    return run("chop", asked, origin, (all, ids, selected) => {
      const made = chopNotes(all, ids, count, idsFrom(), step);
      return made.added.length > 0
        ? { notes: made.notes, select: piecesOf(ids, made.added, selected) }
        : `No note is long enough to chop: a part is ${noteValueOf(step, DEFAULT_TEMPO)} at least.`;
    });
  };

  const stretch: NoteCommands["stretch"] = (factor, asked, origin = {}) =>
    typeof factor === "number" && Number.isFinite(factor) && factor > 0
      ? run("stretch", asked, origin, (all, ids) =>
          stretchNotes(all, ids, factor, bounds())
        )
      : refuse(
          `Stretch takes a factor above 0: 2 plays the notes at half the speed. ${JSON.stringify(factor)} is not.`
        );

  const fitScale: NoteCommands["fit"] = (asked, origin = {}) =>
    run("fit", asked, origin, (all, ids) =>
      fitNotesToScale(all, ids, rollScale(options.tools.lastScale()), bounds())
    );

  const stepBy: NoteCommands["step"] = (steps, asked, origin = {}) => {
    if (typeof steps !== "number" || !Number.isInteger(steps) || steps === 0) {
      return refuse(
        `Step takes a whole number of steps, up or down (-1). ${JSON.stringify(steps)} is not.`
      );
    }
    const lit = options.tools.get().scale;
    return run("step", asked, origin, (all, ids) =>
      stepNotes(all, ids, steps, lit ? rollScale(lit) : null, bounds())
    );
  };

  const octave: NoteCommands["octave"] = (count, asked, origin = {}) =>
    typeof count === "number" && Number.isInteger(count) && count !== 0
      ? run("octave", asked, origin, (all, ids) =>
          moveNotes(all, ids, 0, count * 12, bounds())
        )
      : refuse(
          `Octave takes a whole number of octaves, up or down (-1). ${JSON.stringify(count)} is not.`
        );

  const humanize: NoteCommands["humanize"] = (amount, asked, origin = {}) => {
    const given = amountOf(amount);
    return given
      ? run("humanize", asked, origin, (all, ids) =>
          humanizeNotes(all, ids, given, bounds(), random)
        )
      : refuse(
          `Humanize takes how far a start moves either way, as "1/64", and a velocity, from 0 to 1: { timing, velocity }. ${JSON.stringify(amount)} is not.`
        );
  };

  const ramp: NoteCommands["ramp"] = (from, to, asked, origin = {}) => {
    const [low, high] = [from, to].map((each) =>
      each === undefined ? undefined : level(each)
    );
    if (
      (from !== undefined && low === undefined) ||
      (to !== undefined && high === undefined)
    ) {
      return refuse(
        `Ramp takes two velocities, from 0 to 1. ${JSON.stringify([from, to])} is not.`
      );
    }
    return run("ramp", asked, origin, (all, ids) => {
      const ordered = all
        .filter((note) => ids.has(note.id))
        .sort((a, b) => a.start - b.start);
      const first = ordered[0]?.velocity ?? 1;
      const last = ordered.at(-1)?.velocity ?? 1;
      return rampVelocity(all, ids, low ?? first, high ?? last);
    });
  };

  const activate: NoteCommands["activate"] = (on, asked, origin = {}) =>
    run(on === false ? "deactivate" : "activate", asked, origin, (all, ids) =>
      on === undefined
        ? toggleMuted(all, ids)
        : all.map((note) => (ids.has(note.id) ? { ...note, muted: !on } : note))
    );

  const chance: NoteCommands["chance"] = (value, asked, origin = {}) => {
    const likely = level(value);
    return likely === undefined
      ? refuse(
          `Chance is how likely a note plays, from 0 to 1. ${JSON.stringify(value)} is not.`
        )
      : run("chance", asked, origin, (all, ids) => setChance(all, ids, likely));
  };

  const removeTime: NoteCommands["deleteTime"] = (span, asked, origin = {}) =>
    onTime("deleteTime", span, asked, origin, deleteTime);

  const openTime: NoteCommands["insertTime"] = (span, asked, origin = {}) =>
    onTime("insertTime", span, asked, origin, (all, from, to) =>
      insertTime(all, from, to - from, idsFrom(), notes.length())
    );

  const repeatTime: NoteCommands["duplicateTime"] = (
    span,
    asked,
    origin = {}
  ) =>
    onTime("duplicateTime", span, asked, origin, (all, from, to) =>
      duplicateTime(all, from, to, idsFrom(), notes.length())
    );

  /** What `find` looks for, read from what an agent or a menu asks; or what it takes. */
  const queryOf = (asked: unknown): NoteQuery | string => {
    if (typeof asked !== "object" || asked === null || Array.isArray(asked)) {
      return `${FIND_TAKES} ${JSON.stringify(asked)} is not.`;
    }
    const query: NoteQuery = {};
    const scale = rollScale(options.tools.lastScale());
    for (const [key, value] of Object.entries(asked)) {
      if (value !== undefined && !FIND_READS[key]?.(value, query, scale)) {
        return `${FIND_TAKES} ${key} ${JSON.stringify(value)} is not.`;
      }
    }
    return query;
  };

  const find: NoteCommands["find"] = (asked, origin = {}) => {
    const why = options.refusal?.();
    if (why) {
      return refuse(why);
    }
    const query = queryOf(asked);
    if (typeof query === "string") {
      return refuse(query);
    }
    const found = findNotes(rollNotesOf(notes), query);
    if (found.length === 0) {
      return refuse("No note matches.");
    }
    const selected = notes.select(found.map(String), {
      reason: "find",
      source: origin.source ?? ("programmatic" as Source),
    });
    return selected.ok ? { ok: true, selected: found.length } : selected;
  };

  const read = () => {
    const selected = notes.selection().length;
    return {
      // None named, a command takes the notes selected, else every note.
      count: selected > 0 ? selected : notes.get().length,
      notes: selected > 0 ? "selected" : "all",
      // What quantize puts the starts on, where split cuts, what fit moves the notes into.
      grid: quantumName(),
      position: places.nameOf(options.position()),
      scale: scaleNameOf(options.tools.lastScale()),
    };
  };

  return {
    activate,
    agent: {
      actions: [
        "quantize",
        "duplicate",
        "legato",
        "reverse",
        "invert",
        "join",
        "split",
        "chop",
        "stretch",
        "step",
        "octave",
        "fit",
        "humanize",
        "ramp",
        "activate",
        "deactivate",
        "chance",
        "deleteTime",
        "insertTime",
        "duplicateTime",
        "find",
      ],
      call: (action, args, origin) => {
        switch (action) {
          case "quantize":
            return quantize(args[0], origin);
          case "duplicate":
            return duplicate(args[0], origin);
          case "legato":
            return legato(args[0], origin);
          case "reverse":
            return reverse(args[0], origin);
          case "invert":
            return invert(args[0], origin);
          case "join":
            return join(args[0], origin);
          case "step":
            return stepBy(args[0], args[1], origin);
          case "octave":
            return octave(args[0], args[1], origin);
          case "fit":
            return fitScale(args[0], origin);
          case "split":
            return split(args[0], args[1], origin);
          case "chop":
            return chop(args[0], args[1], origin);
          case "stretch":
            return stretch(args[0], args[1], origin);
          case "humanize":
            return humanize(args[0], args[1], origin);
          case "ramp":
            return ramp(args[0], args[1], args[2], origin);
          case "activate":
          case "deactivate":
            return activate(action === "activate", args[0], origin);
          case "chance":
            return chance(args[0], args[1], origin);
          case "deleteTime":
            return removeTime(args[0], args[1], origin);
          case "insertTime":
            return openTime(args[0], args[1], origin);
          case "duplicateTime":
            return repeatTime(args[0], args[1], origin);
          case "find":
            return find(args[0], origin);
          default:
            return refuse(`The notes' commands have no ${action}.`);
        }
      },
      component: "note-commands",
      read,
    },
    chance,
    chop,
    deleteTime: removeTime,
    duplicate,
    duplicateTime: repeatTime,
    find,
    fit: fitScale,
    humanize,
    id: options.id ?? "note-commands",
    insertTime: openTime,
    invert,
    join,
    label: options.label ?? "Note commands",
    legato,
    octave,
    quantize,
    ramp,
    reverse,
    split,
    step: stepBy,
    stretch,
    // What it changes is the notes'.
    subscribe: notes.subscribe,
  };
}