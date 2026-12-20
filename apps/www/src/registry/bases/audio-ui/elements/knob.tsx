import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps, ReactNode } from "react";
import {
  knobParts,
  knobSizes,
} from "@/registry/bases/audio-ui/elements/knob-parts";
import { cn } from "@/registry/lib/utils";
import { Knob as KnobPrimitive } from "@/registry/primitives/knob/react";

const knobVariants = cva(knobParts.knob, {
  defaultVariants: { size: "default" },
  variants: { size: knobSizes.knob },
});

const knobBodyVariants = cva(knobParts["knob-body"], {
  defaultVariants: { size: "default" },
  variants: { size: knobSizes["knob-body"] },
});

/** A graduation around the dial: a value, or a value and its label. */
export type KnobMark = number | { label?: ReactNode; value: number };

export type KnobProps = ComponentProps<typeof KnobPrimitive.Root> &
  VariantProps<typeof knobVariants> & {
    /** Prints the value in the readout and in what screen readers announce, e.g. as `"8.7 kHz"`. Defaults to `format`/`locale`. */
    formatValue?: (value: number) => string;
    /** Graduations drawn around the dial, on its scale. */
    marks?: readonly KnobMark[];
    /** Lets you type the value: a double click on the readout, or Enter or F2 on the knob. */
    editableValue?: boolean;
    /** When the value shows under the dial: while hovered, turned or focused (`auto`), `always`, or `hidden`. */
    valueLabel?: "always" | "auto" | "hidden";
  };

const markValue = (mark: KnobMark) =>
  typeof mark === "number" ? mark : mark.value;
const markLabel = (mark: KnobMark) =>
  typeof mark === "number" ? undefined : mark.label;

/** What the scale holds, for the parts to leave it room: labels, ticks alone, or nothing. */
function scaleOf(marks: readonly KnobMark[] | undefined) {
  if (!marks) {
    return;
  }
  return marks.some((mark) => markLabel(mark) !== undefined)
    ? "labels"
    : "ticks";
}

function Knob({
  "aria-describedby": ariaDescribedBy,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  className,
  dragMode,
  editableValue = false,
  formatValue,
  marks,
  size,
  valueLabel = "auto",
  ...props
}: KnobProps) {
  return (
    <KnobPrimitive.Root
      className={cn(knobVariants({ size }), className)}
      data-marks={scaleOf(marks)}
      data-readout={valueLabel === "hidden" ? undefined : valueLabel}
      data-size={size ?? "default"}
      data-slot="knob"
      dragMode={dragMode}
      editable={editableValue}
      {...props}
      // What the readout prints is what typing starts from.
      format={formatValue ?? props.format}
    >
      <KnobPrimitive.Control
        className={knobParts["knob-control"]}
        data-slot="knob-control"
      >
        <div className={knobBodyVariants({ size })} data-slot="knob-body" />
        <KnobPrimitive.Track
          className={knobParts["knob-track"]}
          data-slot="knob-track"
        />
        <KnobPrimitive.Indicator className={knobParts["knob-indicator"]} />
        <KnobPrimitive.Thumb
          aria-describedby={ariaDescribedBy}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          className={knobParts["knob-thumb"]}
          data-slot="knob-thumb"
          getAriaValueText={
            formatValue ? (_formatted, value) => formatValue(value) : undefined
          }
        >
          <svg
            aria-hidden="true"
            className={knobParts["knob-needle"]}
            data-slot="knob-needle"
            viewBox="0 0 48 48"
          >
            <line
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth={2.75}
              x1={24}
              x2={24}
              y1={11.53}
              y2={18.84}
            />
          </svg>
        </KnobPrimitive.Thumb>
      </KnobPrimitive.Control>
      {marks?.map((mark) => (
        <KnobPrimitive.Mark key={markValue(mark)} value={markValue(mark)}>
          <span
            className={knobParts["knob-mark-tick"]}
            data-slot="knob-mark-tick"
          />
          {markLabel(mark) === undefined ? null : (
            <span
              className={knobParts["knob-mark-label"]}
              data-slot="knob-mark-label"
            >
              {markLabel(mark)}
            </span>
          )}
        </KnobPrimitive.Mark>
      ))}
      {valueLabel === "hidden" ? null : (
        <KnobPrimitive.Value
          className={knobParts["knob-value"]}
          data-slot="knob-value"
        >
          {({ formatted, value }) =>
            formatValue ? formatValue(value) : formatted
          }
        </KnobPrimitive.Value>
      )}
    </KnobPrimitive.Root>
  );
}

// Exported here too, where a project imported them before they had a file of their own.
export {
  knobParts,
  knobSizes,
} from "@/registry/bases/audio-ui/elements/knob-parts";
export { Knob, knobVariants };
