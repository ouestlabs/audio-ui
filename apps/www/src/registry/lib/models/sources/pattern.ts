import type { Item } from "../sequence";
import type { MidiSource } from "./index";

/** A pattern's step, in beats: a sixteenth. */
export const PATTERN_STEP = 0.25;

/** A pattern's lengths at hand, in steps: one to four bars. */
export const PATTERN_LENGTHS = [16, 32, 48, 64] as const;

/** A row's own lengths at hand, in steps: a row of three or five plays across the beat. */
export const PATTERN_ROW_LENGTHS = [
  2, 3, 4, 5, 6, 7, 8, 12, 16, 24, 32, 48,
] as const;

/** How hard a step plays when it is put on with none given. */
const VELOCITY = 0.8;

/** A pattern as a step grid shows it: a row per pitch, each as long as it plays before it loops. */
export interface PatternGrid {
  pattern: boolean[][];
  /** The pattern's steps. */
  steps: number;
  velocities: number[][];
}

/** How many steps a pattern of notes lasts. */
export const patternStepsOf = (source: Pick<MidiSource, "length">) =>
  Math.max(1, Math.round(source.length / PATTERN_STEP));

/** How many steps the row of `pitch` plays before it starts again: its own length, or the pattern's. */
export function rowStepsOf(
  source: Pick<MidiSource, "length" | "rows">,
  pitch: number
) {
  const steps = patternStepsOf(source);
  const own = source.rows?.[String(pitch)];
  return own === undefined
    ? steps
    : Math.max(1, Math.min(steps, Math.round(own)));
}

const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;

/**
 * The step grid of a pattern of notes, a row for each of `pitches`: a step is
 * on where a note of the row's pitch starts on it, its velocity the note's.
 * A row with a length of its own shows that many steps, the ones it plays
 * again after them left out.
 */
export function patternGridOf(
  source: Pick<MidiSource, "length" | "notes" | "rows">,
  pitches: readonly number[]
): PatternGrid {
  const rows = pitches.map((pitch) => rowStepsOf(source, pitch));
  const pattern = rows.map((steps) => new Array<boolean>(steps).fill(false));
  const velocities = rows.map((steps) =>
    new Array<number>(steps).fill(VELOCITY)
  );
  for (const note of source.notes) {
    const row = pitches.indexOf(Number(note.lane));
    const at = note.start / PATTERN_STEP;
    if (
      row >= 0 &&
      near(at, Math.round(at)) &&
      Math.round(at) < (rows[row] ?? 0)
    ) {
      (pattern[row] as boolean[])[Math.round(at)] = true;
      (velocities[row] as number[])[Math.round(at)] = note.velocity ?? VELOCITY;
    }
  }
  return { pattern, steps: patternStepsOf(source), velocities };
}

/** What a change of a pattern sets: its rows' steps, as the grid shows them, how long it lasts, how long a row plays. */
export interface PatternChange {
  pattern?: readonly (readonly boolean[])[];
  /** A row's own length, in steps, by its pitch; `null` gives it the pattern's again. */
  rows?: Readonly<Record<string, number | null>>;
  /** The pattern's steps. */
  steps?: number;
  velocities?: readonly (readonly number[])[];
}

/**
 * A pattern of notes after a change, for the rows of `pitches`: each row's
 * steps, as long as the row plays, are played again to the pattern's end, so
 * a row with a length of its own loops at it, whichever rows change. A note
 * no row plays stays as it was, unless it starts past the pattern's end, and a step that stays on keeps its note's id and
 * fields. A pattern made longer keeps its steps, the new ones off.
 */
export function patternWith(
  source: Pick<MidiSource, "length" | "notes" | "rows">,
  pitches: readonly number[],
  change: PatternChange
): Pick<MidiSource, "length" | "notes" | "rows"> {
  // A row that loops at a length of its own is laid again whatever changes: it loops to the pattern's end.
  const laid = [
    ...pitches,
    ...Object.keys(source.rows ?? {})
      .map(Number)
      .filter((pitch) => !pitches.includes(pitch)),
  ];
  const was = patternGridOf(source, laid);
  const steps = Math.max(1, Math.round(change.steps ?? was.steps));
  const length = steps * PATTERN_STEP;
  const rows: Record<string, number> = {};
  for (const [pitch, own] of Object.entries(source.rows ?? {})) {
    rows[pitch] = own;
  }
  for (const [pitch, own] of Object.entries(change.rows ?? {})) {
    if (own === null || own >= steps) {
      delete rows[pitch];
    } else {
      rows[pitch] = Math.max(1, Math.round(own));
    }
  }
  for (const [pitch, own] of Object.entries(rows)) {
    if (own >= steps) {
      delete rows[pitch];
    }
  }
  const kept = source.notes.filter(
    (note) => !laid.includes(Number(note.lane)) && note.start < length - 1e-9
  );
  const made: Item[] = [];
  laid.forEach((pitch, row) => {
    const lane = String(pitch);
    // The change's rows are those of `pitches`, which come first.
    const cells = change.pattern?.[row] ?? was.pattern[row] ?? [];
    const loud = change.velocities?.[row] ?? was.velocities[row] ?? [];
    const own = rows[lane] ?? steps;
    for (let at = 0; at < steps; at += 1) {
      const folded = at % own;
      if (!cells[folded]) {
        continue;
      }
      const start = at * PATTERN_STEP;
      const old = source.notes.find(
        (note) => note.lane === lane && near(note.start, start)
      );
      const velocity = loud[folded] ?? old?.velocity ?? VELOCITY;
      made.push(
        old
          ? { ...old, velocity }
          : {
              id: `step-${lane}-${at}`,
              lane,
              length: PATTERN_STEP,
              start,
              velocity,
            }
      );
    }
  });
  const notes = [...kept, ...made].sort(
    (a, b) => a.start - b.start || Number(a.lane) - Number(b.lane)
  );
  return Object.keys(rows).length > 0
    ? { length, notes, rows }
    : { length, notes };
}

/** A pattern of notes after a row's steps are copied onto another pitch's row, which takes its length too. */
export function patternRowCopied(
  source: Pick<MidiSource, "length" | "notes" | "rows">,
  from: number,
  to: number
): Pick<MidiSource, "length" | "notes" | "rows"> {
  const grid = patternGridOf(source, [from]);
  return patternWith(source, [to], {
    pattern: grid.pattern,
    rows: { [String(to)]: source.rows?.[String(from)] ?? null },
    velocities: grid.velocities,
  });
}
