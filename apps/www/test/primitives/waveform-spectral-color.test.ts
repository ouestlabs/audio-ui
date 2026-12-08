import { describe, expect, it } from "bun:test";
import {
  measureSpectrum,
  octavePlace,
} from "@/registry/lib/engine/analysis/tint.ts";
import type { Rgba } from "@/registry/lib/webgl/editor/oklab.ts";
import { decode, oklab } from "@/registry/lib/webgl/editor/oklab.ts";
import {
  bandsColor,
  coloured,
  greyed,
} from "@/registry/lib/webgl/editor/spectral-color.ts";
import { SPECTRAL_COLORS } from "@/registry/primitives/waveform/look.ts";

const RATE = 48_000;
/** A 1024-sample frame's 513 bins, 46.875 Hz apart. */
const BINS = 513;
const STEP = RATE / 1024;

/** A spectrum in dB: `floor` everywhere, and each peak given at its bin. */
function spectrum(peaks: [number, number][], floor = -200) {
  const db = new Float32Array(BINS).fill(floor);
  for (const [hz, level] of peaks) {
    db[Math.round(hz / STEP)] = level;
  }
  return db;
}

const chroma = ([r, g, b]: Rgba) => {
  const [, a, bb] = oklab([r, g, b].map(decode));
  return Math.hypot(a, bb);
};

describe("what a stretch holds in frequency", () => {
  it("places frequencies on the octaves from 100 Hz to 10 kHz", () => {
    expect(octavePlace(100)).toBe(0);
    expect(octavePlace(1000)).toBeCloseTo(0.5);
    expect(octavePlace(10_000)).toBe(1);
    expect(octavePlace(20)).toBe(0);
  });

  it("finds the loudest between bins, the centroid and the bands' amplitudes", () => {
    const tone = spectrum([[1000, 0]]);
    const measure = measureSpectrum(tone, RATE);
    expect(measure?.dominant).toBeCloseTo(
      octavePlace(Math.round(1000 / STEP) * STEP),
      3
    );
    expect(measure?.bands[0]).toBeCloseTo(0, 6);
    expect(measure?.bands[1]).toBeCloseTo(1, 6);
    expect(measure?.bands[2]).toBeCloseTo(0, 6);
    const split = measureSpectrum(
      spectrum([
        [300, 0],
        [8000, 0],
      ]),
      RATE
    );
    expect(split?.bands[0]).toBeCloseTo(Math.SQRT1_2);
    expect(split?.bands[2]).toBeCloseTo(Math.SQRT1_2);
    expect(split?.centroid).toBeGreaterThan(octavePlace(1000));
    const between = spectrum([[1000, 0]]);
    between[Math.round(1000 / STEP) + 1] = 0;
    const shifted = measureSpectrum(between, RATE)?.dominant ?? 0;
    expect(shifted).toBeCloseTo(
      octavePlace((Math.round(1000 / STEP) + 0.5) * STEP),
      3
    );
  });

  it("calls a tone tonal and noise not, and silence nothing", () => {
    expect(measureSpectrum(spectrum([[1000, 0]]), RATE)?.tonal).toBe(1);
    expect(
      measureSpectrum(new Float32Array(BINS).fill(-20), RATE)?.tonal
    ).toBeCloseTo(0, 5);
    expect(measureSpectrum(new Float32Array(BINS).fill(-120), RATE)).toBeNull();
  });
});

describe("a stretch's colours", () => {
  const ramp = (place: number): Rgba => [place, 0, 1 - place, 1];
  const measure = {
    bands: [1, 0.5, 0] as const,
    centroid: 0.25,
    dominant: 0.75,
    tonal: 0,
  };

  it("lists the ways one colour first", () => {
    expect(SPECTRAL_COLORS).toStrictEqual([
      "none",
      "bands",
      "layers",
      "centroid",
      "dominant",
    ]);
  });

  it("lays the bands out as layers, lows under mids under highs, as tall as their shares", () => {
    expect(coloured("layers", measure, ramp)).toStrictEqual([
      [ramp(0), 1],
      [ramp(0.5), 0.5],
      [ramp(1), 0],
    ]);
    expect(coloured("centroid", measure, ramp)).toStrictEqual([
      [ramp(0.25), 1],
    ]);
  });

  it("mixes the bands as light at one lightness, and greys a noisy dominant", () => {
    const [[mixed]] = coloured("bands", measure, ramp) as [[Rgba, number]];
    const [L] = oklab([mixed[0], mixed[1], mixed[2]].map(decode));
    expect(Math.abs(L - 0.78)).toBeLessThanOrEqual(0.02);
    expect(bandsColor([0, 0, 0])[3]).toBe(1);
    const [[grey]] = coloured("dominant", measure, ramp) as [[Rgba, number]];
    expect(chroma(grey)).toBeCloseTo(0, 5);
    expect(chroma(greyed(ramp(1), 1))).toBeCloseTo(chroma(ramp(1)), 3);
  });
});
