import { describe, expect, it } from "bun:test";
import {
  createSpectralStretches,
  measureStretch,
} from "@/registry/lib/engine/analysis/tint.ts";

const RATE = 48_000;
const tone = (hz: number, length = RATE) =>
  Float32Array.from({ length }, (_, index) =>
    Math.sin((2 * Math.PI * hz * index) / RATE)
  );

describe("the stretches a wave is coloured by", () => {
  it("reads a low, a middle and a high tone each in its band", () => {
    const bandOf = (hz: number) => {
      const bands: readonly number[] = measureStretch(
        tone(hz),
        4096,
        8192,
        RATE
      )?.bands ?? [0, 0, 0];
      return bands.indexOf(Math.max(...bands));
    };
    expect([bandOf(100), bandOf(1500), bandOf(8000)]).toStrictEqual([0, 1, 2]);
  });

  it("places a tone where it is on the octaves, and silence nowhere", () => {
    const measure = measureStretch(tone(1000), 4096, 8192, RATE);
    expect(measure?.dominant).toBeCloseTo(0.5, 2);
    expect(measure?.tonal).toBeGreaterThan(0.8);
    expect(measureStretch(new Float32Array(RATE), 0, 4096, RATE)).toBeNull();
    expect(measureStretch(tone(1000), RATE * 2, RATE * 3, RATE)).toBeNull();
  });

  it("cuts them on a grid of the samples, which a scroll leaves in place", () => {
    const tints = createSpectralStretches([tone(1000)], RATE);
    // 100 samples a px: the first power of two of 4 px or more.
    const first = tints(0, 0, 2000, 100);
    const next = tints(0, 300, 2300, 100);
    expect(first.map(({ from, to }) => [from, to])).toStrictEqual([
      [0, 512],
      [512, 1024],
      [1024, 1536],
      [1536, 2000],
    ]);
    expect(next[0]).toMatchObject({ from: 300, to: 512 });
    expect(next[1]?.measure).toBe(first[1]?.measure ?? null);
  });
});
