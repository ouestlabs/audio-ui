import { describe, expect, it } from "bun:test";
import {
  bypassesGrid,
  clampFinite,
  type Grid,
  moveRange,
  nearestSnapPoint,
  normalizeRange,
  snapMove,
  snapRangeMove,
  snapSpanMove,
  snapToGrid,
  withoutSnapPoints,
  withSnapRadius,
} from "@/registry/primitives/grid.ts";

const grid: Grid = { offset: 0, step: 0.25 };
const limits = { duration: 16, minLength: 0.25 };

describe("a range", () => {
  it("orders its edges and keeps them on the timeline", () => {
    expect(normalizeRange([10, 2], 16)).toStrictEqual([2, 10]);
    expect(normalizeRange([-3, 40], 16)).toStrictEqual([0, 16]);
    expect(normalizeRange([Number.NaN, 4], 16)).toStrictEqual([0, 4]);
  });

  it("clamps a number, and takes the minimum for one that is not a number", () => {
    expect(clampFinite(5, 0, 3)).toBe(3);
    expect(clampFinite(Number.NaN, 1, 3)).toBe(1);
  });

  it("stops an edge short of the other by the minimum length", () => {
    expect(moveRange([2, 6], "start", 10, limits)).toStrictEqual([5.75, 6]);
    expect(moveRange([2, 6], "end", -10, limits)).toStrictEqual([2, 2.25]);
  });

  it("moves a whole range keeping its length, and stops at the ends", () => {
    expect(moveRange([2, 6], "both", 1, limits)).toStrictEqual([3, 7]);
    expect(moveRange([2, 6], "both", 100, limits)).toStrictEqual([12, 16]);
    expect(moveRange([2, 6], "both", -100, limits)).toStrictEqual([0, 4]);
  });
});

describe("snapping", () => {
  it("lands on the nearest grid line", () => {
    expect(snapToGrid(1.1, grid)).toBe(1);
    expect(snapToGrid(1.2, grid)).toBe(1.25);
  });

  it("counts lines from the offset", () => {
    expect(snapToGrid(1.1, { offset: 0.1, step: 0.5 })).toBe(1.1);
  });

  it("leaves a value alone with no grid", () => {
    expect(snapToGrid(1.13, { offset: 0, step: 0 })).toBe(1.13);
    expect(snapMove(1.13, 1, { offset: 0, step: 0 })).toBe(1.13);
  });

  it("prefers a snap point in reach to a grid line", () => {
    const pulled = { ...grid, points: [1.1], radius: 0.1 };
    expect(snapToGrid(1.05, pulled)).toBe(1.1);
    expect(nearestSnapPoint(1.05, pulled)).toBe(1.1);
    expect(nearestSnapPoint(2, pulled)).toBeNull();
  });

  it("takes the nearer of two snap points", () => {
    const pulled = { ...grid, points: [1, 1.08], radius: 0.2 };
    expect(nearestSnapPoint(1.07, pulled)).toBe(1.08);
  });

  it("gives a radius to points only when there are some", () => {
    expect(withSnapRadius(grid, 0.5)).toBe(grid);
    expect(withSnapRadius({ ...grid, points: [1] }, 0.5).radius).toBe(0.5);
  });

  it("moves something that starts between lines by a whole step, and not onto a line", () => {
    expect(snapMove(1.13 + 0.25, 1.13, grid)).toBeCloseTo(1.38, 6);
  });

  it("lets either edge of a span land on a point", () => {
    const pulled = { ...grid, points: [4], radius: 0.2 };
    expect(snapSpanMove(2.1, 2, 2, pulled)).toBe(2);
    expect(snapSpanMove(3.9, 3.9, 2, pulled)).toBe(4);
    expect(snapSpanMove(1.1, 1, 2, pulled)).toBe(1);
    expect(snapSpanMove(1.9, 1.9, 2.1, pulled)).toBeCloseTo(1.9, 6);
  });

  it("does not pull a thing onto its own edges", () => {
    const pulled = { ...grid, points: [2, 6], radius: 1 };
    expect(withoutSnapPoints(pulled, [2]).points).toStrictEqual([6]);
    expect(withoutSnapPoints(grid, [2])).toBe(grid);
  });

  it("snaps the edge being dragged, and keeps the range inside", () => {
    expect(snapRangeMove([2, 6], "end", 0.9, limits, grid)).toStrictEqual([
      2, 7,
    ]);
    expect(snapRangeMove([2, 6], "start", -100, limits, grid)).toStrictEqual([
      0, 6,
    ]);
    expect(snapRangeMove([2, 6], "both", 0.9, limits, grid)).toStrictEqual([
      3, 7,
    ]);
  });

  it("ignores the grid with Cmd or Ctrl held", () => {
    expect(bypassesGrid({ metaKey: true })).toBe(true);
    expect(bypassesGrid({ ctrlKey: true })).toBe(true);
    expect(bypassesGrid({})).toBe(false);
  });
});
