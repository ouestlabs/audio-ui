import { describe, expect, it } from "bun:test";
import {
  chanceMarks,
  scaleMarks,
  velocityMarks,
} from "@/registry/primitives/piano-roll/scale.ts";

describe("the scale beside a velocity lane", () => {
  it("labels only the ends of a lane too short for a step", () => {
    expect(velocityMarks(20)).toStrictEqual([127, 1]);
    expect(chanceMarks(20)).toStrictEqual([100, 0]);
  });

  it("labels more values as the lane grows taller", () => {
    expect(velocityMarks(40)).toStrictEqual([127, 64, 1]);
    expect(velocityMarks(56)).toStrictEqual([127, 96, 64, 32, 1]);
    expect(velocityMarks(120)).toStrictEqual([
      127, 112, 96, 80, 64, 48, 32, 16, 1,
    ]);
    expect(chanceMarks(30)).toStrictEqual([100, 50, 0]);
    expect(chanceMarks(56)).toStrictEqual([100, 75, 50, 25, 0]);
  });

  it("keeps the labels at least 13px apart", () => {
    for (let height = 20; height <= 480; height += 4) {
      const marks = velocityMarks(height);
      // The ends are always labeled: the gap that is kept is between the inner labels.
      for (let index = 1; index < marks.length - 2; index += 1) {
        const gap =
          (((marks[index] ?? 0) - (marks[index + 1] ?? 0)) * height) / 127;
        expect(gap).toBeGreaterThanOrEqual(13);
      }
    }
  });

  it("places each label by its share of the lane, with its text", () => {
    expect(scaleMarks("velocity", 240)[0]).toStrictEqual({
      at: 100,
      label: "127",
    });
    expect(scaleMarks("velocity", 240).at(-1)?.label).toBe("1");
    expect(scaleMarks("chance", 240)).toContainEqual({ at: 50, label: "50%" });
  });
});
