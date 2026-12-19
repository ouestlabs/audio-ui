import { describe, expect, test } from "bun:test";
import { createSequence } from "../sequence";
import {
  createSources,
  type MidiSource,
  patternGridOf,
  patternRowCopied,
  patternWith,
  rowStepsOf,
} from ".";

const KICK = 36;
const SNARE = 38;
const HAT = 42;

const note = (lane: number, step: number, velocity = 0.8) => ({
  id: `n-${lane}-${step}`,
  lane: String(lane),
  length: 0.25,
  start: step * 0.25,
  velocity,
});

const PATTERN: MidiSource = {
  id: "pattern",
  kind: "midi",
  length: 4,
  notes: [note(KICK, 0, 1), note(KICK, 8), note(SNARE, 4), note(60, 2)],
};

const cells = (row: readonly boolean[]) =>
  row.flatMap((on, at) => (on ? [at] : []));

describe("patternGridOf", () => {
  test("a row per pitch, a step on where a note of it starts, its velocity the note's", () => {
    const grid = patternGridOf(PATTERN, [KICK, SNARE, HAT]);
    expect(grid.steps).toBe(16);
    expect(grid.pattern.map(cells)).toEqual([[0, 8], [4], []]);
    expect(grid.velocities[0]?.[0]).toBe(1);
    expect(grid.velocities[0]?.[8]).toBe(0.8);
  });

  test("a row with a length of its own shows that many steps", () => {
    const grid = patternGridOf({ ...PATTERN, rows: { [HAT]: 3 } }, [HAT]);
    expect(grid.pattern[0]).toHaveLength(3);
    expect(rowStepsOf({ ...PATTERN, rows: { [HAT]: 99 } }, HAT)).toBe(16);
  });
});

describe("patternWith", () => {
  test("a step put on is a note, one put off none; a note no row plays stays", () => {
    const grid = patternGridOf(PATTERN, [KICK, SNARE]);
    const kick = [...(grid.pattern[0] ?? [])];
    kick[8] = false;
    kick[12] = true;
    const next = patternWith(PATTERN, [KICK, SNARE], {
      pattern: [kick, grid.pattern[1] ?? []],
    });
    expect(
      next.notes.map((each) => [Number(each.lane), each.start / 0.25])
    ).toEqual([
      [KICK, 0],
      [60, 2],
      [SNARE, 4],
      [KICK, 12],
    ]);
    // A step that stays on keeps its note.
    expect(next.notes[0]?.id).toBe("n-36-0");
    expect(next.notes[0]?.velocity).toBe(1);
  });

  test("a row of its own length plays its steps again to the pattern's end", () => {
    const next = patternWith(PATTERN, [HAT], {
      pattern: [[true, false, true]],
      rows: { [HAT]: 3 },
    });
    expect(next.rows).toEqual({ [HAT]: 3 });
    expect(
      next.notes
        .filter((each) => each.lane === String(HAT))
        .map((each) => each.start / 0.25)
    ).toEqual([0, 2, 3, 5, 6, 8, 9, 11, 12, 14, 15]);
    // The grid shows it folded again.
    expect(patternGridOf(next, [HAT]).pattern[0]).toEqual([true, false, true]);
  });

  test("a pattern made longer keeps its steps, the new ones off, and a looping row goes on looping", () => {
    const looping = patternWith(PATTERN, [HAT], {
      pattern: [[true, false, false, false]],
      rows: { [HAT]: 4 },
    });
    const longer = patternWith(looping, [KICK, HAT], { steps: 32 });
    expect(longer.length).toBe(8);
    const grid = patternGridOf(longer, [KICK, HAT]);
    expect(grid.pattern.map(cells)).toEqual([[0, 8], [0]]);
    expect(
      longer.notes.filter((each) => each.lane === String(HAT))
    ).toHaveLength(8);
  });

  test("a row given the pattern's length again, or a longer one, has none of its own", () => {
    const own = patternWith(PATTERN, [HAT], { rows: { [HAT]: 4 } });
    expect(patternWith(own, [HAT], { rows: { [HAT]: null } }).rows).toBe(
      undefined
    );
    expect(patternWith(own, [HAT], { rows: { [HAT]: 16 } }).rows).toBe(
      undefined
    );
  });

  test("a row copied onto another pitch takes its steps and its length", () => {
    const own = patternWith(PATTERN, [HAT], {
      pattern: [[true, true]],
      rows: { [HAT]: 2 },
    });
    const copied = patternRowCopied(own, HAT, 44);
    expect(copied.rows).toEqual({ [HAT]: 2, 44: 2 });
    expect(patternGridOf(copied, [44]).pattern[0]).toEqual([true, true]);
  });
});

describe("setPattern", () => {
  const arrangement = () =>
    createSequence(
      {
        id: "arrangement",
        kind: "clips",
        label: "Arrangement",
        lanes: [{ id: "beats", label: "Beats" }],
        length: 32,
        step: 0.25,
      },
      {
        items: [
          { id: "one", lane: "beats", length: 8, source: "pattern", start: 0 },
          { id: "two", lane: "beats", length: 4, source: "pattern", start: 8 },
        ],
      }
    );

  test("a change of a pattern is one step, heard by every clip that plays it", () => {
    const sequence = arrangement();
    const sources = createSources({ initial: [PATTERN], sequence });
    const commits: string[] = [];
    sources.subscribe((change) => {
      if (change.type === "commit") {
        commits.push(change.reason);
      }
    });
    expect(
      sources.setPattern("pattern", [SNARE], {
        pattern: [
          [
            false,
            false,
            false,
            false,
            true,
            false,
            false,
            false,
            false,
            false,
            false,
            false,
            true,
          ],
        ],
      }).ok
    ).toBe(true);
    expect(commits).toEqual(["pattern"]);
    const [one, two] = sequence.get();
    for (const clip of [one, two]) {
      expect(
        clip &&
          sources
            .notesOf(clip)
            .filter((each) => each.pitch === SNARE)
            .map((each) => each.at)
      ).toContain(3);
    }
    expect(sources.setPattern("nothing", [], {}).ok).toBe(false);
  });

  test("an agent sets a row's steps, the pattern's length and a row's", () => {
    const sequence = arrangement();
    const sources = createSources({ initial: [PATTERN], sequence });
    const run = (action: string, ...args: unknown[]) =>
      sources.agent.call(action, args, { reason: "agent", source: "agent" });
    expect(run("steps", "pattern", HAT, [0, 2, 4, 6], 0.5).ok).toBe(true);
    expect(run("rowLength", "pattern", HAT, 8).ok).toBe(true);
    expect(run("patternLength", "pattern", 32).ok).toBe(true);
    const found = sources.source("pattern") as MidiSource;
    expect(found.length).toBe(8);
    expect(found.rows).toEqual({ [HAT]: 8 });
    expect(
      found.notes.filter((each) => each.lane === String(HAT))
    ).toHaveLength(16);
    expect(run("steps", "pattern", HAT, ["a"]).ok).toBe(false);
  });
});
