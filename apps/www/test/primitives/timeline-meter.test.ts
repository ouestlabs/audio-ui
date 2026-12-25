import { describe, expect, it } from "bun:test";
import {
  barLines,
  placeAt,
  quartersAt,
  quartersAtSeconds,
  secondsAt,
  sectionsOf,
  tempoAt,
} from "@/registry/primitives/timeline/meter.ts";

const common = { beatsPerBar: 4, beatUnit: 4 };
// Two bars of 4/4, then 7/8 (three and a half quarter notes a bar) from bar 3.
const song = sectionsOf(common, [{ at: 8, beatUnit: 8, beatsPerBar: 7 }]);

describe("the meter's signatures", () => {
  it("cuts the song in stretches, each with its first bar", () => {
    expect(
      song.map(({ at, bar, beat, firstBar }) => [at, firstBar, bar, beat])
    ).toEqual([
      [0, 1, 4, 1],
      [8, 3, 3.5, 0.5],
    ]);
  });

  it("keeps the last change of a place and leaves out one that is not a signature", () => {
    const sections = sectionsOf(common, [
      { at: 4, beatUnit: 4, beatsPerBar: 3 },
      { at: 4, beatUnit: 4, beatsPerBar: 5 },
      { at: 12, beatUnit: 3, beatsPerBar: 4 },
    ]);
    expect(sections.map(({ at, beatsPerBar }) => [at, beatsPerBar])).toEqual([
      [0, 4],
      [4, 5],
    ]);
  });

  it("names a place in the bars of its signature, and finds it again", () => {
    expect(placeAt(song, 8)).toEqual({ bar: 3, beat: 1, sixteenth: 1 });
    expect(placeAt(song, 12)).toEqual({ bar: 4, beat: 2, sixteenth: 1 });
    expect(quartersAt(song, { bar: 4, beat: 2, sixteenth: 1 })).toBe(12);
    expect(quartersAt(song, { bar: 2, beat: 4, sixteenth: 4 })).toBe(7.75);
  });

  it("refuses a beat or a sixteenth a bar does not have", () => {
    expect(quartersAt(song, { bar: 3, beat: 8, sixteenth: 1 })).toBeUndefined();
    // An eighth note holds two sixteenths.
    expect(quartersAt(song, { bar: 3, beat: 1, sixteenth: 3 })).toBeUndefined();
  });

  it("starts a bar at a change between two bar lines, the one before cut short", () => {
    const cut = sectionsOf(common, [{ at: 6, beatUnit: 4, beatsPerBar: 3 }]);
    expect(
      barLines(cut, [0, 12]).map(({ bar, value }) => [bar, value])
    ).toEqual([
      [1, 0],
      [2, 4],
      [3, 6],
      [4, 9],
      [5, 12],
    ]);
    expect(quartersAt(cut, { bar: 2, beat: 3, sixteenth: 1 })).toBeUndefined();
  });
});

describe("the meter's tempi", () => {
  const changes = [
    { at: 8, bpm: 60 },
    { at: 12, bpm: 240 },
  ];

  it("reads the seconds through each change, and back", () => {
    expect(secondsAt(8, 120, changes)).toBe(4);
    expect(secondsAt(12, 120, changes)).toBe(8);
    expect(secondsAt(16, 120, changes)).toBe(9);
    for (const at of [0, 3, 8, 10, 12, 15]) {
      expect(
        quartersAtSeconds(secondsAt(at, 120, changes), 120, changes)
      ).toBeCloseTo(at);
    }
  });

  it("says the tempo at a place", () => {
    expect(tempoAt(7.9, 120, changes)).toBe(120);
    expect(tempoAt(8, 120, changes)).toBe(60);
    expect(tempoAt(20, 120, changes)).toBe(240);
  });

  it("follows another tempo for the same changes, and new changes for the same tempo", () => {
    expect(secondsAt(8, 120, changes)).toBe(4);
    expect(secondsAt(8, 60, changes)).toBe(8);
    expect(secondsAt(8, 120, [{ at: 4, bpm: 60 }])).toBe(6);
    expect(secondsAt(8, 120, changes)).toBe(4);
    expect(quartersAtSeconds(4, 60)).toBe(4);
    expect(quartersAtSeconds(4, 120)).toBe(8);
  });

  it("reads changes that are out of order, at one place or not a tempo", () => {
    const mixed = [
      { at: 8, bpm: 30 },
      { at: 4, bpm: 60 },
      { at: 6, bpm: 0 },
      { at: 8, bpm: 120 },
    ];
    expect(secondsAt(8, 120, mixed)).toBe(6);
    expect(secondsAt(10, 120, mixed)).toBe(7);
    expect(quartersAtSeconds(7, 120, mixed)).toBe(10);
  });

  it("starts the song at zero, whatever is asked before it", () => {
    expect(secondsAt(-4, 120, changes)).toBe(0);
    expect(quartersAtSeconds(-1, 120, changes)).toBe(0);
    expect(tempoAt(-4, 120, changes)).toBe(120);
  });
});

describe("a tempo ramp", () => {
  const ramp = [
    { at: 0, bpm: 60, ramp: true },
    { at: 4, bpm: 120 },
  ];

  it("moves evenly to the next change's tempo, the seconds read through it and back", () => {
    expect(tempoAt(2, 60, ramp)).toBe(90);
    expect(tempoAt(6, 60, ramp)).toBe(120);
    expect(secondsAt(4, 60, ramp)).toBeCloseTo(4 * Math.LN2);
    expect(secondsAt(6, 60, ramp)).toBeCloseTo(4 * Math.LN2 + 1);
    expect(quartersAtSeconds(secondsAt(3, 60, ramp), 60, ramp)).toBeCloseTo(3);
    expect(quartersAtSeconds(4 * Math.LN2 + 0.5, 60, ramp)).toBeCloseTo(5);
  });
});
