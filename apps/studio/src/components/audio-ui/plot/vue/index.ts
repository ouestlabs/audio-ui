import { createParts } from "@ui-sdk/vue/primitive";
import { type Component, defineComponent, h, type VNodeChild } from "vue";
import type {
  BandState,
  GridState,
  LineState,
  PathState,
  PlotHandleAxis,
} from "../core";
import { plot } from "../core";

/** Which element each part is. */
const parts = createParts(plot, {
  band: "svg",
  curve: "svg",
  cursor: "div",
  "cursor-readout": "div",
  dot: "div",
  grid: "div",
  handle: "div",
  "input-x": "input",
  "input-y": "input",
  line: "svg",
  mark: "div",
  root: "div",
  trace: "svg",
});

/** A path that keeps its width however the plot is stretched. */
const NON_SCALING = { vectorEffect: "non-scaling-stroke" } as const;

type State<Value> = { state: Value };

/** A part whose drawing is its state: the attributes go to the part, and `draw` writes its child. */
function drawn<Value>(
  Part: Component,
  name: string,
  draw: (state: Value) => VNodeChild
) {
  return defineComponent(
    (_props: object, { attrs }) =>
      () =>
        h(Part, attrs, {
          default: ({ state }: State<Value>) => draw(state),
        }),
    { inheritAttrs: false, name }
  );
}

const pathOf = ({ d }: PathState) =>
  h("path", { d, "data-plot": "path", style: NON_SCALING });

/** A curve across the plot: `y = fn(x)` in the axes' units. Style its `stroke` and `fill`. */
const Curve = drawn<PathState>(parts.Curve, "PlotCurve", pathOf);

/** A live line across the plot, drawn straight in the DOM from a source. Style its `stroke` and `fill`. */
const Trace = drawn<PathState>(parts.Trace, "PlotTrace", pathOf);

/** A straight line across the plot at a value. Style its `stroke`. */
const Line = drawn<LineState>(parts.Line, "PlotLine", ({ x1, x2, y1, y2 }) =>
  h("line", { style: NON_SCALING, x1, x2, y1, y2 })
);

/** A stretch of the plot between two values on one axis. Style its `fill`. */
const Band = drawn<BandState>(
  parts.Band,
  "PlotBand",
  ({ height, width, x, y }) => h("rect", { height, width, x, y })
);

/** Grid lines and their labels: `data-part="line"` and `data-part="label"`, each with `data-axis`. */
const Grid = drawn<GridState>(parts.Grid, "PlotGrid", ({ columns, rows }) => [
  h(
    "svg",
    {
      "aria-hidden": "true",
      height: "100%",
      preserveAspectRatio: "none",
      style: { inset: 0, overflow: "visible", position: "absolute" },
      viewBox: "0 0 1 1",
      width: "100%",
    },
    [
      ...columns.map((tick) =>
        h("line", {
          "data-axis": "x",
          "data-part": "line",
          "data-zero": tick.value === 0 ? "" : undefined,
          key: `x-${tick.value}`,
          style: NON_SCALING,
          x1: tick.position,
          x2: tick.position,
          y1: 0,
          y2: 1,
        })
      ),
      ...rows.map((tick) =>
        h("line", {
          "data-axis": "y",
          "data-part": "line",
          "data-zero": tick.value === 0 ? "" : undefined,
          key: `y-${tick.value}`,
          style: NON_SCALING,
          x1: 0,
          x2: 1,
          y1: 1 - tick.position,
          y2: 1 - tick.position,
        })
      ),
    ]
  ),
  ...columns.map((tick) =>
    tick.label === null
      ? null
      : h(
          "div",
          {
            "data-axis": "x",
            "data-part": "label",
            key: `x-${tick.value}`,
            style: { left: `${tick.position * 100}%`, position: "absolute" },
          },
          tick.label
        )
  ),
  ...rows.map((tick) =>
    tick.label === null
      ? null
      : h(
          "div",
          {
            "data-axis": "y",
            "data-part": "label",
            key: `y-${tick.value}`,
            style: {
              position: "absolute",
              top: `${(1 - tick.position) * 100}%`,
            },
          },
          tick.label
        )
  ),
]);

/**
 * A point on the plot that can be moved, in the axes' units, with a native
 * `<input type="range">` for each axis it moves along carrying the names.
 * Give it `axis`, `handle`, `getAriaLabel` and `getAriaValueText`; the rest,
 * such as `defaultValue` and `value`, goes to the handle.
 */
const Handle = defineComponent(
  (
    props: {
      axis?: PlotHandleAxis;
      /** Names each axis input. Defaults to `aria-label`, followed by "X" or "Y" when the handle moves along both. */
      getAriaLabel?: (axis: "x" | "y") => string | undefined;
      /** Returns an axis input's `aria-valuetext`, from its value. */
      getAriaValueText?: (value: number, axis: "x" | "y") => string;
      handle: string;
    },
    { attrs, slots }
  ) =>
    () => {
      const { "aria-label": label, ...rest } = attrs;
      const axis = props.axis ?? "both";
      const nameOf = (along: "x" | "y") =>
        props.getAriaLabel?.(along) ??
        (label && axis === "both"
          ? `${label} ${along.toUpperCase()}`
          : (label as string | undefined));
      const input = (Input: Component) =>
        h(Input, {
          getAriaLabel: nameOf,
          getAriaValueText: props.getAriaValueText,
          handle: props.handle,
        });
      return h(
        parts.Handle,
        { ...rest, axis, handle: props.handle },
        {
          default: ({ state }: State<object>) => [
            slots.default?.({ state }),
            axis === "y" ? null : input(parts.InputX),
            axis === "x" ? null : input(parts.InputY),
          ],
        }
      );
    },
  {
    inheritAttrs: false,
    name: "PlotHandle",
    props: ["axis", "getAriaLabel", "getAriaValueText", "handle"],
  }
);

export const Plot = {
  Band,
  Curve,
  Cursor: parts.Cursor,
  CursorReadout: parts.CursorReadout,
  Dot: parts.Dot,
  Grid,
  Handle,
  Line,
  Mark: parts.Mark,
  Root: parts.Root,
  Trace,
};
