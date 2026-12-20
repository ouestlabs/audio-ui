import type { Glyph } from "@audio-ui/icons";
import { info } from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import {
  ColorPicker,
  ColorPickerArea,
  ColorPickerAreaCanvas,
  ColorPickerAreaThumb,
  ColorPickerInput,
  ColorPickerSlider,
  ColorPickerSliderThumb,
  ColorPickerSwatch,
  ColorPickerSwatches,
  ColorPickerSwatchItem,
  createColorPickerController,
} from "@ui-sdk/react/color-picker";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { cva, type VariantProps } from "class-variance-authority";
import { type ComponentProps, useCallback, useState } from "react";
import { flushSync } from "react-dom";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ChoiceField } from "@/registry/bases/audio-ui/elements/choice-field";
import { cn } from "@/registry/lib/utils";

/** The formats the color's text is written in, which the picker's Format row switches. */
type ColorFieldFormat = "hex" | "oklch" | "display-p3";

const FORMATS = [
  { label: "Hex", value: "hex" },
  { label: "OKLCH", value: "oklch" },
  { label: "P3", value: "display-p3" },
] as const satisfies readonly { label: string; value: ColorFieldFormat }[];

const colorFieldVariants = cva("cn-setting-field cn-color-field", {
  defaultVariants: { size: "default" },
  variants: {
    size: {
      default: "",
      sm: "cn-setting-field-size-sm",
    },
  },
});

/** What a color field takes: the picker's own options (`value`, `defaultValue`, `onValueChange`, `onValueCommit`, `space`, `gamut`), the format its text starts in, its name, what its picker shows, and its size. */
export interface ColorFieldProps
  extends Omit<
      ComponentProps<typeof ColorPicker>,
      "children" | "format" | "render" | "size"
    >,
    VariantProps<typeof colorFieldVariants> {
  /** A slider of the color's opacity in the picker, under its hue. */
  alpha?: boolean;
  /** The format the color's text starts in: `hex` (the default), `oklch` or `display-p3`. The picker's Format row switches it. */
  format?: ColorFieldFormat;
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** Its name, at the start of the field: the color's text and its picker are named after it. */
  label: string;
  /** Colors to pick in one press, under the picker's sliders: a track's palette. */
  swatches?: readonly string[];
}

/**
 * A setting that is a color, a track's or a clip's, as a field: its name at
 * the start, the color's text and its swatch at the end. The text is edited in
 * place and reads any CSS color on Enter or blur; Escape puts it back. A press
 * on the swatch opens the picker: a surface for two channels, the format the
 * text is written in, the hue, the opacity when asked, and the colors given. Shaped as the style's input, as a
 * slider field is, so that a panel of both is one column of fields.
 */
export function ColorField({
  alpha = false,
  className,
  disabled,
  format: initialFormat = "hex",
  hint,
  icon,
  label,
  size,
  swatches,
  ...props
}: ColorFieldProps) {
  const [own] = useState(createColorPickerController);
  const controller = props.controller ?? own;
  const [format, setFormat] = useState<ColorFieldFormat>(initialFormat);
  // The picker takes the format chosen, then writes its color again in it, as a user's would be.
  const choose = useCallback(
    (next: ColorFieldFormat) => {
      flushSync(() => setFormat(next));
      controller.setValue(controller.getValue());
    },
    [controller]
  );
  return (
    <Field
      className={cn(colorFieldVariants({ size }), className)}
      data-part="color-field"
      disabled={disabled}
    >
      <FieldLabel className="cn-setting-field-label">
        {icon ? (
          <GlyphIcon
            aria-hidden="true"
            className="cn-setting-field-icon"
            glyph={icon}
          />
        ) : null}
        {label}
      </FieldLabel>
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
      {/* The picker is the field's control, which the field names. */}
      <ColorPicker
        className="cn-color-field-value"
        disabled={disabled}
        format={format}
        {...props}
        controller={controller}
      >
        <ColorPickerInput aria-label={label} className="cn-color-field-input" />
        <Popover>
          <PopoverTrigger
            aria-label={`${label}, picker`}
            className="cn-color-field-trigger"
            disabled={disabled}
          >
            <ColorPickerSwatch className="cn-color-field-swatch" />
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="cn-color-field-picker"
            data-part="color-field-picker"
          >
            {/* One stack of rows, as a panel: the surface, then a row a channel, each its name and its track. */}
            <ColorPickerArea className="cn-color-field-area">
              {/* Lightness by chroma has a curved edge no gradient draws: the canvas paints it. */}
              {props.space === "oklch" ? <ColorPickerAreaCanvas /> : null}
              <ColorPickerAreaThumb className="cn-color-field-marker" />
            </ColorPickerArea>
            <ChoiceField
              className="cn-color-field-row"
              label="Format"
              onValueChange={choose}
              options={FORMATS}
              value={format}
            />
            <div className="cn-setting-field cn-color-field-row">
              <span aria-hidden="true" className="cn-setting-field-label">
                Hue
              </span>
              <ColorPickerSlider
                channel="hue"
                className="cn-color-field-track cn-color-field-hue"
              >
                <ColorPickerSliderThumb className="cn-color-field-thumb">
                  <ColorPickerSwatch
                    aria-hidden="true"
                    className="cn-color-field-thumb-color"
                  />
                </ColorPickerSliderThumb>
              </ColorPickerSlider>
            </div>
            {alpha ? (
              <div className="cn-setting-field cn-color-field-row">
                <span aria-hidden="true" className="cn-setting-field-label">
                  Opacity
                </span>
                <ColorPickerSlider
                  channel="alpha"
                  className="cn-color-field-track cn-color-field-alpha"
                >
                  <ColorPickerSliderThumb className="cn-color-field-thumb">
                    <ColorPickerSwatch
                      aria-hidden="true"
                      className="cn-color-field-thumb-color"
                    />
                  </ColorPickerSliderThumb>
                </ColorPickerSlider>
              </div>
            ) : null}
            {swatches?.length ? (
              <ColorPickerSwatches className="cn-color-field-swatches">
                {swatches.map((swatch) => (
                  <ColorPickerSwatchItem
                    className="cn-color-field-swatch-item"
                    key={swatch}
                    value={swatch}
                  />
                ))}
              </ColorPickerSwatches>
            ) : null}
          </PopoverContent>
        </Popover>
      </ColorPicker>
    </Field>
  );
}

export { colorFieldVariants };
