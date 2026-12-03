import { afterEach, describe, expect, it } from "bun:test";
import "./index";

let host: HTMLElement | undefined;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const sine = (x: number) => 50 + 40 * Math.sin(x / 10);

async function show() {
  host = document.createElement("div");
  document.body.append(host);
  const root = document.createElement("audio-ui-plot");
  root.setAttribute("aria-label", "Filter");
  Object.assign(root, { maxX: 100, maxY: 100, minX: 0, minY: 0 });
  const curve = document.createElement("audio-ui-plot-curve");
  Object.assign(curve, { fn: sine });
  const line = document.createElement("audio-ui-plot-line");
  line.setAttribute("axis", "y");
  line.setAttribute("value", "50");
  const band = document.createElement("audio-ui-plot-band");
  band.setAttribute("axis", "x");
  band.setAttribute("from", "20");
  band.setAttribute("to", "40");
  const grid = document.createElement("audio-ui-plot-grid");
  grid.setAttribute("x", JSON.stringify({ count: 3 }));
  grid.setAttribute("y", JSON.stringify({ count: 3 }));
  const handle = document.createElement("audio-ui-plot-handle");
  handle.setAttribute("handle", "cutoff");
  handle.setAttribute("aria-label", "Cutoff");
  Object.assign(handle, { defaultValue: { x: 50, y: 50 } });
  root.append(grid, band, curve, line, handle);
  host.append(root);
  await wait(150);
  return { band, curve, grid, handle, line, root };
}

afterEach(() => {
  host?.remove();
});

describe("the plot as a custom element", () => {
  it("draws a curve as a path in the plot's own box", async () => {
    const { curve } = await show();
    const d = curve.querySelector("path")?.getAttribute("d");
    expect(d?.startsWith("M")).toBe(true);
    expect(curve.querySelector("svg")?.getAttribute("viewBox")).toBe("0 0 1 1");
  });

  it("draws the curve again when its function is set", async () => {
    const { curve } = await show();
    const before = curve.querySelector("path")?.getAttribute("d");
    Object.assign(curve, { fn: () => 10 });
    await wait(10);
    const after = curve.querySelector("path")?.getAttribute("d");
    expect(after).not.toBe(before);
  });

  it("draws a line across the plot, and a band between two values", async () => {
    const { band, line } = await show();
    expect(line.querySelector("line")?.getAttribute("y1")).toBe("0.5");
    expect(band.querySelector("rect")?.getAttribute("width")).toBe("0.2");
  });

  it("draws the grid's lines and labels", async () => {
    const { grid } = await show();
    expect(
      grid.querySelectorAll("line[data-part='line']").length
    ).toBeGreaterThan(2);
    expect(grid.querySelectorAll("[data-part='label']").length).toBeGreaterThan(
      2
    );
  });

  it("gives a handle an input for each axis, named as the React handle names them", async () => {
    const { handle } = await show();
    const names = [...handle.querySelectorAll("input")].map((input) =>
      input.getAttribute("aria-label")
    );
    expect(names).toStrictEqual(["Cutoff X", "Cutoff Y"]);
    expect(handle.getAttribute("aria-label")).toBeNull();
  });

  it("moves a handle with the keys, and reports the plot's input event", async () => {
    const { handle, root } = await show();
    const seen: { handle: string; reason: string; x: number }[] = [];
    root.addEventListener("input", (event: Event) => {
      const { detail } = event as CustomEvent<{
        handle: string;
        reason: string;
        value: { x: number };
      }>;
      seen.push({
        handle: detail.handle,
        reason: detail.reason,
        x: detail.value.x,
      });
    });
    const input = handle.querySelector("input");
    input?.focus();
    const key = new KeyboardEvent("keydown", {
      bubbles: true,
      key: "ArrowRight",
    });
    Object.defineProperty(key, "isTrusted", { value: true });
    input?.dispatchEvent(key);
    await wait(30);
    expect(seen).toStrictEqual([
      { handle: "cutoff", reason: "keyboard", x: 51 },
    ]);
  });
});
