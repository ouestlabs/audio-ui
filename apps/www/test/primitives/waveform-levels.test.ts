import { describe, expect, it } from "bun:test";
import {
  FULL_LEVELS,
  formatLevel,
  levelAt,
  levelMarks,
  levelsAround,
  levelsIn,
  levelViewport,
  shownLevels,
} from "@/registry/primitives/waveform/levels.ts";
import { laneRows } from "@/registry/primitives/waveform/paint.ts";

const labels = (...args: Parameters<typeof levelMarks>) =>
  levelMarks(...args).map(({ label }) => label);

describe("the levels shown", () => {
  it("stay in full scale when they are less, and centred when they are more", () => {
    expect(levelsAround(0.9, 0.5)).toStrictEqual([0.5, 1]);
    expect(levelsAround(0.9, 4)).toStrictEqual([-2, 2]);
    expect(levelsAround(0, 100)).toStrictEqual([-4, 4]);
  });

  it("are full scale when what is asked is nothing", () => {
    expect(shownLevels(undefined)).toStrictEqual(FULL_LEVELS);
    expect(shownLevels([1, -1])).toStrictEqual(FULL_LEVELS);
    expect(shownLevels([Number.NaN, 1])).toStrictEqual(FULL_LEVELS);
  });

  it("go through a viewport and back", () => {
    for (const levels of [
      [-1, 1],
      [0.25, 0.75],
      [-2, 2],
    ] as const) {
      const [low, high] = levelsIn(levelViewport(levels, 90), 90, levels);
      expect(low).toBeCloseTo(levels[0]);
      expect(high).toBeCloseTo(levels[1]);
    }
  });

  it("stop on full scale when a zoom goes through it", () => {
    const through = levelViewport([-1.1, 1.1], 90);
    expect(levelsIn(through, 90, [-0.9, 0.9])).toStrictEqual(FULL_LEVELS);
    // From full scale itself, it goes on.
    expect(levelsIn(through, 90, FULL_LEVELS)[1]).toBeCloseTo(1.1);
  });

  it("are read in the row pointed at", () => {
    const at = (y: number) => levelAt(y, laneRows(104, 2), [-1, 1]);
    expect(at(0)).toStrictEqual({ channel: 0, level: 1 });
    expect(at(25)).toStrictEqual({ channel: 0, level: 0 });
    expect(at(79)).toStrictEqual({ channel: 1, level: 0 });
    expect(at(104)).toStrictEqual({ channel: 1, level: -1 });
  });
});

describe("the gap between two channels", () => {
  it("has no level", () => {
    expect(levelAt(52, laneRows(104, 2), [-1, 1])).toBeNull();
  });
});

describe("the marks of the axis", () => {
  it("are decibels, the same above and under silence", () => {
    const marks = labels([-1, 1], 160);
    expect(marks[0]).toBe("0dB");
    expect(marks).toContain("-6");
    expect(marks).toContain("-∞");
    expect(marks.toReversed()).toStrictEqual(marks);
  });

  it("are as many as there is room for", () => {
    expect(labels([-1, 1], 30)).toStrictEqual(["-∞"]);
    expect(labels([-1, 1], 40)).toStrictEqual(["0dB", "-∞", "0dB"]);
    const tall = levelMarks([-1, 1], 600);
    for (const [index, { value }] of tall.entries()) {
      const next = tall[index + 1];
      if (next) {
        expect(((value - next.value) / 2) * 600).toBeGreaterThanOrEqual(17.999);
      }
    }
  });

  it("go over full scale, which is told apart", () => {
    const marks = levelMarks([-2.5, 2.5], 400);
    expect(marks.map(({ label }) => label)).toContain("+6");
    expect(marks.filter(({ full }) => full).map(({ value }) => value)).toEqual([
      1, -1,
    ]);
  });

  it("follow a quiet sound down", () => {
    expect(labels([-0.004, 0.004], 160)).toContain("-48");
  });

  it("are sample values when asked", () => {
    expect(labels([-1, 1], 160, "linear")).toStrictEqual([
      "1.0",
      "0.5",
      "0.0",
      "-0.5",
      "-1.0",
    ]);
  });
});

describe("a level", () => {
  it("is written in its unit", () => {
    expect(formatLevel(0.5, "db", 1)).toBe("-6");
    expect(formatLevel(0.3, "db", 1)).toBe("-10.5");
    expect(formatLevel(0, "db", 1)).toBe("-∞");
    expect(formatLevel(-0.3, "linear", 3)).toBe("-0.300");
  });
});
