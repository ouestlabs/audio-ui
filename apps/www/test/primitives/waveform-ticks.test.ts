import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mount } from "@ui-sdk/core/testing";
import { waveform } from "@/registry/primitives/waveform/core.ts";
import { recordDrawings } from "./drawn-canvas";

const { drawnOn } = recordDrawings();

/** Every part is laid out 400 px wide and 20 px tall: happy-dom lays out nothing. */
const LAID = { clientHeight: 20, clientWidth: 400 };
const own = Object.keys(LAID).map(
  (name) =>
    [
      name,
      Object.getOwnPropertyDescriptor(HTMLElement.prototype, name),
    ] as const
);

beforeEach(() => {
  for (const [name, value] of Object.entries(LAID)) {
    Object.defineProperty(HTMLElement.prototype, name, {
      configurable: true,
      get: () => value,
    });
  }
});

afterEach(() => {
  for (const [name, descriptor] of own) {
    if (descriptor) {
      Object.defineProperty(HTMLElement.prototype, name, descriptor);
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, name);
    }
  }
});

let view: { unmount: () => void } | undefined;
afterEach(() => view?.unmount());

/** Eight seconds of sound with its grid and its ruler, 400 px across. */
function make(options: Record<string, unknown> = {}) {
  const made = mount(
    waveform,
    { duration: 8, zoomable: true, ...options },
    '<root aria-label="Take"><control><grid/></control><ruler/></root>'
  );
  view = made;
  const canvasIn = (name: string) =>
    made.root.querySelector(
      `[data-slot="waveform-${name}"] canvas`
    ) as HTMLCanvasElement;
  return {
    api: made.api,
    grid: () => drawnOn(canvasIn("grid")),
    root: made.root,
    ruler: () => drawnOn(canvasIn("ruler")),
  };
}

describe("the waveform's grid", () => {
  it("draws no line at the window's edges: the frame around the sound draws them", () => {
    const { grid } = make();
    const across = grid().lines.map(({ x }) => x);
    expect(across.length).toBeGreaterThan(0);
    expect(across).not.toContain(0);
    expect(across).not.toContain(400);
  });

  it("draws a labelled time's line whole, one between them at half, a square of paper at a quarter", () => {
    const { grid, ruler } = make({ defaultFrameLook: { grid: "paper" } });
    const alphas = new Map(grid().lines.map(({ alpha, x }) => [x, alpha]));
    const [, second] = ruler().labels;
    expect(alphas.get((second?.x ?? 0) - 5)).toBe(1);
    expect(new Set(alphas.values())).toEqual(new Set([0.25, 0.5, 1]));
  });
});

describe("the waveform's ruler", () => {
  it("writes the times of the window shown, out of the page", () => {
    const { ruler } = make();
    expect(ruler().labels.slice(0, 2)).toEqual([
      { text: "0:00", x: 5 },
      { text: "0:02", x: 105 },
    ]);
    expect(ruler().written).toBe(0);
  });

  it("writes none where its look has ticks alone", () => {
    const { ruler } = make({ defaultFrameLook: { ruler: "ticks" } });
    expect(ruler().labels).toEqual([]);
    expect(ruler().lines.length).toBeGreaterThan(0);
  });
});

describe("a zoom of the waveform", () => {
  it("draws the grid and the ruler again with no element added, moved or removed", () => {
    const { grid, root, ruler, api } = make();
    const elements = root.querySelectorAll("*").length;
    const before = { grid: grid().draws, ruler: ruler().draws };
    api.setRange([2, 4]);
    expect(ruler().labels[0]).toEqual({ text: "0:02.0", x: 5 });
    expect(grid().draws).toBe(before.grid + 1);
    expect(ruler().draws).toBe(before.ruler + 1);
    expect(root.querySelectorAll("*").length).toBe(elements);
  });
});
