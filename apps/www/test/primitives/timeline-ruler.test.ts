import { describe, expect, it } from "bun:test";
import {
  barNumbers,
  barTicks,
  formatTime,
  placeOf,
  timeTicks,
} from "@/registry/primitives/timeline/ruler.ts";

const common = { beatsPerBar: 4, beatUnit: 4 };
const labels = (ticks: { label: string | null }[]) =>
  ticks.flatMap(({ label }) => (label === null ? [] : [label]));

describe("the ruler in bars and beats", () => {
  it("names a place by bar, beat and quarter of a beat, as fine as the step", () => {
    expect(placeOf(0, 4, 4)).toBe("1");
    expect(placeOf(5, 1, 4)).toBe("2.2");
    expect(placeOf(4, 1, 4)).toBe("2");
    expect(placeOf(5.75, 0.25, 4)).toBe("2.2.4");
    expect(placeOf(5, 0.25, 4)).toBe("2.2");
  });

  it("labels every bar with beats between them when bars are roomy", () => {
    // 16 beats over 800 px: 50 px a beat, 200 a bar.
    const ticks = barTicks([0, 16], 800, common);
    expect(labels(ticks)).toEqual(["1", "2", "3", "4", "5"]);
    expect(ticks.slice(0, 5).map(({ value }) => value)).toEqual([
      0, 0.25, 0.5, 0.75, 1,
    ]);
  });

  it("labels beats when zoomed in, and bars by twos and more when zoomed out", () => {
    expect(labels(barTicks([0, 4], 800, common))).toEqual([
      "1",
      "1.2",
      "1.3",
      "1.4",
      "2",
    ]);
    // 256 beats over 800 px: 12.5 px a bar, labelled every 8 bars.
    const far = barTicks([0, 256], 800, common);
    expect(labels(far).slice(0, 3)).toEqual(["1", "9", "17"]);
    expect(far[1]?.value).toBe(4);
  });

  it("counts bars of the signature it is given", () => {
    expect(
      labels(barTicks([0, 24], 800, { beatsPerBar: 3, beatUnit: 4 }))
    ).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9"]);
  });

  it("draws nothing for a window or a width that is empty", () => {
    expect(barTicks([4, 4], 800, common)).toEqual([]);
    expect(barTicks([0, 4], 0, common)).toEqual([]);
  });
});

describe("the ruler in time", () => {
  it("puts its seconds on the beats they fall on", () => {
    // 120 beats a minute: a beat is half a second; 32 beats are 16 s over 800 px.
    const ticks = timeTicks([0, 32], 800, 120);
    const labelled = ticks.filter(({ label }) => label !== null);
    expect(labelled.slice(0, 3)).toEqual([
      { label: "0:00", value: 0 },
      { label: "0:02", value: 4 },
      { label: "0:04", value: 8 },
    ]);
  });

  it("says a time as minutes and seconds, as fine as the step", () => {
    expect(formatTime(75, 1)).toBe("1:15");
    expect(formatTime(1.5, 0.1)).toBe("0:01.5");
  });

  it("draws nothing without a tempo", () => {
    expect(timeTicks([0, 32], 800, 0)).toEqual([]);
  });
});

describe("the ruler through signature and tempo changes", () => {
  it("counts each signature's bars from where it starts", () => {
    // 4/4 for two bars, then 6/8: a bar of three quarter notes.
    const ticks = barTicks([0, 14], 1400, common, [
      { at: 8, beatUnit: 8, beatsPerBar: 6 },
    ]);
    expect(
      ticks.filter(({ label }) => label !== null && !label.includes("."))
    ).toEqual([
      { label: "1", value: 0 },
      { label: "2", value: 4 },
      { label: "3", value: 8 },
      { label: "4", value: 11 },
      { label: "5", value: 14 },
    ]);
    // Zoomed in, its beats are eighth notes: 3.2 is half a quarter note in.
    const close = barTicks([8, 11], 1200, common, [
      { at: 8, beatUnit: 8, beatsPerBar: 6 },
    ]);
    expect(close.find(({ label }) => label === "3.2")?.value).toBe(8.5);
  });

  it("writes no number over another where signatures are close, at any zoom", () => {
    // 4/4 with a bar of 7/8 and one of 6/8 in it, then the same again later.
    const changes = [
      { at: 32, beatUnit: 8, beatsPerBar: 7 },
      { at: 35.5, beatUnit: 8, beatsPerBar: 6 },
      { at: 38.5, ...common },
      { at: 98.5, beatUnit: 8, beatsPerBar: 7 },
      { at: 102, ...common },
    ];
    for (let perBeat = 0.5; perBeat < 120; perBeat *= 1.1) {
      const numbered = barTicks([0, 160], 160 * perBeat, common, changes)
        .filter(({ label }) => label !== null)
        .map(({ value }) => value * perBeat);
      const apart = numbered
        .slice(1)
        .map((at, index) => at - (numbered[index] as number));
      expect(Math.min(...apart)).toBeGreaterThanOrEqual(30);
    }
  });

  it("knows the bars it writes a number on, at any zoom", () => {
    const changes = [
      { at: 32, beatUnit: 4, beatsPerBar: 2 },
      { at: 34, ...common },
    ];
    const bars = [0, 4, 8, 12, 16, 20, 24, 28, 32, 34, 38, 42, 46, 50, 54, 58];
    for (let perBeat = 0.5; perBeat < 40; perBeat *= 1.1) {
      const numbered = barNumbers(common, changes, perBeat);
      const drawn = barTicks([0, 64], 64 * perBeat, common, changes)
        .filter(({ label }) => label !== null)
        .map(({ value }) => value);
      expect(bars.filter(numbered)).toEqual(
        bars.filter((at) => drawn.includes(at))
      );
    }
    expect(bars.filter(barNumbers(common, changes, 14))).not.toContain(32);
    expect(bars.filter(barNumbers(common, changes, 15))).toContain(32);
  });

  it("keeps the same numbers as the window scrolls", () => {
    const changes = [
      { at: 32, beatUnit: 8, beatsPerBar: 7 },
      { at: 35.5, ...common },
    ];
    const numbered = (start: number) =>
      barTicks([start, start + 100], 300, common, changes)
        .filter(({ label, value }) => label !== null && value < 100)
        .map(({ value }) => value);
    const whole = numbered(0);
    for (let start = 0; start < 60; start += 1) {
      expect(numbered(start)).toEqual(whole.filter((at) => at >= start));
    }
  });

  it("reads the time through a change of tempo", () => {
    // 120 for 8 quarter notes (4 s), then 60: each quarter note a second.
    const ticks = timeTicks([0, 16], 800, 120, [{ at: 8, bpm: 60 }]);
    const labelled = ticks.filter(({ label }) => label !== null);
    expect(labelled.slice(3, 7)).toEqual([
      { label: "0:03", value: 6 },
      { label: "0:04", value: 8 },
      { label: "0:05", value: 9 },
      { label: "0:06", value: 10 },
    ]);
  });
});

describe("a time written over a window of no length", () => {
  it("has no decimals for a step of none, and six at most, never throwing", () => {
    expect(formatTime(1.5, 0)).toBe("0:02");
    expect(formatTime(1.5, Number.NaN)).toBe("0:02");
    expect(formatTime(1.5, 1e-200)).toBe("0:01.500000");
  });
});
