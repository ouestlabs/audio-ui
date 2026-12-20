import { createParts } from "@ui-sdk/vue/primitive";
import { defineComponent, h, type VNodeChild } from "vue";
import {
  envelope,
  type PointState,
  type ShapeState,
} from "@/components/audio-ui/envelope/core";
import { cn } from "@/lib/utils";

/*
 * What the envelope wears in Vue: the same classes as `react` and `web` give
 * its parts. The page edits them here, in its own file.
 */
/**
 * How each part of the envelope is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the envelope's props: the React envelope
 * applies these classes, and `registry:build` writes them as plain CSS on the
 * parts for every other framework. The envelope, a frame around its plot, carries
 * `data-size`; a point's label, `data-below` when it sits under the point.
 */
export const envelopeParts = Object.freeze({
  envelope:
    "data-disabled:pointer-events-none data-disabled:opacity-50 data-disabled:cursor-not-allowed rounded-xl bg-muted/40 data-frame:border data-frame:border-transparent data-frame:bg-card data-frame:ring-1 data-frame:ring-foreground/10 transition-[color,border-color,box-shadow,opacity] duration-150 ease-out hover:bg-muted/60 data-frame:hover:bg-card data-frame:hover:ring-3 data-frame:hover:ring-ring/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 active:ring-3 active:ring-ring/50 data-frame:has-focus-visible:border-ring data-frame:active:border-ring motion-reduce:transition-none data-blocked:animate-[envelope-shake_280ms_linear] motion-reduce:data-blocked:animate-none [&_svg[data-blocked]]:animate-[envelope-shake_280ms_linear] motion-reduce:[&_svg[data-blocked]]:animate-none group/envelope box-border w-full cursor-crosshair touch-none select-none p-3.5",
  // The plot is what the points are placed in, inside the frame's padding.
  "envelope-plot": "relative size-full",
  "envelope-graph": "size-full overflow-visible",
  // The curve takes the paint of its svg (the area its fill, the line its stroke): the Vue and Svelte adapters draw it in the current color otherwise.
  "envelope-fill":
    "fill-primary/15 stroke-none [&_polyline]:[fill:inherit] [&_polyline]:[stroke:inherit]",
  "envelope-line":
    "stroke-primary stroke-2 [stroke-linejoin:round] [&_polyline]:[stroke:inherit]",
  "envelope-segment":
    "size-3 rounded-full border border-primary bg-background shadow-xs transition-[box-shadow,opacity] hover:ring-4 hover:ring-ring/30 focus-visible:ring-3 focus-visible:ring-ring/50 data-dragging:ring-4 data-dragging:ring-ring/30 data-flat:hidden motion-reduce:transition-none group/envelope-segment cursor-ns-resize opacity-0 outline-none after:absolute after:-inset-2 pointer-coarse:opacity-100 pointer-coarse:after:-inset-4 group-focus-within/envelope:opacity-100 group-hover/envelope:opacity-100 data-dragging:opacity-100",
  "envelope-segment-value":
    "rounded-full bg-popover px-1.5 py-0.5 font-mono text-[10px] text-popover-foreground shadow-md ring-1 ring-foreground/10 -translate-x-1/2 pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden whitespace-nowrap group-data-dragging/envelope-segment:block",
  "envelope-point":
    "rounded-full border-2 border-primary bg-background shadow-xs data-selected:bg-primary transition-[box-shadow] duration-150 ease-out hover:ring-4 hover:ring-ring/30 focus-within:ring-3 focus-within:ring-ring/50 data-dragging:ring-4 data-dragging:ring-ring/30 motion-reduce:transition-none data-blocked:animate-[envelope-shake_280ms_linear] motion-reduce:data-blocked:animate-none group/envelope-point size-4 cursor-grab data-dragging:bg-primary focus-visible:bg-primary touch-none select-none outline-none after:absolute after:-inset-2 pointer-coarse:after:-inset-3.5 active:cursor-grabbing",
  // Near the top the label goes under the point, so it stays inside the page.
  "envelope-point-value":
    "rounded-full bg-popover px-1.5 py-0.5 font-mono text-[10px] text-popover-foreground shadow-md ring-1 ring-foreground/10 -translate-x-1/2 pointer-events-none absolute left-1/2 z-10 hidden whitespace-nowrap group-hover/envelope-point:block group-data-dragging/envelope-point:block group-focus-visible/envelope-point:block not-data-below:bottom-full not-data-below:mb-2 data-below:top-full data-below:mt-2",
});

/** The parts whose look changes with the envelope's `data-size`, by size. */
export const envelopeSizes = Object.freeze({
  envelope: Object.freeze({
    default: "h-48",
    lg: "h-64",
    sm: "h-32",
  }),
});

/** Which element each part is. */
const parts = createParts(envelope, {
  fill: "svg",
  graph: "div",
  line: "svg",
  point: "div",
  root: "div",
  segment: "div",
});

const DEFAULT_STROKE_WIDTH = 2;
const DEFAULT_GRID_STEP = 0.25;
/** The frame's room for the end points, which the grid's lines are measured from. */
const INSET = "0.875rem";
/** Above this level a point's label sits under it, not over it. */
const LABEL_FLIP_ABOVE = 0.8;

type Domain = readonly [number, number];
type Snap = number | { x?: number; y?: number } | undefined;

/** A segment's bend as a signed percentage: positive holds the start of the segment, negative the end. */
const describeCurve = (curve = 0) =>
  `Curve ${curve > 0 ? "+" : ""}${Math.round(curve * 100)}%`;

/** A grid step, or the default one where an axis has none. */
const gridStep = (step: number | undefined) =>
  step && step > 0 ? step : DEFAULT_GRID_STEP;

/** A line every step of `snap` across and down, spread over the whole frame like a plot's. */
function gridLines(snap: Snap) {
  const [x, y] = typeof snap === "object" ? [snap.x, snap.y] : [snap, snap];
  const share = (step: number | undefined) =>
    `calc((100% - 2 * ${INSET}) * ${gridStep(step)})`;
  return {
    backgroundImage:
      "linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
    backgroundPosition: `${INSET} 0, 0 ${INSET}`,
    backgroundSize: `${share(x)} 100%, 100% ${share(y)}`,
  };
}

/** A share of the axis as a value in the axis's own units, to three significant digits. */
function describeAxis(share: number, domain?: Domain, unit = "") {
  const [min, max] = domain ?? [0, 100];
  const value = Number((min + share * (max - min)).toPrecision(3));
  const text = domain ? String(value) : `${Math.round(share * 100)}`;
  const suffix = domain ? unit : "%";
  return suffix === "%" ? `${text}%` : `${text} ${suffix}`.trim();
}

/** The numbers 0 to length - 1: a point has no name but its place. */
const indexes = (length: number) =>
  Array.from({ length: Math.max(length, 0) }, (_, index) => index);

/** The area under the curve, filled with its `color`. */
const polylineOf = (filled: boolean) => (scope: { state: ShapeState }) =>
  h("polyline", {
    fill: "inherit",
    points: scope.state.points,
    stroke: "inherit",
    ...(filled
      ? {}
      : {
          "stroke-linecap": "inherit",
          "stroke-linejoin": "inherit",
          "stroke-width": "inherit",
          style: "vector-effect: non-scaling-stroke",
        }),
  });

/**
 * The envelope, drawn as the React one is: a frame, a plot inside it with the
 * graph, a handle on each point and, with `curves`, one on each segment. Give
 * it `size`, `curves`, `frame`, `grid`, `xDomain`, `xUnit`, `yDomain`, `yUnit`,
 * `formatValue` and `getPointLabel`; the rest, such as `value`, `snap` and
 * `onValueChange`, goes to the envelope.
 */
export const Envelope = defineComponent(
  (
    props: {
      curves?: boolean;
      /** A point's value, from the point and its index. */
      formatValue?: (point: { x: number; y: number }, index: number) => string;
      frame?: boolean;
      /** The name of the point at `index`, as its handle is read. Defaults to "Point 2 of 5". */
      getPointLabel?: (index: number) => string;
      /** A grid of your own for the frame, in place of the lines of `snap`. */
      grid?: Record<string, string>;
      size?: keyof typeof envelopeSizes.envelope;
      xDomain?: Domain;
      xUnit?: string;
      yDomain?: Domain;
      yUnit?: string;
    },
    { attrs }
  ) =>
    () => {
      const size = props.size ?? "default";
      const curves = props.curves ?? true;
      const { class: extra, style, ...rest } = attrs;
      const describe = (point: { x: number; y: number }, index: number) =>
        props.formatValue
          ? props.formatValue(point, index)
          : `${describeAxis(point.x, props.xDomain, props.xUnit)} · ${describeAxis(point.y, props.yDomain, props.yUnit)}`;
      return h(
        parts.Root,
        {
          ...rest,
          class: cn(
            envelopeParts.envelope,
            envelopeSizes.envelope[size],
            extra as string
          ),
          "data-frame": props.frame ? "" : undefined,
          "data-size": size,
          "data-slot": "envelope",
          role: "group",
          style: {
            ...(props.grid ?? gridLines(rest.snap as Snap)),
            ...(typeof style === "object" ? style : undefined),
          },
        },
        {
          default: ({
            state,
          }: {
            state: { value: { x: number; y: number; curve?: number }[] };
          }) => {
            const points = state.value;
            return h(
              "div",
              {
                class: envelopeParts["envelope-plot"],
                "data-slot": "envelope-plot",
              },
              [
                h(
                  parts.Graph,
                  {
                    class: envelopeParts["envelope-graph"],
                    "data-slot": "envelope-graph",
                  },
                  {
                    default: (): VNodeChild[] => [
                      h(
                        parts.Fill,
                        {
                          class: envelopeParts["envelope-fill"],
                          "data-slot": "envelope-fill",
                          fill: "currentColor",
                          stroke: "none",
                        },
                        { default: polylineOf(true) }
                      ),
                      h(
                        parts.Line,
                        {
                          class: envelopeParts["envelope-line"],
                          "data-slot": "envelope-line",
                          fill: "none",
                          stroke: "currentColor",
                          "stroke-linecap": "round",
                          "stroke-linejoin": "round",
                          "stroke-width": DEFAULT_STROKE_WIDTH,
                        },
                        { default: polylineOf(false) }
                      ),
                    ],
                  }
                ),
                ...(curves
                  ? indexes(points.length - 1).map((index) =>
                      h(
                        parts.Segment,
                        {
                          "aria-label": `Curve ${index + 1}`,
                          class: envelopeParts["envelope-segment"],
                          "data-slot": "envelope-segment",
                          index,
                          key: `segment-${index}`,
                        },
                        {
                          default: () => [
                            h(
                              "span",
                              {
                                "aria-hidden": "true",
                                class: envelopeParts["envelope-segment-value"],
                                "data-slot": "envelope-segment-value",
                              },
                              describeCurve(points[index]?.curve)
                            ),
                          ],
                        }
                      )
                    )
                  : []),
                ...indexes(points.length).map((index) => {
                  const point = points[index];
                  if (!point) {
                    return null;
                  }
                  return h(
                    parts.Point,
                    {
                      "aria-label":
                        props.getPointLabel?.(index) ??
                        `Point ${index + 1} of ${points.length}`,
                      class: envelopeParts["envelope-point"],
                      "data-slot": "envelope-point",
                      getAriaValueText: describe,
                      index,
                      key: `point-${index}`,
                    },
                    {
                      default: (_scope: { state: PointState }) => [
                        h(
                          "span",
                          {
                            "aria-hidden": "true",
                            class: envelopeParts["envelope-point-value"],
                            "data-below":
                              point.y > LABEL_FLIP_ABOVE ? "" : undefined,
                            "data-slot": "envelope-point-value",
                          },
                          describe(point, index)
                        ),
                      ],
                    }
                  );
                }),
              ]
            );
          },
        }
      );
    },
  {
    inheritAttrs: false,
    name: "Envelope",
    props: [
      "curves",
      "formatValue",
      "frame",
      "getPointLabel",
      "grid",
      "size",
      "xDomain",
      "xUnit",
      "yDomain",
      "yUnit",
    ],
  }
);
