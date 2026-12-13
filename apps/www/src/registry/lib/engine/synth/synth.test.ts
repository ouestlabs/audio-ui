import { describe, expect, test } from "bun:test";
import { synthSamples } from ".";

const RATE = 48_000;
const peakOf = (samples: Float32Array) =>
  samples.reduce((most, value) => Math.max(most, Math.abs(value)), 0);

describe("synthSamples", () => {
  test("renders audio.js's generators at the rate asked, as long as asked, and keeps each", () => {
    const kick = synthSamples(
      { drop: 2.75, duration: 0.3, freq: 40, kind: "membrane" },
      RATE
    );
    expect(kick).toHaveLength(0.3 * RATE);
    expect(peakOf(kick)).toBeGreaterThan(0.5);
    expect(
      synthSamples(
        { drop: 2.75, duration: 0.3, freq: 40, kind: "membrane" },
        RATE
      )
    ).toBe(kick);
    expect(synthSamples({ duration: 0.2, kind: "noise" }, RATE)).toHaveLength(
      0.2 * RATE
    );
  });

  test("makes a click a burst of a few milliseconds, and a pluck ring at its pitch", () => {
    const click = synthSamples({ amp: 0.4, freq: 1000, kind: "click" }, RATE);
    expect(click.length).toBeGreaterThan(0);
    expect(click.length / RATE).toBeLessThan(0.05);
    expect(peakOf(click)).toBeCloseTo(0.4, 1);
    const pluck = synthSamples(
      { duration: 0.2, freq: 480, kind: "pluck" },
      RATE
    );
    // Karplus-Strong repeats its loop of a period, a hundred samples at 480 Hz: like itself a period on, not half of one.
    const alike = (lag: number) => {
      let sum = 0;
      for (let index = 0; index < 4000; index += 1) {
        sum += (pluck[index] ?? 0) * (pluck[index + lag] ?? 0);
      }
      return sum;
    };
    expect(alike(100)).toBeGreaterThan(alike(50));
  });
});
