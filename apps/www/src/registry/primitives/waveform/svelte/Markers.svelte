<script lang="ts">
import type { ComponentProps } from "svelte";
import type { DescribeMarker } from "@/primitives/waveform";
import { type Known, parts } from "./parts";

/** The markers' names in a strip of their own: a press selects a marker's place, a drag moves it, a double-click names it, and its native input does it from the keys. */
let {
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  getAriaValueText,
  ...rest
}: Omit<Known<ComponentProps<typeof parts.Markers>>, "children"> & {
  "aria-describedby"?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  /** Returns how the marker the keys are on is announced. Defaults to its name, its time and its place among the others. */
  getAriaValueText?: DescribeMarker;
} = $props();
</script>

<parts.Markers {...rest}>
  {#snippet children()}
    <parts.MarkersInput
      aria-describedby={describedBy}
      aria-label={label}
      aria-labelledby={labelledBy}
      {getAriaValueText}
    />
  {/snippet}
</parts.Markers>
