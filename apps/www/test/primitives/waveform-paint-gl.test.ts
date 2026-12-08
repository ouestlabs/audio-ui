import { describe, expect, it } from "bun:test";
import type Waveform from "gl-waveform";
import {
  drawPart,
  pieceShown,
  sampleRange,
  watchColor,
} from "@/registry/lib/webgl/editor/wave.ts";
import { laneRows } from "@/registry/primitives/waveform/paint.ts";

describe("the real waveform's geometry", () => {
  it("turns the stretch shown into samples of a channel", () => {
    // 10 s of 48000 Hz samples: seconds 2 to 4 are samples 96 000 to 192 000.
    expect(sampleRange([2, 4], 10, 480_000)).toStrictEqual([96_000, 192_000]);
  });

  it("shows the whole recording when the whole duration is the range", () => {
    expect(sampleRange([0, 8], 8, 1000)).toStrictEqual([0, 1000]);
  });

  it("asks for nothing of a recording with no length", () => {
    expect(sampleRange([0, 4], 0, 1000)).toStrictEqual([0, 0]);
  });

  it("draws nothing of a stretch of no length, as an empty sound shows", () => {
    const drawn: unknown[] = [];
    const lane = {
      update: (options: unknown) => {
        drawn.push(options);
        return lane;
      },
      render: () => lane,
    } as unknown as Waveform;
    const look = {
      color: "none",
      fill: "solid",
      lanes: "one",
      map: "gray",
      weighting: "none",
    } as const;
    const part = {
      amplitude: [-1, 1],
      left: 0,
      row: [0, 20],
      width: 100,
    } as const;
    const inks = { look, tones: () => ({ L: [], tone: () => [0, 0, 0, 1] }) };
    drawPart(
      [lane, undefined],
      0,
      { ...part, range: [0, 0] },
      "#000",
      inks as never
    );
    expect(drawn).toHaveLength(0);
    drawPart(
      [lane, undefined],
      0,
      { ...part, range: [0, 1] },
      "#000",
      inks as never
    );
    expect(drawn).toHaveLength(1);
  });

  it("divides the height among the channels, apart by a gap, with no pixel lost or doubled", () => {
    const rows = laneRows(101, 2);
    expect(rows).toStrictEqual([
      [0, 49],
      [53, 48],
    ]);
    const three = laneRows(308, 3);
    expect(three).toStrictEqual([
      [0, 100],
      [104, 100],
      [208, 100],
    ]);
  });

  it("gives one channel the whole height", () => {
    expect(laneRows(96, 1)).toStrictEqual([[0, 96]]);
  });
});

describe("a piece of the sound drawn elsewhere", () => {
  it("is on whole device pixels, with the stretch those show", () => {
    // 10 s over 100 px at a ratio of 2: a device pixel is 0.05 s.
    const piece = { from: [4, 6.01] as const, gain: 1, to: 3 };
    const shown = pieceShown(piece, [0, 10], 100, 2);
    expect(shown?.left).toBe(30);
    expect(shown?.width).toBe(20);
    expect(shown?.range[0]).toBeCloseTo(4);
    expect(shown?.range[1]).toBeCloseTo(6);
  });

  it("is cut by the window, and not drawn out of it", () => {
    const piece = { from: [4, 6] as const, gain: 1, to: 4 };
    expect(pieceShown(piece, [5, 10], 100, 1)).toMatchObject({
      left: 0,
      range: [5, 6],
      width: 20,
    });
    expect(pieceShown(piece, [7, 10], 100, 1)).toBeNull();
  });
});

describe("the colour the sound is drawn in", () => {
  it("is seen to change when a theme is switched around the canvas", async () => {
    const sheet = document.createElement("style");
    sheet.textContent =
      'canvas { color: rgb(0, 0, 0) } [data-color-scheme="dark"] canvas { color: rgb(255, 255, 255) }';
    const around = document.createElement("div");
    const canvas = document.createElement("canvas");
    around.appendChild(canvas);
    document.head.appendChild(sheet);
    document.body.appendChild(around);
    let changes = 0;
    const stop = watchColor(canvas, () => {
      changes += 1;
    });
    const settled = () => new Promise((resolve) => setTimeout(resolve, 10));
    try {
      around.setAttribute("class", "same-colour");
      await settled();
      expect(changes).toBe(0);
      around.setAttribute("data-color-scheme", "dark");
      await settled();
      expect(changes).toBe(1);
      stop();
      around.removeAttribute("data-color-scheme");
      await settled();
      expect(changes).toBe(1);
    } finally {
      around.remove();
      sheet.remove();
    }
  });
});
