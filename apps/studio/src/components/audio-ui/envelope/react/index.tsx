import { createParts } from "@ui-sdk/react/primitive";
import { cva, type VariantProps } from "class-variance-authority";
import { type ComponentProps, type CSSProperties, useCallback } from "react";
import { cn } from "@/lib/utils";
import { envelope, type ShapeState } from "../core";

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

/**
 * The curve through the points: an `<svg>` over the graph, drawn in its
 * `color`. The stroke is set on the `<svg>`, where a class or a style reaches
 * it, and the line inside takes it from there.
 */
function Line({ strokeWidth, ...props }: ComponentProps<typeof parts.Line>) {
  return (
    <parts.Line
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={strokeWidth ?? DEFAULT_STROKE_WIDTH}
      {...props}
    >
      {({ points }: ShapeState) => (
        <polyline
          fill="inherit"
          points={points}
          stroke="inherit"
          strokeLinecap="inherit"
          strokeLinejoin="inherit"
          strokeWidth="inherit"
          style={{ vectorEffect: "non-scaling-stroke" }}
        />
      )}
    </parts.Line>
  );
}

/** The area under the curve: an `<svg>` over the graph, filled with its `color`, or with the fill its class or style gives it. */
function Fill(props: ComponentProps<typeof parts.Fill>) {
  return (
    <parts.Fill fill="currentColor" stroke="none" {...props}>
      {({ points }: ShapeState) => (
        <polyline fill="inherit" points={points} stroke="inherit" />
      )}
    </parts.Fill>
  );
}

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

const envelopeVariants = cva(envelopeParts.envelope, {
  defaultVariants: { size: "default" },
  variants: { size: envelopeSizes.envelope },
});

/** The frame's room for the end points, which the grid's lines are measured from. */
const INSET = "0.875rem";
const DEFAULT_GRID_STEP = 0.25;
/** A segment's bend as a signed percentage: positive holds the start of the segment, negative the end. */
const describeCurve = (curve = 0) =>
  `Curve ${curve > 0 ? "+" : ""}${Math.round(curve * 100)}%`;
/** Above this level a point's label sits under it, not over it. */
const LABEL_FLIP_ABOVE = 0.8;

/** A grid step, or the default one where an axis has none. */
const gridStep = (step: number | undefined) =>
  step && step > 0 ? step : DEFAULT_GRID_STEP;

/** A line every step of `snap` across and down, spread over the whole frame like a plot's: they sit on the data's own coordinates, so a point is on a line at 0, ¼, ½, ¾ and 1. */
function gridLines(
  snap: ComponentProps<typeof parts.Root>["snap"]
): CSSProperties {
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

/** The numbers 0 to length - 1: a point has no name but its place. */
const indexes = (length: number) =>
  Array.from({ length: Math.max(length, 0) }, (_, index) => index);

type Domain = readonly [number, number];

/** A share of the axis as a value in the axis's own units, to three significant digits. */
function describeAxis(share: number, domain?: Domain, unit = "") {
  const [min, max] = domain ?? [0, 100];
  const value = Number((min + share * (max - min)).toPrecision(3));
  const text = domain ? String(value) : `${Math.round(share * 100)}`;
  const suffix = domain ? unit : "%";
  return suffix === "%" ? `${text}%` : `${text} ${suffix}`.trim();
}

interface EnvelopeProps
  extends Omit<ComponentProps<typeof parts.Root>, "children">,
    VariantProps<typeof envelopeVariants> {
  /** Whether a handle on each segment bends it. @default true */
  curves?: boolean;
  /** Prints a point's value in the label that shows while it is dragged or focused, and in its accessible value text, from the point and its index. Defaults to the values in `xDomain` and `yDomain`, or percentages. */
  formatValue?: (point: { x: number; y: number }, index: number) => string;
  /** Draws the envelope on a card of its own: a border and a ring, for one that sits on the page itself. By default it has only a quiet surface. */
  frame?: boolean;
  /** The name of the point at `index`, as its handle is read: "Attack". Defaults to "Point 2 of 5". */
  getPointLabel?: (index: number) => string;
  /** A grid of your own for the frame, such as a plane's on a log scale, in place of the lines of `snap`. Laid on the plot, inside the frame's padding. */
  grid?: CSSProperties;
  /** The values the horizontal axis runs from and to, for the labels: `[0, 2000]` with `xUnit="ms"`. Unset, it reads in percent. */
  xDomain?: Domain;
  xUnit?: string;
  /** The values the vertical axis runs from and to, for the labels. */
  yDomain?: Domain;
  yUnit?: string;
}

/**
 * The frame has room inside it, so the first and last points sit within it
 * instead of on its edge. Drag a point to move it, the small handle on a
 * segment to bend it, and hold Shift for a fine drag. With `snap`, the grid's
 * lines are the snapping ones.
 */
export function Envelope({
  className,
  curves = true,
  frame = false,
  formatValue,
  getPointLabel,
  grid,
  size,
  snap,
  xDomain,
  xUnit,
  yDomain,
  yUnit,
  ...props
}: EnvelopeProps) {
  const describe = useCallback(
    (point: { x: number; y: number }, index: number) =>
      formatValue
        ? formatValue(point, index)
        : `${describeAxis(point.x, xDomain, xUnit)} · ${describeAxis(point.y, yDomain, yUnit)}`,
    [formatValue, xDomain, xUnit, yDomain, yUnit]
  );

  return (
    <parts.Root
      className={cn(envelopeVariants({ size }), className)}
      data-frame={frame ? "" : undefined}
      data-size={size ?? "default"}
      data-slot="envelope"
      role="group"
      snap={snap}
      style={grid ?? gridLines(snap)}
      {...props}
    >
      {({ value: points }) => (
        <div
          className={envelopeParts["envelope-plot"]}
          data-slot="envelope-plot"
        >
          <parts.Graph
            className={envelopeParts["envelope-graph"]}
            data-slot="envelope-graph"
          >
            <Fill
              className={envelopeParts["envelope-fill"]}
              data-slot="envelope-fill"
            />
            <Line
              className={envelopeParts["envelope-line"]}
              data-slot="envelope-line"
            />
          </parts.Graph>
          {curves
            ? indexes(points.length - 1).map((index) => (
                <parts.Segment
                  aria-label={`Curve ${index + 1}`}
                  className={envelopeParts["envelope-segment"]}
                  data-slot="envelope-segment"
                  index={index}
                  key={index}
                >
                  <span
                    aria-hidden="true"
                    className={envelopeParts["envelope-segment-value"]}
                    data-slot="envelope-segment-value"
                  >
                    {describeCurve(points[index]?.curve)}
                  </span>
                </parts.Segment>
              ))
            : null}
          {indexes(points.length).map((index) => {
            const point = points[index];
            if (!point) {
              return null;
            }
            return (
              <parts.Point
                aria-label={
                  getPointLabel?.(index) ??
                  `Point ${index + 1} of ${points.length}`
                }
                className={envelopeParts["envelope-point"]}
                data-slot="envelope-point"
                getAriaValueText={describe}
                index={index}
                key={index}
              >
                <span
                  aria-hidden="true"
                  className={envelopeParts["envelope-point-value"]}
                  data-below={point.y > LABEL_FLIP_ABOVE ? "" : undefined}
                  data-slot="envelope-point-value"
                >
                  {describe(point, index)}
                </span>
              </parts.Point>
            );
          })}
        </div>
      )}
    </parts.Root>
  );
}
