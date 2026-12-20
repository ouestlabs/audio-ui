import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { channelLabel } from "@/primitives/meter";
import {
  meterParts,
  meterSizes,
} from "@/registry/bases/audio-ui/elements/meter-parts";
import { cn } from "@/registry/lib/utils";
import { Meter as MeterPrimitive } from "@/registry/primitives/meter/react";

const meterVariants = cva(meterParts.meter, {
  defaultVariants: { size: "default" },
  variants: { size: meterSizes.meter },
});

export interface MeterProps
  extends Omit<ComponentProps<typeof MeterPrimitive.Root>, "children">,
    VariantProps<typeof meterVariants> {
  /** Levels graduated along the meter's length, such as `[-48, -24, -12, -6, 0]`, each with its label. */
  marks?: readonly number[];
  peakMarks?: "visible" | "hidden";
}

const decibels = (formattedValue: string) => `${formattedValue} dB`;

export function Meter({
  "aria-label": ariaLabel,
  className,
  marks,
  orientation = "vertical",
  scale = "iec",
  size,
  peakMarks = "visible",
  ...props
}: MeterProps) {
  return (
    <MeterPrimitive.Root
      aria-label={ariaLabel}
      className={cn(meterVariants({ size }), className)}
      data-marks={marks ? "labels" : undefined}
      data-size={size ?? "default"}
      data-slot="meter"
      orientation={orientation}
      scale={scale}
      {...props}
    >
      {({ channelCount }) => (
        <>
          {Array.from({ length: channelCount }, (_, index) => index).map(
            (index) => (
              <MeterPrimitive.Channel
                aria-label={
                  ariaLabel && channelLabel(ariaLabel, index, channelCount)
                }
                className={meterParts["meter-channel"]}
                getAriaValueText={decibels}
                index={index}
                key={index}
              >
                <MeterPrimitive.Indicator
                  className={meterParts["meter-indicator"]}
                />
                {peakMarks === "visible" ? (
                  <MeterPrimitive.Peak className={meterParts["meter-peak"]} />
                ) : null}
              </MeterPrimitive.Channel>
            )
          )}
          {marks?.map((level) => (
            <MeterPrimitive.Mark
              className={meterParts["meter-mark"]}
              key={level}
              value={level}
            >
              <span
                aria-hidden="true"
                className={meterParts["meter-mark-tick"]}
                data-orientation={orientation}
                data-slot="meter-mark-tick"
              />
              <span
                className={meterParts["meter-mark-label"]}
                data-slot="meter-mark-label"
              >
                {level}
              </span>
            </MeterPrimitive.Mark>
          ))}
        </>
      )}
    </MeterPrimitive.Root>
  );
}

// Exported here too, where a project imported them before they had a file of their own.
export {
  meterParts,
  meterSizes,
} from "@/registry/bases/audio-ui/elements/meter-parts";
