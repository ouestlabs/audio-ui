import { describe, expect, it } from "bun:test";
import { barTicks, formatTime, placeOf, timeTicks } from "./ruler";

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
