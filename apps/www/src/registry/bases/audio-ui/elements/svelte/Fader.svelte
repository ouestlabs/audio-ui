<script lang="ts">
import type { ComponentProps } from "svelte";
import {
  faderParts,
  faderSizes,
} from "@/registry/bases/audio-ui/elements/fader-parts";
import { cn } from "@/registry/lib/utils";
import { Fader } from "@/registry/primitives/fader/svelte/index";

/** A graduation on the fader's scale: a value, or a value and its label. */
type FaderMark = number | { label?: string; value: number };

let {
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  class: className,
  editableValue = false,
  format,
  formatValue,
  marks,
  orientation = "vertical",
  size = "default",
  thumbMarks = 3,
  valueLabel = "auto",
  ...rest
}: Omit<ComponentProps<typeof Fader.Root>, "children"> & {
  "aria-describedby"?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  class?: string;
  /** Lets you type the value: a double click on the readout, or Enter or F2 on the fader. */
  editableValue?: boolean;
  /** How the readout writes the value, where `formatValue` is not given. */
  format?: Intl.NumberFormatOptions | ((value: number) => string);
  /** Prints the value in the readout and in what screen readers announce, e.g. as `"-6 dB"`. */
  formatValue?: (value: number) => string;
  /** Graduations drawn beside the track: a ruler for the value. */
  marks?: readonly FaderMark[];
  orientation?: "horizontal" | "vertical";
  size?: "sm" | "default" | "lg";
  /** How many grip lines the thumb carries, or `false` for none. */
  thumbMarks?: number | false;
  /** When the value shows beside the thumb: while hovered, dragged or focused (`auto`), `always`, or `hidden`. */
  valueLabel?: "always" | "auto" | "hidden";
} = $props();

/** The classes of a part, with those of the fader's size. */
const look = (slot: keyof typeof faderParts) =>
  cn(
    faderParts[slot],
    (faderSizes as Record<string, Record<string, string>>)[slot]?.[size]
  );

const markValue = (mark: FaderMark) =>
  typeof mark === "number" ? mark : mark.value;
const markLabel = (mark: FaderMark) =>
  typeof mark === "number" ? undefined : mark.label;

/** What the scale holds, for the parts to leave it room: labels, ticks alone, or nothing. */
const scale = $derived.by(() => {
  if (!marks) {
    return;
  }
  return marks.some((mark) => markLabel(mark) !== undefined)
    ? "labels"
    : "ticks";
});

const grips = $derived(
  Array.from({ length: thumbMarks === false ? 0 : thumbMarks }, (_, i) => i)
);

const ariaValueText = $derived(
  formatValue
    ? (_formatted: string, value: number) => formatValue(value)
    : undefined
);
</script>

<Fader.Root
  {...rest}
  class={cn(look("fader"), className)}
  data-marks={scale}
  data-readout={valueLabel === "hidden" ? undefined : valueLabel}
  data-size={size}
  editable={editableValue}
  format={formatValue ?? format}
  {orientation}
>
  <Fader.Control class={look("fader-control")}>
    <Fader.Track class={look("fader-track")}>
      <Fader.Indicator class={look("fader-indicator")} />
    </Fader.Track>
    {#if marks}
      <div
        aria-hidden="true"
        class={look("fader-scale")}
        data-slot="fader-scale"
      >
        {#each marks as mark (markValue(mark))}
          <Fader.Mark class={look("fader-mark")} value={markValue(mark)}>
            <span
              class={look("fader-mark-tick")}
              data-slot="fader-mark-tick"
            ></span>
            {#if markLabel(mark) !== undefined}
              <span
                class={look("fader-mark-label")}
                data-slot="fader-mark-label"
                >{markLabel(mark)}</span
              >
            {/if}
          </Fader.Mark>
        {/each}
      </div>
    {/if}
    <Fader.Thumb
      aria-describedby={describedBy}
      aria-label={label}
      aria-labelledby={labelledBy}
      class={look("fader-thumb")}
      getAriaValueText={ariaValueText}
    >
      <div
        class={look("fader-thumb-inner")}
        data-orientation={orientation}
        data-slot="fader-thumb-inner"
      >
        {#each grips as grip (grip)}
          <div
            class={look("fader-thumb-mark")}
            data-orientation={orientation}
            data-slot="fader-thumb-mark"
          ></div>
        {/each}
      </div>
      {#if valueLabel !== "hidden"}
        <Fader.Value class={look("fader-value")}>
          {#snippet children(
            state
          )}
            {formatValue ? formatValue(state.value) : state.formatted}
          {/snippet}
        </Fader.Value>
      {/if}
    </Fader.Thumb>
  </Fader.Control>
</Fader.Root>
