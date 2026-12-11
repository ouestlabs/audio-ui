import { describe, expect, it } from "bun:test";
import { checkServer, mount } from "@ui-sdk/core/testing";
import {
  bandOf,
  curveOf,
  lineOf,
  type PlotAxis,
  type PlotPoint,
  plot,
  positionOn,
  ticksOf,
  traceOf,
  valueOn,
} from "@/registry/primitives/plot/core.ts";

const markup =
  '<root aria-label="Filter"><handle handle="cutoff"><input-x handle="cutoff" aria-label="Cutoff"/><input-y handle="cutoff" aria-label="Gain"/></handle></root>';

const linear: PlotAxis = { max: 100, min: 0, scale: "linear" };
const log: PlotAxis = { max: 20_000, min: 20, scale: "log" };
const axes = { x: log, y: linear };

type Details = { cancel: () => void; handle: string; reason: string };

/** A plot with one handle, and what it reports. */
function handle(options: Record<string, unknown> = {}, extra = "") {
  const changes: { handle: string; reason: string; value: PlotPoint }[] = [];
  const commits: { reason: string; value: PlotPoint }[] = [];
  const view = mount(
    plot,
    {
      maxX: 100,
      maxY: 100,
      minX: 0,
      minY: 0,
      onValueChange: (value: PlotPoint, details: Details) => {
        changes.push({ handle: details.handle, reason: details.reason, value });
      },
      onValueCommit: (value: PlotPoint, details: { reason: string }) => {
        commits.push({ reason: details.reason, value });
      },
      ...options,
    },
    extra || markup
  );
  return { changes, commits, view };
}

const valueOfHandle = (view: ReturnType<typeof handle>["view"]) =>
  view.api.handleView(view.state, { handle: "cutoff" }).value;

describe("a curve's path", () => {
  it("samples a function once for the same axes, and again for another function or other axes", () => {
    let calls = 0;
    const fn = (hz: number) => {
      calls += 1;
      return Math.log10(hz) * 10;
    };
    const line = curveOf(axes, fn);
    const sampled = calls;
    expect(sampled).toBeGreaterThan(0);
    // The same axes, written anew: what the plot hands a curve at each render.
    expect(curveOf({ x: { ...log }, y: { ...linear } }, fn)).toBe(line);
    // An area under the same function closes the line it drew.
    expect(curveOf(axes, fn, undefined, 0)).toBe(`${line} L 1 1 L 0 1 Z`);
    expect(calls).toBe(sampled);
    curveOf({ x: log, y: { max: 50, min: 0, scale: "linear" } }, fn);
    expect(calls).toBeGreaterThan(sampled);
    const before = calls;
    curveOf(axes, (hz) => fn(hz));
    expect(calls).toBeGreaterThan(before);
  });
});

describe("the plot's axes", () => {
  it("place a value along a linear axis and bring it back", () => {
    expect(positionOn(linear, 25)).toBe(0.25);
    expect(valueOn(linear, 0.25)).toBe(25);
  });

  it("spread a logarithmic axis by decades, and round trip", () => {
    expect(positionOn(log, 20)).toBeCloseTo(0, 6);
    expect(positionOn(log, 20_000)).toBeCloseTo(1, 6);
    expect(positionOn(log, 632.455_532)).toBeCloseTo(0.5, 4);
    expect(valueOn(log, positionOn(log, 440))).toBeCloseTo(440, 6);
  });

  it("fall back to even spacing when a log axis starts at zero", () => {
    const broken: PlotAxis = { max: 100, min: 0, scale: "log" };
    expect(positionOn(broken, 50)).toBe(0.5);
  });
});

describe("what a part draws", () => {
  it("puts a vertical line at its x position, across the whole height", () => {
    expect(lineOf(axes, "x", 20)).toStrictEqual({
      x1: 0,
      x2: 0,
      y1: 0,
      y2: 1,
    });
  });

  it("flips a horizontal line, as y goes up", () => {
    expect(lineOf(axes, "y", 25)).toStrictEqual({
      x1: 0,
      x2: 1,
      y1: 0.75,
      y2: 0.75,
    });
  });

  it("makes the same band whichever end comes first", () => {
    const forward = bandOf(axes, "y", 25, 75);
    expect(forward).toStrictEqual({ height: 0.5, width: 1, x: 0, y: 0.25 });
    expect(bandOf(axes, "y", 75, 25)).toStrictEqual(forward);
  });

  it("gives a grid the ticks asked for, and no label when told so", () => {
    const given = ticksOf(linear, { labels: false, ticks: [0, 50, 100] });
    expect(given.map((tick) => tick.value)).toStrictEqual([0, 50, 100]);
    expect(given.map((tick) => tick.position)).toStrictEqual([0, 0.5, 1]);
    expect(given.every((tick) => tick.label === null)).toBe(true);
    expect(ticksOf(linear, undefined)).toStrictEqual([]);
  });

  it("gives a grid ticks inside the range when it asks for a count", () => {
    const ticks = ticksOf(linear, { count: 5 });
    expect(ticks.length).toBeGreaterThan(1);
    for (const tick of ticks) {
      expect(tick.value).toBeGreaterThanOrEqual(0);
      expect(tick.value).toBeLessThanOrEqual(100);
    }
  });

  it("traces values as a path, and nothing for no values", () => {
    expect(traceOf(axes, [0, 50, 100]).length).toBeGreaterThan(0);
    expect(traceOf(axes, [])).toBe("");
  });
});

describe("a handle", () => {
  it("starts in the middle of the axes", () => {
    const { view } = handle();
    try {
      expect(valueOfHandle(view)).toStrictEqual({ x: 50, y: 50 });
    } finally {
      view.unmount();
    }
  });

  it("takes the arrows on its input, a hundredth of the axis each, and reports the keyboard", async () => {
    const { changes, commits, view } = handle();
    try {
      await view.keys("Tab", "ArrowRight");
      expect(valueOfHandle(view).x).toBeCloseTo(51, 6);
      await view.keys("ArrowUp");
      expect(valueOfHandle(view).y).toBeCloseTo(51, 6);
      expect(changes.at(-1)).toMatchObject({
        handle: "cutoff",
        reason: "keyboard",
      });
      expect(commits.at(-1)?.reason).toBe("keyboard");
    } finally {
      view.unmount();
    }
  });

  it("moves a tenth with Shift or Page Up", async () => {
    const { view } = handle();
    try {
      await view.keys("Tab", "Shift+ArrowRight");
      expect(valueOfHandle(view).x).toBeCloseTo(60, 6);
      await view.keys("PageUp");
      expect(valueOfHandle(view).y).toBeCloseTo(60, 6);
    } finally {
      view.unmount();
    }
  });

  it("goes to the ends of the axis with Home and End, and stays inside", async () => {
    const { view } = handle();
    try {
      await view.keys("Tab", "End");
      expect(valueOfHandle(view).x).toBe(100);
      await view.keys("ArrowRight");
      expect(valueOfHandle(view).x).toBe(100);
      await view.keys("Home");
      expect(valueOfHandle(view).x).toBe(0);
    } finally {
      view.unmount();
    }
  });

  it("goes back to its default with Delete, and reports a reset", async () => {
    const { changes, commits, view } = handle();
    try {
      await view.keys("Tab", "End", "Delete");
      expect(valueOfHandle(view)).toStrictEqual({ x: 50, y: 50 });
      expect(changes.at(-1)?.reason).toBe("reset");
      expect(commits.at(-1)?.reason).toBe("reset");
    } finally {
      view.unmount();
    }
  });

  it("keeps its value when the app refuses the change", async () => {
    const { commits, view } = handle({
      onValueChange: (_value: PlotPoint, details: Details) => details.cancel(),
    });
    try {
      await view.keys("Tab", "ArrowRight");
      expect(valueOfHandle(view)).toStrictEqual({ x: 50, y: 50 });
      expect(commits).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("does not answer a key when the plot is disabled", () => {
    const { changes, view } = handle({ disabled: true });
    try {
      expect(
        view.api.keyDown(
          "cutoff",
          new KeyboardEvent("keydown", { key: "ArrowRight" })
        )
      ).toBe(false);
      expect(changes).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("ignores a key that moves nothing, and says it did not take it", () => {
    const { changes, view } = handle();
    try {
      expect(
        view.api.keyDown("cutoff", new KeyboardEvent("keydown", { key: "a" }))
      ).toBe(false);
      expect(changes).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("moves along one axis only when it is bound to it", () => {
    const { view } = handle(
      {},
      '<root aria-label="Filter"><handle handle="cutoff" axis="x"><input-x handle="cutoff"/></handle></root>'
    );
    try {
      view.api.keyDown(
        "cutoff",
        new KeyboardEvent("keydown", { key: "ArrowUp" })
      );
      expect(valueOfHandle(view)).toStrictEqual({ x: 50, y: 50 });
      view.api.keyDown(
        "cutoff",
        new KeyboardEvent("keydown", { key: "ArrowRight" })
      );
      expect(valueOfHandle(view).x).toBeCloseTo(51, 6);
    } finally {
      view.unmount();
    }
  });

  it("follows a value typed into an input, as the input's own change", () => {
    const { changes, commits, view } = handle();
    try {
      view.api.typeAt("cutoff", "x", 0.25, new Event("change"));
      expect(valueOfHandle(view).x).toBe(25);
      expect(changes.at(-1)?.reason).toBe("input-change");
      expect(commits.at(-1)).toMatchObject({
        reason: "input-change",
        value: { x: 25 },
      });
    } finally {
      view.unmount();
    }
  });

  it("moves on a log axis by position, not by value", () => {
    const { view } = handle({ maxX: 20_000, minX: 20, scaleX: "log" }, markup);
    try {
      view.api.typeAt("cutoff", "x", 0.5, new Event("change"));
      expect(valueOfHandle(view).x).toBeCloseTo(632.455_532, 3);
    } finally {
      view.unmount();
    }
  });

  it("drags with the pointer over the plot, a share of its size, and commits where it ends", async () => {
    const { changes, commits, view } = handle();
    try {
      const box = {
        bottom: 100,
        height: 100,
        left: 0,
        right: 200,
        top: 0,
        width: 200,
        x: 0,
        y: 0,
      };
      view.root.getBoundingClientRect = () =>
        ({ ...box, toJSON: () => box }) as DOMRect;
      const part = view.part("handle");
      if (!part) {
        throw new Error("No handle.");
      }
      await view.drag(part, { by: { x: 20, y: -10 } });
      expect(valueOfHandle(view).x).toBeGreaterThan(50);
      expect(valueOfHandle(view).y).toBeGreaterThan(50);
      expect(changes.some((change) => change.reason === "drag")).toBe(true);
      expect(commits.at(-1)?.reason).toBe("drag");
    } finally {
      view.unmount();
    }
  });
});

describe("a handle's inputs", () => {
  it("read as sliders of 0 to 1 on each axis, only the first in the tab order", () => {
    const { view } = handle();
    try {
      const x = view.part("input-x") as HTMLInputElement | undefined;
      const y = view.part("input-y") as HTMLInputElement | undefined;
      expect(x?.type).toBe("range");
      expect(x?.getAttribute("aria-orientation")).toBe("horizontal");
      expect(y?.getAttribute("aria-orientation")).toBe("vertical");
      expect(x?.getAttribute("min")).toBe("0");
      expect(x?.getAttribute("max")).toBe("1");
      expect(x?.getAttribute("aria-valuetext")).toBe("50");
      expect(x?.hasAttribute("tabindex")).toBe(false);
      expect(y?.getAttribute("tabindex")).toBe("-1");
    } finally {
      view.unmount();
    }
  });
});

describe("the plot on the server", () => {
  it("renders with a handle", () => {
    checkServer(plot, { maxX: 100, maxY: 100, minX: 0, minY: 0 }, markup);
  });
});
