import { afterEach, describe, expect, it } from "bun:test";
import { cleanup, render } from "@testing-library/react";
import { createApp, h } from "vue";
import { PlotPrimitive as ReactPlot } from "../react";
import { Plot as VuePlot } from ".";

afterEach(cleanup);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const sine = (x: number) => 50 + 40 * Math.sin(x / 10);

/** The tags and `data-slot` of each element, in order: the shape of what was drawn. */
const shapeOf = (root: Element) =>
  [root, ...root.querySelectorAll("*")].map(
    (element) =>
      `${element.localName}[${element.getAttribute("data-slot") ?? ""}]`
  );

describe("the plot in Vue and in React, the same", () => {
  it("draws the same elements in the same order", async () => {
    const react = render(
      <ReactPlot.Root aria-label="Filter" maxX={100} maxY={100}>
        <ReactPlot.Grid x={{ count: 3 }} y={{ count: 3 }} />
        <ReactPlot.Band axis="x" from={20} to={40} />
        <ReactPlot.Curve fn={sine} />
        <ReactPlot.Line axis="y" value={50} />
        <ReactPlot.Handle
          aria-label="Cutoff"
          defaultValue={{ x: 50, y: 50 }}
          handle="cutoff"
        />
      </ReactPlot.Root>
    );
    const expected = shapeOf(react.container.firstElementChild as Element);
    cleanup();
    const host = document.createElement("div");
    document.body.append(host);
    const app = createApp({
      render: () =>
        h(
          VuePlot.Root,
          { "aria-label": "Filter", maxX: 100, maxY: 100 },
          {
            default: () => [
              h(VuePlot.Grid, { x: { count: 3 }, y: { count: 3 } }),
              h(VuePlot.Band, { axis: "x", from: 20, to: 40 }),
              h(VuePlot.Curve, { fn: sine }),
              h(VuePlot.Line, { axis: "y", value: 50 }),
              h(VuePlot.Handle, {
                "aria-label": "Cutoff",
                defaultValue: { x: 50, y: 50 },
                handle: "cutoff",
              }),
            ],
          }
        ),
    });
    app.mount(host);
    await wait(50);
    const drawn = shapeOf(host.firstElementChild as Element);
    app.unmount();
    host.remove();
    expect(drawn).toStrictEqual(expected);
    expect(drawn.length).toBeGreaterThan(10);
  });

  it("names the handle's two inputs the way React does", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const app = createApp({
      render: () =>
        h(
          VuePlot.Root,
          { "aria-label": "Filter" },
          {
            default: () =>
              h(VuePlot.Handle, {
                "aria-label": "Cutoff",
                defaultValue: { x: 0.5, y: 0.5 },
                handle: "cutoff",
              }),
          }
        ),
    });
    app.mount(host);
    await wait(50);
    const names = [...host.querySelectorAll("input")].map((input) =>
      input.getAttribute("aria-label")
    );
    app.unmount();
    host.remove();
    expect(names).toStrictEqual(["Cutoff X", "Cutoff Y"]);
  });
});
