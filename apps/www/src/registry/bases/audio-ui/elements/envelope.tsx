import { cva, type VariantProps } from "class-variance-authority";
import { type ComponentProps, type CSSProperties, useCallback } from "react";
import {
  envelopeParts,
  envelopeSizes,
} from "@/registry/bases/audio-ui/elements/envelope-parts";
import { cn } from "@/registry/lib/utils";
import { Envelope as EnvelopePrimitive } from "@/registry/primitives/envelope/react";

const envelopeVariants = cva(envelopeParts["envelope-frame"], {
  defaultVariants: { size: "default" },
  variants: { size: envelopeSizes["envelope-frame"] },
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
  snap: ComponentProps<typeof EnvelopePrimitive.Root>["snap"]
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
  extends Omit<ComponentProps<typeof EnvelopePrimitive.Root>, "children">,
    VariantProps<typeof envelopeVariants> {
  /** Whether a handle on each segment bends it. @default true */
  curves?: boolean;
  /** Prints a point's value in the label that shows while it is dragged or focused, and in its accessible value text, from the point and its index. Defaults to the values in `xDomain` and `yDomain`, or percentages. */
  formatValue?: (point: { x: number; y: number }, index: number) => string;
  /** The name of the point at `index`, as its handle is read: "Attack". Defaults to "Point 2 of 5". */
  getPointLabel?: (index: number) => string;
  /** A grid of your own for the frame, such as a plane's on a log scale, in place of the lines of `snap`. */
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
    <div
      className={cn(envelopeVariants({ size }), className)}
      data-size={size ?? "default"}
      data-slot="envelope-frame"
      style={grid ?? gridLines(snap)}
    >
      <EnvelopePrimitive.Root
        className={envelopeParts.envelope}
        data-slot="envelope"
        role="group"
        snap={snap}
        {...props}
      >
        {({ value: points }) => (
          <>
            <EnvelopePrimitive.Graph
              className={envelopeParts["envelope-graph"]}
              data-slot="envelope-graph"
            >
              <EnvelopePrimitive.Fill
                className={envelopeParts["envelope-fill"]}
                data-slot="envelope-fill"
              />
              <EnvelopePrimitive.Line
                className={envelopeParts["envelope-line"]}
                data-slot="envelope-line"
              />
            </EnvelopePrimitive.Graph>
            {curves
              ? indexes(points.length - 1).map((index) => (
                  <EnvelopePrimitive.Segment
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
                  </EnvelopePrimitive.Segment>
                ))
              : null}
            {indexes(points.length).map((index) => {
              const point = points[index];
              if (!point) {
                return null;
              }
              return (
                <EnvelopePrimitive.Point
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
                </EnvelopePrimitive.Point>
              );
            })}
          </>
        )}
      </EnvelopePrimitive.Root>
    </div>
  );
}

// Exported here too, where a project imported them before they had a file of their own.
export {
  envelopeParts,
  envelopeSizes,
} from "@/registry/bases/audio-ui/elements/envelope-parts";
