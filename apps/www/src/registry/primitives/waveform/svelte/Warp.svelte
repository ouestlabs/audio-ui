<script lang="ts">
import type { ComponentProps } from "svelte";
import type { DescribeCue } from "@/primitives/waveform";
import { type Known, parts } from "./parts";

/** The cue moved, with the sound either side stretching: a drag with `mod` held moves one, and its native input does it from the keys. */
let {
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  getAriaValueText,
  ...rest
}: Omit<Known<ComponentProps<typeof parts.Warp>>, "children"> & {
  "aria-describedby"?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  /** Returns how the cue the keys are on is announced, `null` with none. Defaults to its time and which it is. */
  getAriaValueText?: DescribeCue;
} = $props();
</script>

<parts.Warp {...rest}>
  {#snippet children()}
    <parts.WarpInput
      aria-describedby={describedBy}
      aria-label={label}
      aria-labelledby={labelledBy}
      {getAriaValueText}
    />
  {/snippet}
</parts.Warp>
