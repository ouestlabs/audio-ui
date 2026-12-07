import { describe, expect, it } from "bun:test";
import { createTimeAxis } from "@/models/axis";
import { createPitchAxis, createPlane, createValueAxis } from "@/models/plane";

describe("the pitch axis", () => {
  it("lays pitches out a row each, the highest on top", () => {
    const pitches = createPitchAxis({ max: 72, min: 60 });
    expect(pitches.state()).toStrictEqual({
      height: 156,
      rowHeight: 12,
      rows: 13,
    });
    expect([pitches.placeOf(72), pitches.placeOf(60)]).toStrictEqual([0, 144]);
    expect([
      pitches.pitchAt(0),
      pitches.pitchAt(150),
      pitches.pitchAt(999),
    ]).toStrictEqual([72, 60, 60]);
  });

  it("zooms a row's height between its bounds", () => {
    const pitches = createPitchAxis({ max: 127, min: 0 });
    pitches.zoomTo(100);
    expect(pitches.state().rowHeight).toBe(32);
    pitches.zoomTo(1);
    expect(pitches.state().rowHeight).toBe(6);
  });

  it("zooms around a place: the pitch under it stays under it", () => {
    const pitches = createPitchAxis({ max: 72, min: 60 });
    // 30 px down a view scrolled 40 px: 70 px from the top, the row of 67.
    const scroll = pitches.zoomAround(2, 30, 40);
    expect(pitches.state().rowHeight).toBe(24);
    expect(pitches.pitchAt(scroll + 30)).toBe(67);
    expect(scroll).toBe(90);
  });

  it("opens on the notes: the scroll that centers them", () => {
    const pitches = createPitchAxis({ max: 108, min: 21 });
    const scroll = pitches.scrollToShow([64, 67], 200);
    const middle = scroll + 100;
    expect(pitches.pitchAt(middle)).toBeGreaterThanOrEqual(64);
    expect(pitches.pitchAt(middle)).toBeLessThanOrEqual(67);
    expect(pitches.scrollToShow([108], 200)).toBe(0);
  });
});

describe("the value axis", () => {
  it("graduates a log range in 1, 2, 5 per decade, written in its unit", () => {
    const cutoff = createValueAxis({
      max: 20_000,
      min: 20,
      scale: "log",
      unit: "Hz",
    });
    expect(cutoff.ticks().map((tick) => tick.label)).toStrictEqual([
      "20 Hz",
      "50 Hz",
      "100 Hz",
      "200 Hz",
      "500 Hz",
      "1 kHz",
      "2 kHz",
      "5 kHz",
      "10 kHz",
      "20 kHz",
    ]);
    expect(cutoff.positionOf(200)).toBeCloseTo(1 / 3, 6);
    expect(cutoff.ticks(160).map((tick) => tick.label)).toStrictEqual([
      "20 Hz",
      "100 Hz",
      "1 kHz",
      "10 kHz",
      "20 kHz",
    ]);
  });

  it("always graduates both ends of a range, even closer than the spacing", () => {
    const cutoff = createValueAxis({
      max: 20_000,
      min: 20,
      scale: "log",
      unit: "Hz",
    });
    const labels = cutoff.ticks(162).map((tick) => tick.label);
    expect(labels.at(0)).toBe("20 Hz");
    expect(labels.at(-1)).toBe("20 kHz");
  });

  it("graduates a linear range in even steps", () => {
    const gain = createValueAxis({ max: 6, min: -60, unit: "dB" });
    expect(gain.ticks().map((tick) => tick.value)).toStrictEqual([
      -60, -40, -20, 0,
    ]);
  });
});

describe("the plane", () => {
  it("reads the point under a place, and places a point, on both axes", () => {
    const time = createTimeAxis({ duration: 16 });
    time.measure(320);
    const roll = createPlane({
      x: time,
      y: createPitchAxis({ max: 72, min: 60 }),
    });
    expect(roll.pointAt(40, 13)).toStrictEqual({ beat: 2, y: 71 });
    expect(roll.placeOf({ beat: 4, y: 60 })).toStrictEqual({ x: 80, y: 144 });
    const automation = createPlane({
      height: 100,
      x: time,
      y: createValueAxis({ max: 20_000, min: 20, scale: "log", unit: "Hz" }),
    });
    expect(automation.pointAt(0, 0).y).toBe(20_000);
    expect(automation.placeOf({ beat: 0, y: 20 }).y).toBe(100);
  });

  it("draws a grid line at each preferred frequency of a log range, the decades major", () => {
    const cutoff = createValueAxis({
      max: 20_000,
      min: 20,
      scale: "log",
      unit: "Hz",
    });
    const lines = cutoff.lines();
    expect(lines.length).toBe(10);
    expect(lines.filter((line) => line.major).length).toBe(3);
    expect(lines.at(0)?.position).toBe(0);
    expect(lines.at(-1)?.position).toBe(1);
  });
});
