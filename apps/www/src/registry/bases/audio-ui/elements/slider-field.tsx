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
import { type ComponentProps, type CSSProperties, useCallback } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/registry/lib/utils";

const sliderFieldVariants = cva("cn-setting-field cn-slider-field", {
  defaultVariants: { size: "default" },
  variants: {
    size: {
      default: "",
      sm: "cn-setting-field-size-sm",
    },
  },
});

/** What a slider field takes: the slider's own options (`value`, `min`, `max`, `step`, `largeStep`, `format`, `onValueChange`, `onValueCommit`), its name, and its size. */
export interface SliderFieldProps
  extends Omit<ComponentProps<typeof Slider<number>>, "children">,
    VariantProps<typeof sliderFieldVariants> {
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** Its name, at the start of the field: the slider's accessible name too. */
  label: string;
  /** Where the fill starts, as a value: left out, at `min`; a pan's at 0, so that it goes left or right from the centre. */
  origin?: number;
}

/** Where `value` stands along `[min, max]`, from 0 to 100. */
const percentOf = (value: number, min: number, max: number) =>
  max > min
    ? Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100))
    : 0;

/**
 * A setting's field that is its slider, as a settings panel draws one: its
 * name at the start and its value at the end, over a fill from its origin to
 * the value, edge to edge, the fill's end the value. A press sets the value
 * where it is, a drag moves it, the arrows step it (Shift and the Page keys
 * by `largeStep`, Home and End to either end). The value reads as `format`
 * writes it, to the eye and to a screen reader. Shaped as the style's input.
 */
export function SliderField({
  className,
  hint,
  icon,
  label,
  origin,
  size,
  ...props
}: SliderFieldProps) {
  const { max = 100, min = 0 } = props;
  const from = origin === undefined ? null : percentOf(origin, min, max);
  // From the origin to the value, either way: a pan's fill leaves the centre. The track carries where it runs, which the slider leaves alone.
  const span = useCallback(
    ({ value }: { value: number | number[] }) => {
      const at = percentOf(
        Array.isArray(value) ? (value[0] ?? min) : value,
        min,
        max
      );
      return from === null
        ? undefined
        : ({
            "--slider-field-from": `${Math.min(at, from)}%`,
            "--slider-field-size": `${Math.abs(at - from)}%`,
          } as CSSProperties);
    },
    [from, max, min]
  );
  return (
    <Slider<number>
      className={cn(sliderFieldVariants({ size }), className)}
      data-part="slider-field"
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
        <SliderTrack className="cn-slider-field-track" style={span}>
          {from === null ? (
            <SliderIndicator className="cn-slider-field-indicator" />
          ) : (
            <>
              <span
                aria-hidden="true"
                className="cn-slider-field-origin"
                style={{ insetInlineStart: `${from}%` }}
              />
              <span
                aria-hidden="true"
                className="cn-slider-field-indicator cn-slider-field-span"
                data-part="slider-field-fill"
              />
            </>
          )}
          {/* The value's own input, which takes the keys: the fill's end shows where it is. */}
          <SliderThumb aria-label={label} className="cn-slider-field-thumb" />
        </SliderTrack>
      </SliderControl>
      <SliderValue aria-hidden="true" className="cn-slider-field-value" />
    </Slider>
  );
}

export { sliderFieldVariants };
