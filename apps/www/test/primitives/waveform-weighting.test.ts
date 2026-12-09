import { describe, expect, it } from "bun:test";
import {
  WEIGHED_LEAF,
  weighedLeaves,
} from "@/registry/lib/engine/analysis/weighting.ts";
import { heardFades, heardShare } from "@/registry/lib/webgl/editor/wave.ts";

/** Two seconds of a full-scale tone at 48 kHz. */
const tone = (hz: number) =>
  Float32Array.from({ length: 96_000 }, (_, index) =>
    Math.sin((2 * Math.PI * hz * index) / 48_000)
  );

/** How loud a tone comes out, in decibels of what went in, once the filter has settled. */
async function gain(hz: number, weighting: "a" | "k") {
  const leaves = await weighedLeaves(tone(hz), weighting, 48_000);
  let sum = 0;
  let count = 0;
  for (let leaf = 100; leaf < leaves.length / 4; leaf += 1) {
    sum += leaves[leaf * 4 + 2] ?? 0;
    count += leaves[leaf * 4 + 3] ?? 0;
  }
  return 10 * Math.log10((2 * sum) / count);
}

describe("the weightings", () => {
  it("weigh a tone as IEC 61672-1's A and BS.1770's K do", async () => {
    expect(await gain(1000, "a")).toBeCloseTo(0, 1);
    expect(await gain(100, "a")).toBeCloseTo(-19.1, 0);
    expect(await gain(1000, "k")).toBeCloseTo(0.7, 1);
    expect(await gain(10_000, "k")).toBeCloseTo(4, 0);
    expect(await gain(20, "k")).toBeLessThan(-12);
  });

  it("give a leaf each 256 samples, the last one short, with no seam between two blocks", async () => {
    const samples = tone(1000).subarray(0, WEIGHED_LEAF * 2 + 10);
    const leaves = await weighedLeaves(samples, "k", 48_000);
    expect(leaves).toHaveLength(12);
    expect([leaves[3], leaves[7], leaves[11]]).toEqual([256, 256, 10]);
    const long = new Float32Array(512 * WEIGHED_LEAF + 1000).fill(1);
    const settled = await weighedLeaves(long, "k", 48_000);
    // The high-pass takes a steady level away: one begun again would let it through.
    expect(Math.abs(settled.at(-3) ?? 1)).toBeLessThan(0.01);
  });

  it("weigh the same samples once", () => {
    const samples = tone(440);
    const first = weighedLeaves(samples, "a", 48_000);
    expect(weighedLeaves(samples, "a", 48_000)).toBe(first);
    expect(weighedLeaves(samples, "k", 48_000)).not.toBe(first);
  });

  it("gives way to the samples as the view zooms in, as audio.js fades them", () => {
    expect(heardShare(256)).toBe(1);
    expect(heardShare(1024)).toBe(1);
    expect(heardShare(128)).toBeCloseTo(0.5);
    expect(heardShare(64)).toBe(0);
    expect(heardFades(1)).toStrictEqual([1, 0]);
    expect(heardFades(0)).toStrictEqual([0, 1]);
    const [weighted, samples] = heardFades(0.5);
    expect(weighted).toBe(0.75);
    expect(samples).toBe(0.75);
  });
});
