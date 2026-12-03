import { describe, expect, it } from "bun:test";
import {
  bandOf,
  formatFrequency,
  frequencyAt,
  frequencyMarks,
  shareOfFrequency,
} from "./frequencies";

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
    const close = frequencyMarks([0.5, 0.6], "log", 20_480, 200);
    expect(close.length).toBeGreaterThan(2);
    expect(frequencyMarks([0, 1], "log", 20_480, 0)).toEqual([]);
  });
});
