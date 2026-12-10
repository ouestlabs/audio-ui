import type { NoteEvent } from "@/lib/models/recording";
import type { NoteSource } from "@/lib/note-input";

/*
 * The computer's keyboard as a keyboard of notes (REC-002): the middle row
 * from A plays the white keys from middle C and the row above the black ones,
 * Z and X move an octave, C and V the velocity. Keys are read by where they
 * sit (`KeyboardEvent.code`), so the layout of letters does not move them.
 */

/** Semitones from the octave's C, by key. */
const NOTE_KEYS: Readonly<Record<string, number>> = {
  KeyA: 0,
  KeyW: 1,
  KeyS: 2,
  KeyE: 3,
  KeyD: 4,
  KeyF: 5,
  KeyT: 6,
  KeyG: 7,
  KeyY: 8,
  KeyH: 9,
  KeyU: 10,
  KeyJ: 11,
  KeyK: 12,
  KeyO: 13,
  KeyL: 14,
  KeyP: 15,
  Semicolon: 16,
  Quote: 17,
};

/** What the keys that are no notes change, by how many steps. */
const CONTROL_KEYS: Readonly<
  Record<string, { octave: number } | { velocity: number }>
> = {
  KeyC: { velocity: -1 },
  KeyV: { velocity: 1 },
  KeyX: { octave: 1 },
  KeyZ: { octave: -1 },
};

/** The C the A key plays at octave 0: middle C. */
const BASE = 60;
/** How far Z and X go, in octaves either way. */
const OCTAVES = 4;
/** The velocities C and V step through. */
const VELOCITIES = [0.2, 0.35, 0.5, 0.65, 0.8, 1] as const;
const FIELD = "input, textarea, select, [contenteditable]";

const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value));

/** The note a key plays at `octave`, or null for a key that plays none; null too past 0 and 127. */
export function noteOfKey(code: string, octave: number): number | null {
  const semitones = NOTE_KEYS[code];
  if (semitones === undefined) {
    return null;
  }
  const note = BASE + octave * 12 + semitones;
  return note >= 0 && note <= 127 ? note : null;
}

/** The computer's keyboard as a source of notes, switched on or off, with the octave and the velocity its keys set. */
export interface ComputerKeys extends NoteSource {
  /** Listens to the keys of `target`, the page's window by default; returns how to stop. */
  attach: (target?: Window) => () => void;
  enabled: () => boolean;
  /** Octaves from middle C, and the velocity a key plays at, 0 to 1. */
  get: () => { octave: number; velocity: number };
  /** On, its keys play notes and are no shortcuts; off, they are the page's again. */
  setEnabled: (on: boolean) => void;
}

/**
 * The computer's keyboard as a source of notes: while it is on, a key held
 * is a note, let go when the key is, or when it is switched off or the
 * window loses focus. Its keys are heard before the page's own, once it is
 * attached, so a key that plays or changes the octave or the velocity runs
 * no shortcut. A key typed into a field, or held with Cmd, Ctrl or Alt, is
 * left alone.
 */
export function createComputerKeys(): ComputerKeys {
  let on = false;
  let octave = 0;
  let velocity = 4;
  const listeners = new Set<(event: NoteEvent) => void>();
  // The note each key plays while it is held, so an octave changed under a held key still lets go of it.
  const held = new Map<string, number>();
  const tell = (event: NoteEvent) => {
    for (const listener of listeners) {
      listener(event);
    }
  };
  const releaseAll = () => {
    for (const pitch of held.values()) {
      tell({ on: false, pitch, velocity: 0 });
    }
    held.clear();
  };
  const left = (event: KeyboardEvent) =>
    !on ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    Boolean((event.target as Element | null)?.closest?.(FIELD));
  const down = (event: KeyboardEvent) => {
    const change = CONTROL_KEYS[event.code];
    const pitch = noteOfKey(event.code, octave);
    if (left(event) || !(change || pitch !== null)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) {
      return;
    }
    if (change && "octave" in change) {
      octave = clamp(octave + change.octave, -OCTAVES, OCTAVES);
    } else if (change) {
      velocity = clamp(velocity + change.velocity, 0, VELOCITIES.length - 1);
    } else if (pitch !== null && !held.has(event.code)) {
      held.set(event.code, pitch);
      tell({ on: true, pitch, velocity: VELOCITIES[velocity] ?? 0.8 });
    }
  };
  const up = (event: KeyboardEvent) => {
    const pitch = held.get(event.code);
    if (pitch !== undefined) {
      held.delete(event.code);
      tell({ on: false, pitch, velocity: 0 });
    }
  };
  return {
    attach: (target = window) => {
      target.addEventListener("keydown", down, true);
      target.addEventListener("keyup", up, true);
      target.addEventListener("blur", releaseAll);
      return () => {
        releaseAll();
        target.removeEventListener("keydown", down, true);
        target.removeEventListener("keyup", up, true);
        target.removeEventListener("blur", releaseAll);
      };
    },
    enabled: () => on,
    get: () => ({ octave, velocity: VELOCITIES[velocity] ?? 0.8 }),
    listen: (note) => {
      listeners.add(note);
      return () => listeners.delete(note);
    },
    open: () =>
      on
        ? Promise.resolve()
        : Promise.reject(
            new Error(
              "The computer keyboard is off: switch it on in the settings."
            )
          ),
    setEnabled: (next) => {
      on = next;
      if (!next) {
        releaseAll();
      }
    },
  };
}

/**
 * Several sources of notes heard as one: ready as soon as one of them is,
 * without waiting for the others (the browser may keep a MIDI device's
 * permission pending), and refused with the first one's reason when none is.
 */
export function mergeNotes(sources: readonly NoteSource[]): NoteSource {
  return {
    listen: (note) => {
      const stops = sources.map((source) => source.listen(note));
      return () => {
        for (const stop of stops) {
          stop();
        }
      };
    },
    open: async () => {
      try {
        await Promise.any(sources.map((source) => source.open()));
      } catch (error) {
        throw error instanceof AggregateError
          ? (error.errors[0] ?? error)
          : error;
      }
    },
  };
}
