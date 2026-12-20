<script lang="ts">
import type { ComponentProps } from "svelte";
import { channelLabel } from "@/primitives/meter";
import {
  meterParts,
  meterSizes,
} from "@/registry/bases/audio-ui/elements/meter-parts";
import { cn } from "@/registry/lib/utils";
import { Meter } from "@/registry/primitives/meter/svelte/index";

let {
  "aria-label": label,
  class: className,
  marks,
  orientation = "vertical",
  peakMarks = "visible",
  scale = "iec",
  size = "default",
  ...rest
}: Omit<ComponentProps<typeof Meter.Root>, "children"> & {
  "aria-label"?: string;
  class?: string;
  /** Levels graduated along the meter's length, such as `[-48, -24, -12, -6, 0]`, each with its label. */
  marks?: readonly number[];
  orientation?: "horizontal" | "vertical";
  peakMarks?: "visible" | "hidden";
  /** How a level maps to the meter's length: the IEC 60268-18 curve, linear in dB, or your own. */
  scale?: "iec" | "linear" | ((level: number) => number);
  size?: "sm" | "default" | "lg";
} = $props();

/** The classes of a part, with those of the meter's size. */
const look = (slot: keyof typeof meterParts) =>
  cn(
    meterParts[slot],
    (meterSizes as Record<string, Record<string, string>>)[slot]?.[size]
  );

const decibels = (formattedValue: string) => `${formattedValue} dB`;

// Each channel is named after the meter: its side for two, its number past two.
const nameOf = (index: number, count: number) =>
  label && channelLabel(label, index, count);
</script>

<Meter.Root
  {...rest}
  aria-label={label}
  class={cn(look("meter"), className)}
  data-marks={marks ? "labels" : undefined}
  data-size={size}
  {orientation}
  {scale}
>
  {#snippet children(
    state
  )}
    {#each Array.from(
      { length: state.channelCount },
      (_, index) => index
    ) as index (index)}
      <Meter.Channel
        aria-label={nameOf(index, state.channelCount)}
        class={look("meter-channel")}
        getAriaValueText={decibels}
        {index}
      >
        <Meter.Indicator class={look("meter-indicator")} />
        {#if peakMarks === "visible"}
          <Meter.Peak class={look("meter-peak")} />
        {/if}
      </Meter.Channel>
    {/each}
    {#each marks ?? [] as level (level)}
      <Meter.Mark class={look("meter-mark")} value={level}>
        <span
          aria-hidden="true"
          class={look("meter-mark-tick")}
          data-orientation={orientation}
          data-slot="meter-mark-tick"
        ></span>
        <span class={look("meter-mark-label")} data-slot="meter-mark-label"
          >{level}</span
        >
      </Meter.Mark>
    {/each}
  {/snippet}
</Meter.Root>
