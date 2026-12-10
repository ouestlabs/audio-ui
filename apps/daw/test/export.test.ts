import { describe, expect, test } from "bun:test";
import { assembleTake, exportRange } from "@/lib/daw/export";

const CLIPS = [
  { id: "a", lane: "t", length: 8, start: 0 },
  { id: "b", lane: "t", length: 4, start: 12 },
];

describe("EXP-002 the range", () => {
  test("the song from its start to the end of its last clip", () => {
    expect(exportRange(CLIPS, 64, { from: 0, to: 0 })).toEqual({
      end: 16,
      start: 0,
    });
  });

  test("a stretch of time selected renders that stretch instead", () => {
    expect(exportRange(CLIPS, 64, { from: 4, to: 10 })).toEqual({
      end: 10,
      start: 4,
    });
  });

  test("a song with no clip renders its whole length", () => {
    expect(exportRange([], 64, { from: 2, to: 2 })).toEqual({
      end: 64,
      start: 0,
    });
  });
});

describe("a take of the main output", () => {
  test("its blocks end to end, cut to the frames asked", () => {
    const block = (value: number) => ({
      channels: [
        new Float32Array(4).fill(value),
        new Float32Array(4).fill(-value),
      ],
    });
    const [left, right] = assembleTake([block(1), block(2), block(3)], 10);
    expect([...(left ?? [])]).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 3, 3]);
    expect([...(right ?? [])]).toEqual([
      -1, -1, -1, -1, -2, -2, -2, -2, -3, -3,
    ]);
  });

  test("filled with silence where it is shorter", () => {
    const [only] = assembleTake([{ channels: [new Float32Array([1, 1])] }], 4);
    expect([...(only ?? [])]).toEqual([1, 1, 0, 0]);
  });
});
