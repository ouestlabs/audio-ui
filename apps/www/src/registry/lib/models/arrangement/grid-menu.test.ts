import { describe, expect, it } from "bun:test";
import { createTimeAxis } from "../axis";
import { createGrid } from "../grid";
import { bindGrid } from "./grid-menu";

describe("the grid's button", () => {
  it("says the step a zoom crosses to in the text it already has", () => {
    const axis = createTimeAxis({ duration: 32 });
    axis.measure(800);
    const grid = createGrid(axis);
    const root = document.body.appendChild(document.createElement("div"));
    root.appendChild(document.createElement("div")).dataset.gridMenu = "";
    const stop = bindGrid(root, grid, axis);
    try {
      const name = root.querySelector("button span:last-child");
      const text = name?.firstChild;
      const before = grid.stepName();
      expect(text?.textContent).toBe(before);
      axis.zoomTo(400);
      expect(grid.stepName()).not.toBe(before);
      // The same node, rewritten: a node put in its place makes the page check its `:has()` rules again.
      expect(name?.firstChild).toBe(text ?? null);
      expect(text?.textContent).toBe(grid.stepName());
    } finally {
      stop();
      root.remove();
    }
  });
});
