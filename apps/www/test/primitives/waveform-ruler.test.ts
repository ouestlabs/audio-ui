import { describe, expect, it } from "bun:test";
import {
  formatTime,
  rulerStep,
  rulerTicks,
} from "@/registry/primitives/waveform/ruler.ts";

describe("the time ruler", () => {
  it("steps by 1, 2 or 5, wide enough for a label", () => {
    // 8 s over 800 px: 64 px are 0.64 s, so 1 s.
    expect(rulerStep(8, 800)).toStrictEqual({ parts: 5, step: 1 });
    expect(rulerStep(16, 800)).toStrictEqual({ parts: 4, step: 2 });
    expect(rulerStep(40, 800)).toStrictEqual({ parts: 5, step: 5 });
  });

  it("steps in minutes past half a minute", () => {
    expect(rulerStep(600, 800).step).toBe(60);
    expect(rulerStep(1200, 800).step).toBe(120);
  });

  it("writes the decimals the step needs", () => {
    expect(formatTime(5, 1)).toBe("0:05");
    expect(formatTime(65.5, 0.5)).toBe("1:05.5");
    expect(formatTime(0.25, 0.05)).toBe("0:00.25");
  });

  it("labels the major ticks of the window shown", () => {
    const ticks = rulerTicks([1.5, 3.5], 128);
    expect(
      ticks.filter((tick) => tick.label).map((tick) => tick.label)
    ).toEqual(["0:02", "0:03"]);
    expect(ticks[0]?.value).toBeCloseTo(1.6);
  });

  it("has none with nothing to show", () => {
    expect(rulerTicks([0, 0], 100)).toStrictEqual([]);
    expect(rulerTicks([0, 8], 0)).toStrictEqual([]);
  });
});

describe("a time written over a window of no length", () => {
  it("has no decimals for a step of none, and six at most, never throwing", () => {
    expect(formatTime(1.5, 0)).toBe("0:02");
    expect(formatTime(1.5, Number.NaN)).toBe("0:02");
    expect(formatTime(1.5, 1e-200)).toBe("0:01.500000");
  });
});
