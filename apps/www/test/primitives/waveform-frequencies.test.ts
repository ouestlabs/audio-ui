import { describe, expect, it } from "bun:test";
import {
  bandOf,
  formatFrequency,
  frequenciesAround,
  frequenciesIn,
  frequencyAt,
  frequencyMarks,
  frequencyViewport,
  shareOfFrequency,
  shownFrequencies,
} from "@/registry/primitives/waveform/frequencies.ts";

describe("the frequency axis", () => {
  it("spaces by octave from 20 Hz, or by hertz from 0, as gl-spectrogram does", () => {
    expect(frequencyAt("log", 0, 20_480)).toBeCloseTo(20);
    expect(frequencyAt("log", 0.5, 20_480)).toBeCloseTo(640);
    expect(frequencyAt("lin", 0.5, 20_000)).toBe(10_000);
    expect(
      shareOfFrequency("mel", frequencyAt("mel", 0.3, 22_050), 22_050)
    ).toBeCloseTo(0.3);
    expect(shareOfFrequency("erb", 0, 22_050)).toBe(0);
    expect(bandOf([0, 1], "log", 22_050)[1]).toBeCloseTo(22_050);
  });

  it("writes a frequency short, with no unit", () => {
    expect([52.3, 500, 1250, 20_000].map(formatFrequency)).toEqual([
      "52",
      "500",
      "1.25k",
      "20k",
    ]);
  });

  it("marks the roundest first, apart, from the top of the row down", () => {
    const marks = frequencyMarks([0, 1], "log", 20_480, 200);
    expect(marks[0]?.depth).toBeGreaterThanOrEqual(0);
    expect(marks.map(({ label }) => label)).toContain("1k");
    expect(Math.min(...marks.map(({ hz }) => hz))).toBeGreaterThanOrEqual(20);
    expect(marks.map(({ hz }) => hz)).toEqual(
      marks.map(({ hz }) => hz).toSorted((a, b) => b - a)
    );
    for (const [index, mark] of marks.entries()) {
      const next = marks[index + 1];
      if (next) {
        expect((next.depth - mark.depth) * 200).toBeGreaterThanOrEqual(18);
      }
    }
    // Zoomed in, finer ones come.
    expect(
      frequencyMarks([0, 1], "mel", 22_050, 200).every(({ hz }) => hz >= 10)
    ).toBe(true);
    const close = frequencyMarks([0.5, 0.6], "log", 20_480, 200);
    expect(close.length).toBeGreaterThan(2);
    const zoomed = frequencyMarks([0.569, 0.619], "log", 22_050, 100);
    expect(zoomed.map(({ label }) => label)).toContain("1.2k");
    expect(frequencyMarks([0, 1], "log", 20_480, 0)).toEqual([]);
  });
});

describe("the part of the axis shown", () => {
  it("stays inside the axis, zoomed in no more than 64 times", () => {
    expect(frequenciesAround(0.9, 0.5)).toStrictEqual([0.5, 1]);
    expect(frequenciesAround(0, 0.5)).toStrictEqual([0, 0.5]);
    expect(frequenciesAround(0.5, 4)).toStrictEqual([0, 1]);
    expect(frequenciesAround(0.5, 0)[1] - frequenciesAround(0.5, 0)[0]).toBe(
      1 / 64
    );
    expect(shownFrequencies(undefined)).toStrictEqual([0, 1]);
    expect(shownFrequencies([0.6, 0.2])).toStrictEqual([0, 1]);
  });

  it("goes to ui-sdk's viewport and back", () => {
    const shown = [0.25, 0.5] as const;
    const back = frequenciesIn(frequencyViewport(shown, 100), 100, [0, 1]);
    expect(back[0]).toBeCloseTo(0.25);
    expect(back[1]).toBeCloseTo(0.5);
    expect(frequenciesIn({ y: 0, zoom: 2 }, 0, shown)).toBe(shown);
  });
});
