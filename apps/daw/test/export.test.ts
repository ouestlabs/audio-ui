import { describe, expect, test } from "bun:test";
import {
  dithers,
  exportRange,
  finishedChannels,
  normalizeTarget,
} from "@/lib/daw/export";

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

describe("EXP-004 dither", () => {
  test("below 32 bits a file of samples is dithered, unless dither is off", () => {
    expect(dithers({ bitDepth: 16, format: "wav" })).toBe(true);
    expect(dithers({ bitDepth: 24, dither: false, format: "wav" })).toBe(false);
    expect(dithers({ bitDepth: 32, format: "wav" })).toBe(false);
    expect(dithers({ bitrate: 320, format: "mp3" })).toBe(false);
  });

  test("a 16-bit file's samples move by about a step, no more", () => {
    const quiet = new Float32Array(4800).fill(0.25);
    const [out] = finishedChannels([quiet], 48_000, {
      bitDepth: 16,
      format: "wav",
    });
    const step = 1 / 32_768;
    const moved = [...(out ?? [])].map((value) => Math.abs(value - 0.25));
    expect(Math.max(...moved)).toBeLessThanOrEqual(2 * step + 1e-9);
    expect(moved.some((value) => value > 0)).toBe(true);
  });
});

describe("EXP-005 normalize", () => {
  test("each choice says what the render is brought to", () => {
    expect(normalizeTarget("off")).toBeUndefined();
    expect(normalizeTarget("peak")).toEqual({ peak: 0 });
    expect(normalizeTarget("-14")).toEqual({ ceiling: -1, lufs: -14 });
  });

  test("peak brings the loudest sample to 0 dBFS", () => {
    const half = Float32Array.from(
      { length: 4800 },
      (_, index) => Math.sin(index / 10) * 0.5
    );
    const [out] = finishedChannels([half], 48_000, {
      bitDepth: 32,
      format: "wav",
      normalize: "peak",
    });
    const loudest = Math.max(...[...(out ?? [])].map(Math.abs));
    expect(loudest).toBeCloseTo(1, 3);
  });
});
