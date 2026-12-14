import { noteName, parseNote } from "@/lib/engine/pitch";
import type { AgentFace, ModelCallResult, ModelChange, Source } from "../model";
import type { ChangeOrigin } from "../parameter";

const ACCENTS = /\p{Diacritic}/gu;
const DIGITS = /^\d+$/;
const fold = (text: string) =>
  text.normalize("NFD").replace(ACCENTS, "").trim().toLowerCase();

/** Keys over a range of MIDI pitches, 60 is middle C; or only `pitches`. */
export interface NoteTriggerSpec {
  id: string;
  kind: "notes";
  label: string;
  max: number;
  min: number;
  pitches?: readonly number[];
}

/** Pads, each an id and a name, and the MIDI note that strikes it, if one does. */
export interface PadTriggerSpec {
  id: string;
  kind: "pads";
  label: string;
  pads: readonly { id: string; label: string; note?: number }[];
}

export type TriggerSpec = NoteTriggerSpec | PadTriggerSpec;

/** A key or a pad: a MIDI pitch for notes, a pad's id for pads. */
export type Target = number | string;

/** One key or pad held, and how hard it was struck, from 0 to 1. */
export interface Held {
  target: Target;
  velocity: number;
}

/** What an engine hears: a note or a pad going on or off. */
export interface TriggerEvent {
  reason: string;
  source: Source;
  target: Target;
  type: "off" | "on";
  velocity: number;
}

/** What a guard is told before a strike, and how to refuse it. */
export interface TriggerDetails extends Required<ChangeOrigin> {
  cancel: () => void;
  readonly canceled: boolean;
  velocity: number;
}

export type TriggerResult = ModelCallResult;

export interface Trigger {
  readonly agent: AgentFace;
  readonly confirm?: string;
  /** Calls `listener` before each strike: `details.cancel()` keeps it silent. */
  guard: (
    listener: (target: Target, details: TriggerDetails) => void
  ) => () => void;
  /** What is held now: the same array until something changes, for a view to read. */
  held: () => readonly Held[];
  readonly id: string;
  readonly label: string;
  /** A target as a person reads it: `"C4"` for 60, a pad's name. */
  nameOf: (target: Target) => string;
  /** Calls `listener` with each note or pad on and off, for an engine to play. */
  onNote: (listener: (event: TriggerEvent) => void) => () => void;
  /** Strikes and lets go after `duration` seconds: what an agent plays. */
  playNote: (
    target: unknown,
    velocity?: unknown,
    duration?: unknown,
    origin?: ChangeOrigin
  ) => TriggerResult;
  /** Strikes and holds a key or a pad until `release`. */
  press: (
    target: unknown,
    velocity?: unknown,
    origin?: ChangeOrigin
  ) => TriggerResult;
  release: (target: unknown, origin?: ChangeOrigin) => TriggerResult;
  /** The key or pad `text` names, `"C4"`, `60`, a pad's id or name or its MIDI note, or `undefined`. */
  resolve: (text: unknown) => Target | undefined;
  /** Gives a trigger of pads other pads, as what they play changes: a pad held that goes is let go. Told as a change, never committed. */
  setPads: (pads: PadTriggerSpec["pads"], origin?: ChangeOrigin) => void;
  /** Its keys or its pads, as they are now. */
  readonly spec: TriggerSpec;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
}

/** The pitches a note trigger has keys for, lowest first. */
const pitchesOf = (spec: NoteTriggerSpec) =>
  spec.pitches ??
  Array.from(
    { length: spec.max - spec.min + 1 },
    (_, index) => spec.min + index
  );

/**
 * A trigger: keys or pads that sound while held, with no framework and no
 * DOM. A piano, pads, a MIDI keyboard, an engine and an agent all strike it
 * through its verbs, each strike says who made it and how hard, a guard can
 * keep it silent, and an agent plays it whether a view shows it or not.
 */
export function createTrigger(
  initial: TriggerSpec,
  options: { confirm?: string; velocity?: number } = {}
): Trigger {
  let spec = initial;
  const fallback = options.velocity ?? 0.8;
  let held: readonly Held[] = [];
  const listeners = new Set<(change: ModelChange) => void>();
  const notes = new Set<(event: TriggerEvent) => void>();
  const guards = new Set<(target: Target, details: TriggerDetails) => void>();

  const nameOf = (target: Target) => {
    if (spec.kind === "notes") {
      return noteName(Number(target));
    }
    return spec.pads.find((pad) => pad.id === target)?.label ?? String(target);
  };

  // A pad by its id, its name or its MIDI note.
  const padOf = (pads: PadTriggerSpec["pads"], asked: unknown) => {
    if (typeof asked === "number") {
      return pads.find((pad) => pad.note === asked)?.id;
    }
    if (typeof asked !== "string") {
      return;
    }
    const wanted = fold(asked);
    const note = DIGITS.test(wanted) ? Number(wanted) : undefined;
    return pads.find(
      (pad) =>
        fold(pad.id) === wanted ||
        fold(pad.label) === wanted ||
        (note !== undefined && pad.note === note)
    )?.id;
  };

  const resolve = (asked: unknown): Target | undefined => {
    if (spec.kind === "pads") {
      return padOf(spec.pads, asked);
    }
    let pitch: number | undefined;
    if (typeof asked === "number") {
      pitch = asked;
    } else if (typeof asked === "string") {
      try {
        pitch = DIGITS.test(asked.trim()) ? Number(asked) : parseNote(asked);
      } catch {
        pitch = undefined;
      }
    }
    return pitch !== undefined && pitchesOf(spec).includes(pitch)
      ? pitch
      : undefined;
  };

  const takes = () => {
    if (spec.kind === "pads") {
      const noted = spec.pads.find((pad) => pad.note !== undefined);
      const byNote = noted
        ? `, by name ("${noted.label}") or MIDI note (${noted.note})`
        : "";
      return `${spec.label} has the pads ${spec.pads.map((pad) => pad.label).join(", ")}${byNote}.`;
    }
    const pitches = pitchesOf(spec);
    const low = pitches[0] ?? spec.min;
    const high = pitches.at(-1) ?? spec.max;
    return `${spec.label} has the notes ${noteName(low)} to ${noteName(high)}, by name ("C4") or MIDI pitch (60).`;
  };

  const emit = (event: TriggerEvent, previous: readonly Held[]) => {
    for (const listener of notes) {
      listener(event);
    }
    const change = {
      previous,
      reason: event.reason,
      source: event.source,
      value: held,
    };
    for (const listener of listeners) {
      listener({ ...change, gesture: false, type: "change" });
      listener({ ...change, type: "commit" });
    }
  };

  const refused = (error: string): TriggerResult => ({ error, ok: false });

  const setPads: Trigger["setPads"] = (pads, origin = {}) => {
    if (spec.kind !== "pads") {
      return;
    }
    const full = {
      reason: origin.reason ?? "pads",
      source: origin.source ?? "programmatic",
    };
    spec = { ...spec, pads };
    // A pad that goes is let go, so what plays it stops as it would at a release.
    for (const gone of held.filter(
      (each) => !pads.some((pad) => pad.id === each.target)
    )) {
      const previous = held;
      held = held.filter((each) => each !== gone);
      emit(
        {
          ...full,
          target: gone.target,
          type: "off",
          velocity: gone.velocity,
        },
        previous
      );
    }
    for (const listener of listeners) {
      listener({
        ...full,
        gesture: false,
        previous: held,
        type: "change",
        value: held,
      });
    }
  };

  const press = (
    asked: unknown,
    velocity: unknown = fallback,
    origin: ChangeOrigin = {}
  ): TriggerResult => {
    const target = resolve(asked);
    if (target === undefined) {
      return refused(`${takes()} ${JSON.stringify(asked)} is none of them.`);
    }
    if (
      typeof velocity !== "number" ||
      !Number.isFinite(velocity) ||
      velocity <= 0 ||
      velocity > 1
    ) {
      return refused(
        `Velocity is how hard, above 0 and up to 1, such as 0.8. ${JSON.stringify(velocity)} is not.`
      );
    }
    const full = {
      reason: origin.reason ?? "press",
      source: origin.source ?? "programmatic",
    };
    let canceled = false;
    const details: TriggerDetails = {
      ...full,
      cancel: () => {
        canceled = true;
      },
      get canceled() {
        return canceled;
      },
      velocity,
    };
    for (const listener of guards) {
      listener(target, details);
    }
    if (canceled) {
      return refused(`The strike was refused: ${nameOf(target)} stays silent.`);
    }
    const previous = held;
    held = [
      ...held.filter((each) => each.target !== target),
      { target, velocity },
    ];
    emit({ ...full, target, type: "on", velocity }, previous);
    return { name: nameOf(target), ok: true, target, velocity };
  };

  const release = (
    asked: unknown,
    origin: ChangeOrigin = {}
  ): TriggerResult => {
    const target = resolve(asked);
    if (target === undefined) {
      return refused(`${takes()} ${JSON.stringify(asked)} is none of them.`);
    }
    const struck = held.find((each) => each.target === target);
    if (!struck) {
      return { name: nameOf(target), ok: true, target, wasHeld: false };
    }
    const previous = held;
    held = held.filter((each) => each.target !== target);
    emit(
      {
        reason: origin.reason ?? "release",
        source: origin.source ?? "programmatic",
        target,
        type: "off",
        velocity: struck.velocity,
      },
      previous
    );
    return { name: nameOf(target), ok: true, target };
  };

  const playNote = (
    asked: unknown,
    velocity: unknown = fallback,
    duration: unknown = 0.5,
    origin: ChangeOrigin = {}
  ): TriggerResult => {
    if (
      typeof duration !== "number" ||
      !Number.isFinite(duration) ||
      duration <= 0 ||
      duration > 30
    ) {
      return refused(
        `Duration is in seconds, above 0 and up to 30, such as 0.5. ${JSON.stringify(duration)} is not.`
      );
    }
    // A note played for a length is one, whoever plays it: its reason is "play".
    const struck = press(asked, velocity, { ...origin, reason: "play" });
    if (struck.ok) {
      setTimeout(
        () => release(struck.target, { ...origin, reason: "play" }),
        duration * 1000
      );
    }
    return struck.ok ? { ...struck, duration } : struck;
  };

  const read = () => {
    const base = {
      held: held.map((each) => nameOf(each.target)),
      kind: spec.kind,
      velocity: fallback,
    };
    if (spec.kind === "pads") {
      return {
        ...base,
        items: spec.pads.map((pad) => ({
          label: pad.label,
          value: pad.id,
          ...(pad.note === undefined ? {} : { note: pad.note }),
        })),
      };
    }
    const pitches = pitchesOf(spec);
    return {
      ...base,
      range: `${noteName(pitches[0] ?? spec.min)} to ${noteName(pitches.at(-1) ?? spec.max)}`,
    };
  };

  return {
    agent: {
      actions: ["playNote", "press", "release"],
      call: (action, args, origin) => {
        if (action === "press") {
          return press(args[0], args[1] ?? fallback, origin);
        }
        if (action === "release") {
          return release(args[0], origin);
        }
        return playNote(args[0], args[1] ?? fallback, args[2] ?? 0.5, origin);
      },
      component: spec.kind === "notes" ? "keys" : "pads",
      read,
    },
    confirm: options.confirm,
    guard: (listener) => {
      guards.add(listener);
      return () => guards.delete(listener);
    },
    held: () => held,
    id: spec.id,
    label: spec.label,
    nameOf,
    onNote: (listener) => {
      notes.add(listener);
      return () => notes.delete(listener);
    },
    playNote,
    press,
    release,
    resolve,
    setPads,
    get spec() {
      return spec;
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}