import { describe, expect, it } from "bun:test";
import {
  revealed,
  shownWindow,
  viewportOf,
  windowAt,
  windowOf,
} from "@/registry/primitives/waveform/window.ts";

describe("the window shown", () => {
  it("stops against an end of the audio, at its own length", () => {
    expect(windowAt(-2, 10, 100)).toStrictEqual([0, 10]);
    expect(windowAt(95, 10, 100)).toStrictEqual([90, 100]);
    expect(windowAt(5, 200, 100)).toStrictEqual([0, 100]);
  });

  it("is the whole audio when nothing usable is asked", () => {
    expect(shownWindow(null, 8)).toStrictEqual([0, 8]);
    expect(shownWindow([4, 4], 8)).toStrictEqual([0, 8]);
    expect(shownWindow([Number.NaN, 4], 8)).toStrictEqual([0, 8]);
  });

  it("goes to a viewport and back", () => {
    const viewport = viewportOf([20, 40], 100, 500);
    expect(viewport).toStrictEqual({ x: -500, y: 0, zoom: 5 });
    expect(windowOf(viewport, 100, 500)).toStrictEqual([20, 40]);
  });

  it("is the whole audio over a surface with no width", () => {
    expect(windowOf({ x: -10, zoom: 2 }, 100, 0)).toStrictEqual([0, 100]);
  });

  it("moves only as far as showing a position needs", () => {
    expect(revealed([20, 40], 30, 100)).toStrictEqual([20, 40]);
    expect(revealed([20, 40], 10, 100)).toStrictEqual([10, 30]);
    expect(revealed([20, 40], 45, 100)).toStrictEqual([25, 45]);
  });
});
