<script lang="ts">
import type { ComponentProps } from "svelte";
import type { DescribeGainPoint } from "@/primitives/waveform";
import { type Known, parts } from "./parts";

/** The gain line over the sound: a press puts a point and a drag moves it, a double-click takes it off, and its native input does it from the keys. */
let {
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  getAriaValueText,
  ...rest
}: Omit<Known<ComponentProps<typeof parts.GainLine>>, "children"> & {
  "aria-describedby"?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  /** Returns how the point the keys are on is announced, `null` with none. Defaults to its gain, its time and which it is. */
  getAriaValueText?: DescribeGainPoint;
} = $props();
</script>

<parts.GainLine {...rest}>
  {#snippet children()}
    <parts.GainLineInput
      aria-describedby={describedBy}
      aria-label={label}
      aria-labelledby={labelledBy}
      {getAriaValueText}
    />
  {/snippet}
</parts.GainLine>
