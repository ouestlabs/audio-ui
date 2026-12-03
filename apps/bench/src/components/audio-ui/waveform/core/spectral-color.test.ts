import { describe, expect, it } from "bun:test";
import {
  bandEnergies,
  dominantFrequency,
  SPECTRAL_COLORS,
  spectralCentroid,
  spectralPosition,
} from "./spectral-color";

const RATE = 48_000;
/** 1025 bins from 0 Hz to 24 kHz, 23.4375 Hz apart. */
const COUNT = 1025;
const STEP = RATE / 2 / (COUNT - 1);

/** A spectrum with `level` at the bin of each frequency given, nothing elsewhere. */
function spectrum(peaks: [number, number][]) {
  const magnitudes = new Float32Array(COUNT);
  for (const [hz, level] of peaks) {
    magnitudes[Math.round(hz / STEP)] = level;
  }
  return magnitudes;
}

describe("a column coloured by its frequencies", () => {
  it("shares its energy between the low, mid and high bands", () => {
    const shares = bandEnergies(
      spectrum([
        [100, 1],
        [1000, 1],
      ]),
      RATE
    );
    expect(shares[0]).toBeCloseTo(0.5);
    expect(shares[1]).toBeCloseTo(0.5);
    expect(shares[2]).toBe(0);
    expect(bandEnergies(new Float32Array(COUNT), RATE)).toStrictEqual([
      0, 0, 0,
    ]);
  });

  it("finds the centroid between two peaks and the loudest between bins", () => {
    const centroid = spectralCentroid(
      spectrum([
        [1000, 1],
        [3000, 1],
      ]),
      RATE
    );
    expect(centroid).toBeCloseTo(2000, -1);
    const between = new Float32Array(COUNT);
    between[40] = 1;
    between[41] = 1;
    expect(dominantFrequency(between, RATE)).toBeCloseTo(40.5 * STEP, 5);
    expect(spectralCentroid(new Float32Array(COUNT), RATE)).toBeNull();
  });

  it("goes low for the bass, high for the treble, and nowhere in silence", () => {
    const bass = spectrum([[80, 1]]);
    const treble = spectrum([[8000, 1]]);
    expect(spectralPosition("bands", bass, RATE)).toBe(0);
    expect(spectralPosition("bands", treble, RATE)).toBe(1);
    expect(spectralPosition("dominant", bass, RATE) ?? 1).toBeLessThan(0.3);
    expect(spectralPosition("centroid", treble, RATE) ?? 0).toBeGreaterThan(
      0.7
    );
    expect(spectralPosition("none", bass, RATE)).toBeNull();
    expect(
      spectralPosition("dominant", new Float32Array(COUNT), RATE)
    ).toBeNull();
    expect(SPECTRAL_COLORS[0]).toBe("none");
  });
});
