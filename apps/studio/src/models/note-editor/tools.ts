import type { RollScale } from "@/components/audio-ui/piano-roll/core";
import {
  noteName,
  rollScale,
  SCALES,
  type Scale,
  type ScaleName,
} from "@/lib/engine/pitch";
import type {
  AgentFace,
  ModelCallResult,
  ModelChange,
  Source,
} from "@/models/model";
import type { ChangeOrigin } from "@/models/parameter";

/** What a press on the notes does: selects, a drag drawing a marquee; or draws a note, a drag painting notes along the time. */
export type NoteMode = "draw" | "select";
/** A lane under the notes: their velocities, or their chances. */
export type NoteLane = "chance" | "velocity";

/** The lanes under the notes, in the order they are drawn. */
export const NOTE_LANES: readonly NoteLane[] = ["velocity", "chance"];

/** The pitch classes, 0 (C) to 11 (B), by name. */
export const SCALE_ROOTS = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
] as const;

/** The scales a roll lights, as the engine names them. */
export const SCALE_NAMES = Object.keys(SCALES) as ScaleName[];

/** A scale as a person reads it: `"C major"`, `"F# harmonic minor"`. */
export const scaleNameOf = ({ name, root }: Scale) =>
  `${SCALE_ROOTS[root] ?? "C"} ${name.replaceAll("-", " ")}`;

export interface NoteToolsState {
  /** Only the rows that hold notes, and with a scale lit, the scale's too. */
  fold: boolean;
  /** The lanes shown under the notes, velocities first. */
  lanes: readonly NoteLane[];
  mode: NoteMode;
  /** Whether a key or a note pressed, drawn or moved on the roll sounds through the instrument of the clip's track. */
  preview: boolean;
  /** The scale lit on the rows: none while `null`. */
  scale: Scale | null;
}

/** What a piano roll is given for the tools. */
export interface RollTools {
  drawStyle: "paint";
  folded: boolean | "scale";
  mode: NoteMode;
  scale: RollScale | null;
}

export interface NoteTools {
  readonly agent: AgentFace;
  /** Folds the rows to those that hold notes, with a scale lit to the scale's too, or shows them all; none given, the other way. */
  fold: (on?: boolean, origin?: ChangeOrigin) => ModelCallResult;
  get: () => NoteToolsState;
  readonly id: string;
  readonly label: string;
  /** Shows a lane under the notes or hides it, `"velocity"` or `"chance"`; `on` left out, the other way. */
  lane: (lane: unknown, on?: boolean, origin?: ChangeOrigin) => ModelCallResult;
  /** The scale lit, else the last one lit, else C major: what lighting the scale again lights. */
  lastScale: () => Scale;
  /** Draws or selects, `"draw"` or `"select"`; none given, the other one, as `B` does. */
  mode: (asked?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Sounds what a press plays on the roll, or keeps it silent; none given, the other way. */
  preview: (on?: boolean, origin?: ChangeOrigin) => ModelCallResult;
  /** What a piano roll is given: its mode, a drag that paints in draw mode, its rows folded and the scale lit. The same object until a tool changes. */
  roll: () => RollTools;
  /**
   * Lights a scale on the rows, `"D dorian"` or `{ name: "dorian", root: 2 }`,
   * or none (`null`, `"none"`, `false`); `true` lights the last one again.
   */
  scale: (asked: unknown, origin?: ChangeOrigin) => ModelCallResult;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
}

/** A root and a scale's name, as a person writes them: `"Eb major"`, `"f# harmonic minor"`. */
const SCALE_WRITTEN = /^([a-g])([#b]?)\s+(.+)$/i;
/** Where the natural notes fall, from C. */
const NATURALS: Record<string, number> = {
  a: 9,
  b: 11,
  c: 0,
  d: 2,
  e: 4,
  f: 5,
  g: 7,
};
const SPACES = /[\s_]+/g;
const OFF = new Set(["", "none", "off"]);
const C_MAJOR: Scale = { name: "major", root: 0 };

/** A scale asked for, by name or as one; `undefined` when it is none. */
function scaleAsked(asked: unknown): Scale | undefined {
  if (typeof asked === "object" && asked !== null) {
    const { name, root } = asked as Partial<Scale>;
    return typeof name === "string" &&
      name in SCALES &&
      typeof root === "number" &&
      Number.isInteger(root) &&
      root >= 0 &&
      root < 12
      ? { name, root }
      : undefined;
  }
  const written = SCALE_WRITTEN.exec(String(asked).trim());
  if (!written) {
    return;
  }
  const [, letter = "", accidental = "", named = ""] = written;
  const name = named.trim().toLowerCase().replace(SPACES, "-");
  if (!(name in SCALES)) {
    return;
  }
  const shift = { "#": 1, b: -1 }[accidental.toLowerCase()] ?? 0;
  const natural = NATURALS[letter.toLowerCase()] ?? 0;
  return { name: name as ScaleName, root: (natural + shift + 12) % 12 };
}

/**
 * The tools of the clip view's notes, with no framework and no DOM: draw or
 * select, the rows folded, the scale lit on them, the lanes shown under them,
 * and whether a press on the roll sounds.
 * What its bar switches in every view, and an agent reads and switches. Not
 * steps of the history: they change what is shown and how a press edits,
 * never the notes.
 */
export function createNoteTools(
  options: {
    id?: string;
    label?: string;
    /** The pitches its preview sounds now, which it reads by name. */
    sounding?: () => readonly number[];
  } = {}
): NoteTools {
  const listeners = new Set<(change: ModelChange) => void>();
  let state: NoteToolsState = {
    fold: false,
    lanes: ["velocity"],
    mode: "select",
    preview: true,
    scale: null,
  };
  let last: Scale = C_MAJOR;
  const rollOf = (now: NoteToolsState): RollTools => ({
    drawStyle: "paint",
    folded: now.fold && now.scale ? "scale" : now.fold,
    mode: now.mode,
    scale: now.scale ? rollScale(now.scale) : null,
  });
  let roll = rollOf(state);

  const read = () => {
    const sounding = options.sounding?.() ?? [];
    return {
      fold: state.fold,
      lanes: [...state.lanes],
      mode: state.mode,
      preview: state.preview,
      scale: state.scale ? scaleNameOf(state.scale) : null,
      ...(sounding.length > 0
        ? { sounding: sounding.map((pitch) => noteName(pitch)) }
        : {}),
    };
  };

  const put = (
    next: Partial<NoteToolsState>,
    origin: ChangeOrigin,
    reason: string
  ): ModelCallResult => {
    const previous = state;
    state = { ...state, ...next };
    if (state.scale) {
      last = state.scale;
    }
    roll = rollOf(state);
    const change = {
      previous,
      reason: origin.reason ?? reason,
      source: origin.source ?? ("programmatic" as Source),
      value: state,
    };
    for (const listener of listeners) {
      listener({ ...change, gesture: false, type: "change" });
      listener({ ...change, type: "commit" });
    }
    return { ok: true, ...read() };
  };

  const mode: NoteTools["mode"] = (asked, origin = {}) => {
    if (asked === undefined) {
      return put(
        { mode: state.mode === "draw" ? "select" : "draw" },
        origin,
        "mode"
      );
    }
    return asked === "draw" || asked === "select"
      ? put({ mode: asked }, origin, "mode")
      : {
          error: `The notes are drawn ("draw") or selected ("select"). ${JSON.stringify(asked)} is neither.`,
          ok: false,
        };
  };

  const fold: NoteTools["fold"] = (on, origin = {}) =>
    put({ fold: on ?? !state.fold }, origin, "fold");

  const preview: NoteTools["preview"] = (on, origin = {}) =>
    put({ preview: on ?? !state.preview }, origin, "preview");

  const scale: NoteTools["scale"] = (asked, origin = {}) => {
    if (asked === true) {
      return put({ scale: last }, origin, "scale");
    }
    if (
      asked === null ||
      asked === false ||
      (typeof asked === "string" && OFF.has(asked.trim().toLowerCase()))
    ) {
      return put({ scale: null }, origin, "scale");
    }
    const found = scaleAsked(asked);
    return found
      ? put({ scale: found }, origin, "scale")
      : {
          error: `A scale is a root and one of ${SCALE_NAMES.map((name) => name.replaceAll("-", " ")).join(", ")}, as "D dorian", or none. ${JSON.stringify(asked)} is not.`,
          ok: false,
        };
  };

  const lane: NoteTools["lane"] = (asked, on, origin = {}) => {
    if (asked !== "velocity" && asked !== "chance") {
      return {
        error: `The lanes under the notes are "velocity" and "chance". ${JSON.stringify(asked)} is neither.`,
        ok: false,
      };
    }
    const shown = on ?? !state.lanes.includes(asked);
    return put(
      {
        lanes: NOTE_LANES.filter((each) =>
          each === asked ? shown : state.lanes.includes(each)
        ),
      },
      origin,
      "lane"
    );
  };

  const switchOf = (asked: unknown) =>
    typeof asked === "boolean" ? asked : undefined;

  return {
    agent: {
      actions: ["mode", "fold", "scale", "lane", "preview"],
      call: (action, args, origin) => {
        switch (action) {
          case "mode":
            return mode(args[0], origin);
          case "fold":
            return fold(switchOf(args[0]), origin);
          case "scale":
            return args.length === 0
              ? {
                  error: 'Scale takes a scale, as "D dorian", or none.',
                  ok: false,
                }
              : scale(args[0], origin);
          case "lane":
            return lane(args[0], switchOf(args[1]), origin);
          case "preview":
            return preview(switchOf(args[0]), origin);
          default:
            return { error: `The notes' tools have no ${action}.`, ok: false };
        }
      },
      component: "note-tools",
      read,
    },
    fold,
    get: () => state,
    id: options.id ?? "note-tools",
    label: options.label ?? "Note tools",
    lane,
    lastScale: () => last,
    mode,
    preview,
    roll: () => roll,
    scale,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
