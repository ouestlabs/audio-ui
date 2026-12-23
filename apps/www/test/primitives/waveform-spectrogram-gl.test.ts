import { afterEach, expect, it, mock } from "bun:test";
import type { Options } from "gl-spectrogram";

/** What each channel's spectrogram was given, in order. */
let given: Options[] = [];
mock.module("gl-spectrogram", () => ({
  default: class {
    gl = {};
    pending = false;
    size = 2048;
    clear() {
      return this;
    }
    destroy() {
      given = [];
    }
    render() {
      return this;
    }
    update(options: Options) {
      given.push(options);
      return this;
    }
  },
}));

const { attachSpectrogramGl } = await import(
  "@/registry/lib/webgl/editor/spectrogram.ts"
);
const { SPECTROGRAM_LOOK } = await import(
  "@/registry/primitives/waveform/look.ts"
);

/** Waits for a draw asked for, or for the painter to have loaded what it draws with. */
const drawn = async () => {
  await new Promise((resolve) => setTimeout(resolve));
  await new Promise((resolve) => requestAnimationFrame(resolve));
};

let painter: ReturnType<typeof attachSpectrogramGl> | undefined;
afterEach(() => painter?.destroy());

it("gives its colours when they change alone: a ramp made anew at each step of a zoom takes longer than the drawing", async () => {
  const canvas = document.createElement("canvas");
  for (const [name, value] of [
    ["clientWidth", 400],
    ["clientHeight", 100],
  ] as const) {
    Object.defineProperty(canvas, name, { value });
  }
  document.body.appendChild(canvas);
  const look = { ...SPECTROGRAM_LOOK };
  painter = attachSpectrogramGl(canvas, {
    channels: [new Float32Array(1000), new Float32Array(1000)],
    duration: 1,
    frequencies: [0, 1],
    look,
    range: [0, 1],
    scale: "log",
  });
  await drawn();
  const colours = () => given.filter((options) => "color" in options).length;
  expect(colours()).toBe(2);
  const updates = given.length;
  painter.show([0, 0.5], [0, 1]);
  await drawn();
  expect(given.length).toBeGreaterThan(updates);
  expect(colours()).toBe(2);
  painter.wear({ ...look, map: "magma" });
  await drawn();
  expect(colours()).toBe(4);
});
