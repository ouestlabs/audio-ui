import { describe, expect, test } from "bun:test";
import { swungTime } from "@/registry/lib/drums/drum-machine";

describe("swungTime", () => {
  test("leaves the even steps where they are and pushes the odd ones late, a third of a step at the most", () => {
    expect(swungTime(0, 0.25, 1)).toBe(0);
    expect(swungTime(0.5, 0.25, 1)).toBe(0.5);
    expect(swungTime(0.25, 0.25, 1)).toBeCloseTo(0.25 + 0.25 / 3, 9);
    expect(swungTime(0.25, 0.25, 0.5)).toBeCloseTo(0.25 + 0.25 / 6, 9);
  });

  test("straight at no amount, and never reorders two times", () => {
    expect(swungTime(0.3, 0.25, 0)).toBe(0.3);
    let last = -1;
    for (let time = 0; time < 2; time += 0.01) {
      const swung = swungTime(time, 0.25, 1);
      expect(swung).toBeGreaterThan(last);
      last = swung;
    }
  });
});
