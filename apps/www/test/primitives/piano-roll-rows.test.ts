import { describe, expect, it } from "bun:test";
import {
  pitchClassOf,
  rollRows,
} from "@/registry/primitives/piano-roll/rows.ts";
import {
  isBlackKey,
  pitchClassName,
  pitchName,
} from "@/registry/primitives/pitch.ts";

const major = { pitchClasses: [0, 2, 4, 5, 7, 9, 11], root: 0 };

describe("the rows of a roll", () => {
  it("runs from the highest pitch down to the lowest", () => {
    const rows = rollRows([], 48, 52, false);
    expect(rows.pitches).toStrictEqual([52, 51, 50, 49, 48]);
    expect(rows.folded).toBe(false);
    expect(rows.rowOf(52)).toBe(0);
    expect(rows.rowOf(48)).toBe(4);
    expect(rows.pitchAt(1)).toBe(51);
    expect(rows.step(50, 2)).toBe(48);
    expect(rows.step(50, -1)).toBe(51);
  });

  it("folds to the pitches the notes use", () => {
    const rows = rollRows([{ pitch: 50 }, { pitch: 60 }], 48, 72, true);
    expect(rows.folded).toBe(true);
    expect(rows.pitches).toStrictEqual([60, 50]);
    expect(rows.rowOf(60)).toBe(0);
    expect(rows.rowOf(50)).toBe(1);
  });

  it("carries on by semitones past the ends of a fold", () => {
    const rows = rollRows([{ pitch: 50 }, { pitch: 60 }], 48, 72, true);
    expect(rows.pitchAt(-2)).toBe(62);
    expect(rows.pitchAt(3)).toBe(48);
    expect(rows.step(60, 1)).toBe(50);
  });

  it("puts a pitch with no row where it would be inserted", () => {
    const rows = rollRows([{ pitch: 50 }, { pitch: 60 }], 48, 72, true);
    expect(rows.rowOf(55)).toBe(1);
    expect(rows.rowOf(40)).toBe(2);
  });

  it("keeps every row when there is nothing to fold onto", () => {
    const rows = rollRows([], 48, 52, true);
    expect(rows.folded).toBe(false);
    expect(rows.pitches).toHaveLength(5);
  });

  it("ignores notes outside the range when it folds", () => {
    const rows = rollRows([{ pitch: 20 }], 48, 52, true);
    expect(rows.folded).toBe(false);
  });

  it("folds to a scale as well as the notes", () => {
    const rows = rollRows([{ pitch: 61 }], 60, 72, "scale", major);
    expect(rows.pitches).toContain(61);
    expect(rows.pitches).not.toContain(63);
    expect(rows.pitches).toContain(64);
    expect(rows.scale).toStrictEqual([0, 2, 4, 5, 7, 9, 11]);
    expect(rows.root).toBe(0);
  });

  it("has no scale or root without one", () => {
    const rows = rollRows([], 60, 62, false);
    expect(rows.scale).toBeNull();
    expect(rows.root).toBeNull();
  });
});

describe("pitches", () => {
  it("reduces a pitch to its class, below zero too", () => {
    expect(pitchClassOf(60)).toBe(0);
    expect(pitchClassOf(61)).toBe(1);
    expect(pitchClassOf(-1)).toBe(11);
  });

  it("names a pitch the way score editors do", () => {
    expect(pitchName(60)).toBe("C4");
    expect(pitchName(69)).toBe("A4");
    expect(pitchName(61)).toBe("C#4");
    expect(pitchName(59)).toBe("B3");
    expect(pitchClassName(70)).toBe("A#");
  });

  it("knows the black keys", () => {
    expect([60, 61, 62, 63, 64].map(isBlackKey)).toStrictEqual([
      false,
      true,
      false,
      true,
      false,
    ]);
  });
});
