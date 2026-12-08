<script lang="ts">
import type { ComponentProps } from "svelte";
import type { DescribeBand } from "@/primitives/waveform";
import { type Known, parts } from "./parts";

/** The box of a spectrogram, a time range and a band: a drag with `mod` held draws it, and its native input moves the band from the keys. */
let {
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  getAriaValueText,
  ...rest
}: Omit<Known<ComponentProps<typeof parts.Box>>, "children"> & {
  "aria-describedby"?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  /** Returns how the band selected is announced. Defaults to its frequencies. */
  getAriaValueText?: DescribeBand;
} = $props();
</script>

<parts.Box {...rest}>
  {#snippet children()}
    <parts.BoxInput
      aria-describedby={describedBy}
      aria-label={label}
      aria-labelledby={labelledBy}
      {getAriaValueText}
    />
  {/snippet}
</parts.Box>
