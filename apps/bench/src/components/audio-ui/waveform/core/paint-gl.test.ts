import { describe, expect, it } from "bun:test";
import { laneRows, sampleRange, watchColor } from "./paint-gl";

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

describe("the colour the sound is drawn in", () => {
  it("is seen to change when a theme is switched around the canvas", async () => {
    const sheet = document.createElement("style");
    sheet.textContent =
      'canvas { color: rgb(0, 0, 0) } [data-color-scheme="dark"] canvas { color: rgb(255, 255, 255) }';
    const around = document.createElement("div");
    const canvas = document.createElement("canvas");
    around.append(canvas);
    document.head.append(sheet);
    document.body.append(around);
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
