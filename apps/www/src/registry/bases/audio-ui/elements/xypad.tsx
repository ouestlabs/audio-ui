import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import {
  xypadParts,
  xypadSizes,
} from "@/registry/bases/audio-ui/elements/xypad-parts";
import { cn } from "@/registry/lib/utils";
import { XYPad as XYPadPrimitive } from "@/registry/primitives/xypad/react";

const xypadVariants = cva("", {
  defaultVariants: { size: "default" },
  variants: { size: xypadSizes["xypad-control"] },
});

interface XYPadProps
  extends React.ComponentProps<typeof XYPadPrimitive.Root>,
    VariantProps<typeof xypadVariants> {
  /** Takes the height left in a column in place of its size's, down to a strip: in a short panel it gives way to the controls under it. */
  fill?: boolean;
  formatValue?: (value: { x: number; y: number }) => React.ReactNode;
  valueDisplay?: "visible" | "hidden";
}

const GRID_LINE_POSITIONS = [20, 40, 60, 80];

export function XYPad({
  "aria-describedby": ariaDescribedBy,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  className,
  fill = false,
  size,
  formatValue,
  valueDisplay = "visible",
  ...props
}: XYPadProps) {
  const valueChildren: React.ComponentProps<
    typeof XYPadPrimitive.Value
  >["children"] = formatValue ? ({ value }) => formatValue(value) : undefined;

  return (
    <XYPadPrimitive.Root
      className={xypadParts.xypad}
      data-fill={fill ? "" : undefined}
      data-size={size ?? "default"}
      data-slot="xypad"
      {...props}
    >
      <XYPadPrimitive.Control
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

        <XYPadPrimitive.Thumb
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
        </XYPadPrimitive.Thumb>

        {valueDisplay === "visible" ? (
          <XYPadPrimitive.Value
            className={xypadParts["xypad-value"]}
            data-slot="xypad-value"
          >
            {valueChildren}
          </XYPadPrimitive.Value>
        ) : null}
      </XYPadPrimitive.Control>
    </XYPadPrimitive.Root>
  );
}

// Exported here too, where a project imported them before they had a file of their own.
export {
  xypadParts,
  xypadSizes,
} from "@/registry/bases/audio-ui/elements/xypad-parts";
