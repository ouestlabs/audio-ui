import { createParts, wrappedChild } from "@ui-sdk/web";
import {
  bandOf,
  curveOf,
  lineOf,
  type PlotAxis,
  type PlotState,
  plot,
  ticksOf,
} from "../core";

const SVG = "http://www.w3.org/2000/svg";

/** An element of the page's namespace with the attributes given. */
function make(
  tag: string,
  attributes: Record<string, string | number | undefined> = {},
  namespace?: string
) {
  const element = namespace
    ? document.createElementNS(namespace, tag)
    : document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== undefined) {
      element.setAttribute(name, String(value));
    }
  }
  return element;
}

const number = (part: Element, name: string) => {
  const value = part.getAttribute(name);
  return value === null || value === "" ? undefined : Number(value);
};

/** A stroke that keeps its width however the plot is stretched. */
const nonScaling = { style: "vector-effect: non-scaling-stroke" };

/**
 * The `<svg>` a drawing part holds, stretched over the plot: a custom element
 * cannot sit inside an `<svg>`, so the part is the box and this is its drawing.
 */
function layer(part: Element) {
  let found = part.querySelector(":scope > svg[data-plot='layer']");
  if (!found) {
    found = make(
      "svg",
      {
        "aria-hidden": "true",
        "data-plot": "layer",
        height: "100%",
        preserveAspectRatio: "none",
        style: "display:block;overflow:visible;position:absolute;inset:0",
        viewBox: "0 0 1 1",
        width: "100%",
      },
      SVG
    );
    part.append(found);
  }
  return found;
}

/** Writes a path into the layer of `part`, made on first use. */
function drawPath(part: Element, d: string) {
  const svg = layer(part);
  let path: Element | null = svg.querySelector("path");
  if (!path) {
    path = make("path", { "data-plot": "path", ...nonScaling }, SVG);
    svg.append(path);
  }
  if (path.getAttribute("d") !== d) {
    path.setAttribute("d", d);
  }
}

/** Replaces the children of the layer of `part` with one element, if it differs. */
function drawOne(part: Element, shape: Element) {
  const svg = layer(part);
  const known = svg.firstElementChild;
  if (known && known.outerHTML === shape.outerHTML) {
    return;
  }
  svg.replaceChildren(shape);
}

type Hosted = HTMLElement & { fn?: (x: number) => number };

/**
 * Draws what React renders as the children of each drawing part: the curves,
 * the lines, the bands and the grid, from the axes the plot holds. A live
 * trace is painted by the plot itself onto the path it is given here. The
 * plot connects before its parts are parsed, so it draws again once they bind.
 */
function drawParts(
  el: HTMLElement,
  instance: { get: () => object; subscribe: (l: () => void) => () => void }
) {
  const paint = () => {
    const { axes } = instance.get() as PlotState;
    drawCurves(el, axes);
    drawLines(el, axes);
    drawBands(el, axes);
    for (const part of el.querySelectorAll("audio-ui-plot-grid")) {
      drawGrid(part as HTMLElement, axes);
    }
  };
  queueMicrotask(paint);
  paint();
  // A curve told a new `fn` asks for a draw: its function is not state of the plot.
  el.addEventListener("plotredraw", paint);
  const stop = instance.subscribe(paint);
  return () => {
    stop();
    el.removeEventListener("plotredraw", paint);
  };
}

function drawCurves(el: HTMLElement, axes: PlotState["axes"]) {
  for (const part of el.querySelectorAll<Hosted>("audio-ui-plot-curve")) {
    const fillTo = number(part, "fill-to");
    drawPath(
      part,
      part.fn ? curveOf(axes, part.fn, number(part, "samples"), fillTo) : ""
    );
  }
  // A live trace is painted by the plot onto this path: it only has to be there.
  for (const part of el.querySelectorAll("audio-ui-plot-trace")) {
    drawPath(part, part.querySelector("path")?.getAttribute("d") ?? "");
  }
}

const axisOf = (part: Element) =>
  part.getAttribute("axis") === "y" ? "y" : "x";

function drawLines(el: HTMLElement, axes: PlotState["axes"]) {
  for (const part of el.querySelectorAll("audio-ui-plot-line")) {
    const { x1, x2, y1, y2 } = lineOf(
      axes,
      axisOf(part),
      number(part, "value") ?? 0
    );
    drawOne(part, make("line", { x1, x2, y1, y2, ...nonScaling }, SVG));
  }
}

function drawBands(el: HTMLElement, axes: PlotState["axes"]) {
  for (const part of el.querySelectorAll("audio-ui-plot-band")) {
    const { height, width, x, y } = bandOf(
      axes,
      axisOf(part),
      number(part, "from") ?? 0,
      number(part, "to") ?? 0
    );
    drawOne(part, make("rect", { height, width, x, y }, SVG));
  }
}

/** The grid's ticks as attributes of the part, as JSON: `x` and `y`, each `{ count, ticks, labels }`. */
function gridOptions(part: Element, name: string) {
  const value = part.getAttribute(name);
  return value ? JSON.parse(value) : undefined;
}

/** Draws the grid lines and their labels, again only when they changed. */
function drawGrid(part: HTMLElement, axes: PlotState["axes"]) {
  const columns = ticksOf(axes.x, gridOptions(part, "x"));
  const rows = ticksOf(axes.y, gridOptions(part, "y"));
  const signature = JSON.stringify([columns, rows]);
  if (part.getAttribute("data-drawn") === signature) {
    return;
  }
  part.setAttribute("data-drawn", signature);
  const svg = make(
    "svg",
    {
      "aria-hidden": "true",
      height: "100%",
      preserveAspectRatio: "none",
      style: "inset:0;overflow:visible;position:absolute",
      viewBox: "0 0 1 1",
      width: "100%",
    },
    SVG
  );
  for (const tick of columns) {
    svg.append(
      make(
        "line",
        {
          "data-axis": "x",
          "data-part": "line",
          "data-zero": tick.value === 0 ? "" : undefined,
          x1: tick.position,
          x2: tick.position,
          y1: 0,
          y2: 1,
          ...nonScaling,
        },
        SVG
      )
    );
  }
  for (const tick of rows) {
    svg.append(
      make(
        "line",
        {
          "data-axis": "y",
          "data-part": "line",
          "data-zero": tick.value === 0 ? "" : undefined,
          x1: 0,
          x2: 1,
          y1: 1 - tick.position,
          y2: 1 - tick.position,
          ...nonScaling,
        },
        SVG
      )
    );
  }
  const labels = [
    ...columns.map((tick) => ({
      axis: "x",
      style: `left:${tick.position * 100}%;position:absolute`,
      tick,
    })),
    ...rows.map((tick) => ({
      axis: "y",
      style: `position:absolute;top:${(1 - tick.position) * 100}%`,
      tick,
    })),
  ].flatMap(({ axis, style, tick }) => {
    if (tick.label === null) {
      return [];
    }
    const label = make("div", {
      "data-axis": axis,
      "data-part": "label",
      style,
    });
    label.textContent = tick.label;
    return [label];
  });
  part.replaceChildren(svg, ...labels);
}

/**
 * Makes a curve's `fn` a property that asks the plot to draw again when it is
 * set, keeping a function that was set before the element was upgraded.
 */
function observeFn(part: HTMLElement) {
  const host = part as Hosted;
  let held = host.fn;
  // biome-ignore lint/performance/noDelete: an own property set before the upgrade would shadow the accessor.
  delete host.fn;
  Object.defineProperty(host, "fn", {
    configurable: true,
    get: () => held,
    set: (next: Hosted["fn"]) => {
      held = next;
      host.dispatchEvent(new Event("plotredraw", { bubbles: true }));
    },
  });
}

const NAMES = ["aria-label", "aria-labelledby", "aria-describedby"];

/**
 * A handle holds a native `<input type="range">` for each axis it moves along,
 * which takes focus, the keys and the names. They are made here, named as the
 * React handle names them, and their own events stop at the plot, whose
 * events report the value with a reason.
 */
function composeHandle(el: HTMLElement) {
  if (el.querySelector("input")) {
    return;
  }
  const axis = el.getAttribute("axis") ?? "both";
  const handle = el.getAttribute("handle") ?? "";
  const label = el.getAttribute("aria-label");
  const host = el as HTMLElement & {
    getAriaLabel?: (axis: "x" | "y") => string | undefined;
    getAriaValueText?: (value: number, axis: "x" | "y") => string;
  };
  const nameOf = (along: "x" | "y") =>
    host.getAriaLabel?.(along) ??
    (label && axis === "both" ? `${label} ${along.toUpperCase()}` : label);
  const others = NAMES.filter((name) => name !== "aria-label").flatMap(
    (name) => {
      const value = el.getAttribute(name);
      return value === null ? [] : [[name, value] as const];
    }
  );
  for (const along of ["x", "y"] as const) {
    if (axis !== "both" && axis !== along) {
      continue;
    }
    const part = make(`audio-ui-plot-input-${along}`, {
      handle,
    }) as HTMLElement & Record<string, unknown>;
    part.getAriaLabel = () => nameOf(along);
    part.getAriaValueText = host.getAriaValueText;
    const input = make("input");
    for (const [name, value] of others) {
      input.setAttribute(name, value);
    }
    for (const type of ["input", "change"]) {
      input.addEventListener(type, (event) => event.stopPropagation());
    }
    part.append(input);
    el.append(part);
  }
  for (const name of NAMES) {
    el.removeAttribute(name);
  }
}

const jsonAttribute = (value: string | null) =>
  value ? JSON.parse(value) : undefined;

/** The whole web adapter of the plot: a tag for each part, and how attributes read. */
export const parts = createParts(plot, {
  band: { display: "block", tag: "audio-ui-plot-band" },
  curve: {
    display: "block",
    render: observeFn,
    tag: "audio-ui-plot-curve",
  },
  cursor: { display: "block", tag: "audio-ui-plot-cursor" },
  "cursor-readout": { display: "block", tag: "audio-ui-plot-cursor-readout" },
  dot: { display: "block", tag: "audio-ui-plot-dot" },
  grid: { display: "block", tag: "audio-ui-plot-grid" },
  handle: {
    display: "block",
    properties: ["defaultValue", "getAriaLabel", "getAriaValueText", "value"],
    render: composeHandle,
    tag: "audio-ui-plot-handle",
  },
  "input-x": {
    display: "contents",
    properties: ["getAriaLabel", "getAriaValueText"],
    tag: "audio-ui-plot-input-x",
    target: wrappedChild("input"),
  },
  "input-y": {
    display: "contents",
    properties: ["getAriaLabel", "getAriaValueText"],
    tag: "audio-ui-plot-input-y",
    target: wrappedChild("input"),
  },
  line: { display: "block", tag: "audio-ui-plot-line" },
  mark: { display: "block", tag: "audio-ui-plot-mark" },
  root: {
    api: ["reset", "setValue"],
    display: "block",
    events: { onValueChange: "input", onValueCommit: "change" },
    kinds: { scaleX: jsonAttribute, scaleY: jsonAttribute },
    render: drawParts,
    tag: "audio-ui-plot",
  },
  trace: {
    display: "block",
    properties: ["source"],
    tag: "audio-ui-plot-trace",
  },
});

export type { PlotAxis };
