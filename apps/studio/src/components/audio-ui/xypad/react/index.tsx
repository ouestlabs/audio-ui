import { createParts } from "@ui-sdk/react/primitive";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { xypad } from "../core";

/** Which element each part is. */
const parts = createParts(xypad, {
  control: "div",
  label: "div",
  root: "div",
  thumb: "div",
  value: "output",
});

/**
 * How each part of the XY pad is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the pad's props: the React pad applies these
 * classes, and `registry:build` writes them as plain CSS on the parts for
 * every other framework. The root carries `data-size` and, when it fills a
 * column, `data-fill`; a line of the grid or of the crosshair carries its
 * `data-orientation`.
 */
export const xypadParts = Object.freeze({
  xypad:
    "data-disabled:cursor-not-allowed data-fill:flex data-fill:min-h-0 data-fill:grow data-fill:flex-col",
  // Filling, it takes the room it is given, down to a strip, rather than a size's height.
  "xypad-control":
    "rounded-xl bg-muted/40 in-data-frame:border in-data-frame:border-transparent in-data-frame:bg-card in-data-frame:ring-1 in-data-frame:ring-foreground/10 transition-[color,border-color,box-shadow,opacity] duration-150 ease-out hover:bg-muted/60 in-data-frame:hover:bg-card in-data-frame:hover:ring-3 in-data-frame:hover:ring-ring/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 active:ring-3 active:ring-ring/50 in-data-frame:has-focus-visible:border-ring in-data-frame:active:border-ring motion-reduce:transition-none relative block w-full cursor-crosshair touch-none select-none overflow-hidden data-disabled:pointer-events-none data-disabled:opacity-50 in-data-fill:min-h-16 in-data-fill:grow in-data-fill:basis-0",
  "xypad-grid": "pointer-events-none absolute inset-0",
  "xypad-grid-line":
    "bg-border opacity-30 absolute data-[orientation=horizontal]:inset-x-0 data-[orientation=vertical]:inset-y-0 data-[orientation=horizontal]:h-px data-[orientation=vertical]:w-px",
  "xypad-crosshair":
    "bg-primary opacity-50 pointer-events-none absolute data-[orientation=horizontal]:inset-x-0 data-[orientation=vertical]:inset-y-0 data-[orientation=vertical]:left-(--xy-pad-x) data-[orientation=horizontal]:top-(--xy-pad-y) data-[orientation=horizontal]:h-px data-[orientation=vertical]:w-px",
  "xypad-thumb": "pointer-events-none absolute size-5",
  "xypad-cursor-glow":
    "rounded-full bg-primary opacity-20 blur-sm absolute inset-0 transition-opacity duration-200 motion-reduce:transition-none",
  "xypad-cursor-dot":
    "rounded-[min(var(--radius-md),4px)] bg-primary shadow-sm absolute inset-1",
  "xypad-cursor-highlight":
    "rounded-full bg-primary-foreground opacity-30 absolute inset-2",
  "xypad-value":
    "rounded-[min(var(--radius-md),10px)] bg-background/90 px-2 py-1 font-mono text-muted-foreground text-xs ring-1 ring-foreground/10 backdrop-blur-md absolute top-2.5 right-2.5 z-10",
});

/** The parts whose look changes with the pad's `data-size`, by size. */
export const xypadSizes = Object.freeze({
  "xypad-control": Object.freeze({
    default: "h-48",
    lg: "h-64",
    sm: "h-40",
    xl: "h-96",
  }),
});

const xypadVariants = cva("", {
  defaultVariants: { size: "default" },
  variants: { size: xypadSizes["xypad-control"] },
});

interface XYPadProps
  extends ComponentProps<typeof parts.Root>,
    VariantProps<typeof xypadVariants> {
  /** Takes the height left in a column in place of its size's, down to a strip: in a short panel it gives way to the controls under it. */
  fill?: boolean;
  formatValue?: (value: { x: number; y: number }) => ReactNode;
  /** Draws the pad on a card of its own: a border and a ring, for a pad that sits on the page itself. By default it has only a quiet surface. */
  frame?: boolean;
  valueDisplay?: "visible" | "hidden";
}

const GRID_LINE_POSITIONS = [20, 40, 60, 80];

export function XYPad({
  "aria-describedby": ariaDescribedBy,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  className,
  fill = false,
  frame = false,
  size,
  formatValue,
  valueDisplay = "visible",
  ...props
}: XYPadProps) {
  const valueChildren: ComponentProps<typeof parts.Value>["children"] =
    formatValue ? ({ value }) => formatValue(value) : undefined;

  return (
    <parts.Root
      className={xypadParts.xypad}
      data-fill={fill ? "" : undefined}
      data-frame={frame ? "" : undefined}
      data-size={size ?? "default"}
      data-slot="xypad"
      {...props}
    >
      <parts.Control
        className={cn(
          xypadParts["xypad-control"],
          fill ? undefined : xypadVariants({ size }),
          className
        )}
        data-slot="xypad-control"
      >
        <div
          aria-hidden="true"
          className={xypadParts["xypad-grid"]}
          data-slot="xypad-grid"
        >
          {GRID_LINE_POSITIONS.map((position) => (
            <div
              className={xypadParts["xypad-grid-line"]}
              data-orientation="vertical"
              data-slot="xypad-grid-line"
              key={`xypad-grid-v-${position}`}
              style={{ left: `${position}%` }}
            />
          ))}
          {GRID_LINE_POSITIONS.map((position) => (
            <div
              className={xypadParts["xypad-grid-line"]}
              data-orientation="horizontal"
              data-slot="xypad-grid-line"
              key={`xypad-grid-h-${position}`}
              style={{ top: `${position}%` }}
            />
          ))}
        </div>

        <div
          aria-hidden="true"
          className={xypadParts["xypad-crosshair"]}
          data-orientation="vertical"
          data-slot="xypad-crosshair"
        />
        <div
          aria-hidden="true"
          className={xypadParts["xypad-crosshair"]}
          data-orientation="horizontal"
          data-slot="xypad-crosshair"
        />

        <parts.Thumb
          aria-describedby={ariaDescribedBy}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          className={xypadParts["xypad-thumb"]}
          data-slot="xypad-thumb"
        >
          <div
            className={xypadParts["xypad-cursor-glow"]}
            data-slot="xypad-cursor-glow"
          />
          <div
            className={xypadParts["xypad-cursor-dot"]}
            data-slot="xypad-cursor-dot"
          />
          <div
            className={xypadParts["xypad-cursor-highlight"]}
            data-slot="xypad-cursor-highlight"
          />
        </parts.Thumb>

        {valueDisplay === "visible" ? (
          <parts.Value
            className={xypadParts["xypad-value"]}
            data-slot="xypad-value"
          >
            {valueChildren}
          </parts.Value>
        ) : null}
      </parts.Control>
    </parts.Root>
  );
}
