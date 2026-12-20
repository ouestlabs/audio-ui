import type { Glyph } from "@audio-ui/icons";
import { info } from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps, ReactNode } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/registry/lib/utils";
import { XYPad } from "@/registry/primitives/xypad/react";

const xyFieldVariants = cva("cn-setting-field cn-xy-field", {
  defaultVariants: { size: "default" },
  variants: {
    size: {
      default: "",
      sm: "cn-setting-field-size-sm",
    },
  },
});

/** What an XY field takes: the pad's own options (`value`, `minX`, `maxX`, `minY`, `maxY`, `stepX`, `stepY`, `onValueChange`, `onValueCommit`), its name, how its value is written, and its size. */
export interface XYFieldProps
  extends Omit<ComponentProps<typeof XYPad.Root>, "children">,
    VariantProps<typeof xyFieldVariants> {
  /** Writes the point at the field's end. @default "x, y" in the pad's format */
  formatValue?: (value: { x: number; y: number }) => ReactNode;
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** Its name, at the start of the field: the pad's accessible name too. */
  label: string;
}

/**
 * A setting that is a point on two axes as a field, a position or a filter's
 * cutoff and resonance together: its name and the point at the top, the pad
 * under them, edge to edge. A press sets the point where it is, a drag moves
 * it, the arrows step either axis (Shift by ten steps).
 */
export function XYField({
  className,
  formatValue,
  hint,
  icon,
  label,
  size,
  ...props
}: XYFieldProps) {
  const written: ComponentProps<typeof XYPad.Value>["children"] = formatValue
    ? ({ value }) => formatValue(value)
    : undefined;
  return (
    <XYPad.Root
      className={cn(xyFieldVariants({ size }), className)}
      data-part="xy-field"
      data-size={size ?? "default"}
      {...props}
    >
      <div className="cn-xy-field-header">
        <span aria-hidden="true" className="cn-setting-field-label">
          {icon ? (
            <GlyphIcon
              aria-hidden="true"
              className="cn-setting-field-icon"
              glyph={icon}
            />
          ) : null}
          {label}
        </span>
        {hint ? (
          <Tooltip toggleable>
            <TooltipTrigger
              aria-label={`About ${label}`}
              className="cn-setting-field-hint"
              data-part="setting-field-hint"
            >
              <GlyphIcon aria-hidden="true" className="size-3.5" glyph={info} />
            </TooltipTrigger>
            <TooltipContent>{hint}</TooltipContent>
          </Tooltip>
        ) : null}
        <XYPad.Value aria-hidden="true" className="cn-xy-field-value">
          {written}
        </XYPad.Value>
      </div>
      <XYPad.Control className="cn-xy-field-pad">
        <span
          aria-hidden="true"
          className="cn-xy-field-line"
          data-orientation="vertical"
        />
        <span
          aria-hidden="true"
          className="cn-xy-field-line"
          data-orientation="horizontal"
        />
        <XYPad.Thumb aria-label={label} className="cn-xy-field-thumb" />
      </XYPad.Control>
    </XYPad.Root>
  );
}

export { xyFieldVariants };
