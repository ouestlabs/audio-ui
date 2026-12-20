import type { Glyph } from "@audio-ui/icons";
import { info } from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
  SliderValue,
} from "@ui-sdk/react/slider";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/registry/lib/utils";

const rangeFieldVariants = cva(
  "cn-setting-field cn-slider-field cn-range-field",
  {
    defaultVariants: { size: "default" },
    variants: {
      size: {
        default: "",
        sm: "cn-setting-field-size-sm",
      },
    },
  }
);

/** What a range field takes: the slider's own options for two values (`value`, `min`, `max`, `step`, `largeStep`, `minStepsBetweenThumbs`, `format`, `onValueChange`, `onValueCommit`), its name, and its size. */
export interface RangeFieldProps
  extends Omit<ComponentProps<typeof Slider<number[]>>, "children">,
    VariantProps<typeof rangeFieldVariants> {
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** Its name, at the start of the field: each end's accessible name begins with it. */
  label: string;
}

/**
 * A setting that is a span between two values, as a slider field is one
 * value: its name at the start and both values at the end, over a fill from
 * the low one to the high one, edge to edge. A press moves the nearer end
 * there, a drag moves it, the arrows step the end that has the focus (Shift
 * and the Page keys by `largeStep`), and Escape puts back a drag. Each end
 * reads as `format` writes it, to the eye and to a screen reader.
 */
export function RangeField({
  className,
  hint,
  icon,
  label,
  size,
  ...props
}: RangeFieldProps) {
  return (
    <Slider<number[]>
      className={cn(rangeFieldVariants({ size }), className)}
      data-part="range-field"
      {...props}
    >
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
      <SliderControl className="cn-slider-field-control">
        <SliderTrack className="cn-slider-field-track">
          <SliderIndicator className="cn-slider-field-indicator" />
          {/* Each end's own input, which takes the keys: the fill's ends show where they are, and the one the keys move draws itself. */}
          <SliderThumb
            aria-label={`${label} start`}
            className="cn-slider-field-thumb cn-range-field-thumb"
            index={0}
          />
          <SliderThumb
            aria-label={`${label} end`}
            className="cn-slider-field-thumb cn-range-field-thumb"
            index={1}
          />
        </SliderTrack>
      </SliderControl>
      <SliderValue aria-hidden="true" className="cn-slider-field-value" />
    </Slider>
  );
}

export { rangeFieldVariants };
