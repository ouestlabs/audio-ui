import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps, ReactNode } from "react";
import {
  faderParts,
  faderSizes,
} from "@/registry/bases/audio-ui/elements/fader-parts";
import { cn } from "@/registry/lib/utils";
import { Fader as FaderPrimitive } from "@/registry/primitives/fader/react";

const sized = (part: keyof typeof faderSizes) =>
  cva(faderParts[part], {
    defaultVariants: { size: "default" },
    variants: { size: faderSizes[part] },
  });

const faderVariants = cva("", {
  defaultVariants: { size: "default" },
  variants: { size: { default: "", lg: "", sm: "" } },
});
const faderTrackVariants = sized("fader-track");
const faderThumbVariants = sized("fader-thumb");
const faderThumbInnerVariants = sized("fader-thumb-inner");
const faderThumbMarkVariants = sized("fader-thumb-mark");

/** A graduation on the fader's scale: a value, or a value and its label. */
export type FaderMark = number | { label?: ReactNode; value: number };

export interface FaderProps
  extends ComponentProps<typeof FaderPrimitive.Root>,
    VariantProps<typeof faderVariants> {
  /** Lets you type the value: a double click on the readout, or Enter or F2 on the fader. */
  editableValue?: boolean;
  /** Prints the value in the readout and in what screen readers announce, e.g. as `"-6 dB"`. Defaults to `format`/`locale`. */
  formatValue?: (value: number) => string;
  /** Graduations drawn beside the track: a ruler for the value. */
  marks?: readonly FaderMark[];
  thumbMarks?: number | false;
  /** When the value shows beside the thumb: while hovered, dragged or focused (`auto`), `always`, or `hidden`. */
  valueLabel?: "always" | "auto" | "hidden";
}

const markValue = (mark: FaderMark) =>
  typeof mark === "number" ? mark : mark.value;
const markLabel = (mark: FaderMark) =>
  typeof mark === "number" ? undefined : mark.label;

/** What the scale holds, for the parts to leave it room: labels, ticks alone, or nothing. */
function scaleOf(marks: readonly FaderMark[] | undefined) {
  if (!marks) {
    return;
  }
  return marks.some((mark) => markLabel(mark) !== undefined)
    ? "labels"
    : "ticks";
}

export function Fader({
  "aria-describedby": ariaDescribedBy,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  className,
  editableValue = false,
  formatValue,
  marks,
  size,
  orientation = "vertical",
  thumbMarks = 3,
  valueLabel = "auto",
  ...props
}: FaderProps) {
  return (
    <FaderPrimitive.Root
      className={cn(faderParts.fader, className)}
      data-marks={scaleOf(marks)}
      data-readout={valueLabel === "hidden" ? undefined : valueLabel}
      data-size={size ?? "default"}
      editable={editableValue}
      orientation={orientation}
      {...props}
      // What the readout prints is what typing starts from.
      format={formatValue ?? props.format}
    >
      <FaderPrimitive.Control className={faderParts["fader-control"]}>
        <FaderPrimitive.Track
          className={faderTrackVariants({ size })}
          data-slot="fader-track"
        >
          <FaderPrimitive.Indicator className={faderParts["fader-indicator"]} />
        </FaderPrimitive.Track>

        {marks ? (
          <div
            aria-hidden="true"
            className={faderParts["fader-scale"]}
            data-slot="fader-scale"
          >
            {marks.map((mark) => (
              <FaderPrimitive.Mark
                className={faderParts["fader-mark"]}
                key={markValue(mark)}
                value={markValue(mark)}
              >
                <span
                  className={faderParts["fader-mark-tick"]}
                  data-slot="fader-mark-tick"
                />
                {markLabel(mark) === undefined ? null : (
                  <span
                    className={faderParts["fader-mark-label"]}
                    data-slot="fader-mark-label"
                  >
                    {markLabel(mark)}
                  </span>
                )}
              </FaderPrimitive.Mark>
            ))}
          </div>
        ) : null}

        <FaderPrimitive.Thumb
          aria-describedby={ariaDescribedBy}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          className={faderThumbVariants({ size })}
          data-slot="fader-thumb"
          getAriaValueText={
            formatValue ? (_formatted, value) => formatValue(value) : undefined
          }
        >
          <div
            className={faderThumbInnerVariants({ size })}
            data-orientation={orientation}
            data-slot="fader-thumb-inner"
          >
            {thumbMarks !== false &&
              Array.from({ length: thumbMarks }, (_, i) => (
                <div
                  className={faderThumbMarkVariants({ size })}
                  data-orientation={orientation}
                  data-slot="fader-thumb-mark"
                  key={String(i)}
                />
              ))}
          </div>
          {valueLabel === "hidden" ? null : (
            <FaderPrimitive.Value
              className={faderParts["fader-value"]}
              data-slot="fader-value"
            >
              {({ formatted, value }) =>
                formatValue ? formatValue(value) : formatted
              }
            </FaderPrimitive.Value>
          )}
        </FaderPrimitive.Thumb>
      </FaderPrimitive.Control>
    </FaderPrimitive.Root>
  );
}

// Exported here too, where a project imported them before they had a file of their own.
export {
  faderParts,
  faderSizes,
} from "@/registry/bases/audio-ui/elements/fader-parts";
