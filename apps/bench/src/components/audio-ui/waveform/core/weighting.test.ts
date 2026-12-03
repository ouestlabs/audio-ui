import { describe, expect, it } from "bun:test";
import {
  aWeighting,
  kWeightingAt,
  WEIGHTINGS,
  weightingGain,
} from "./weighting";

describe("the weightings", () => {
  it("weighs A as IEC 61672-1's table does, within a tenth of a decibel or so", () => {
    const table: [number, number][] = [
      [31.5, -39.4],
      [100, -19.1],
      [1000, 0],
      [2000, 1.2],
      [4000, 1],
      [10_000, -2.5],
      [16_000, -6.6],
    ];
    for (const [hz, db] of table) {
      expect(Math.abs(aWeighting(hz) - db)).toBeLessThan(0.15);
    }
  });

  it("weighs K by the BS.1770 shelf and high-pass, at the sample rate given", () => {
    expect(kWeightingAt(1000)).toBeCloseTo(0.7, 1);
    expect(kWeightingAt(10_000)).toBeCloseTo(4, 0);
    expect(kWeightingAt(20)).toBeLessThan(-12);
    expect(kWeightingAt(30_000, 44_100)).toBe(Number.NEGATIVE_INFINITY);
  });

  it("says nothing of no weighting, and nothing below 0 Hz", () => {
    expect(WEIGHTINGS).toStrictEqual(["none", "a", "k"]);
    expect(weightingGain("none", 50)).toBe(0);
    expect(weightingGain("a", 1000)).toBeCloseTo(0, 2);
    expect(weightingGain("k", 1000)).toBeCloseTo(0.7, 1);
    expect(aWeighting(0)).toBe(Number.NEGATIVE_INFINITY);
  });
});
