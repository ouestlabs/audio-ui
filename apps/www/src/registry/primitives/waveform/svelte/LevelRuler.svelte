<script lang="ts">
import type { ComponentProps, Snippet } from "svelte";
import { type Known, parts } from "./parts";

/** The levels beside the sound: the wheel, a drag, a pinch or its native input's keys zoom and scroll them, and a double-click shows full scale. */
let {
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children: content,
  getAriaValueText,
  ...rest
}: Omit<Known<ComponentProps<typeof parts.LevelRuler>>, "children"> & {
  "aria-describedby"?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  children?: Snippet;
  /** Returns how the levels shown are announced, from their sample values. Defaults to shares of full scale, e.g. `"-25% to 25%"`. */
  getAriaValueText?: (low: number, high: number) => string;
} = $props();
</script>

<parts.LevelRuler {...rest}>
  {#snippet children()}
    {@render content?.()}
    <parts.LevelInput
      aria-describedby={describedBy}
      aria-label={label}
      aria-labelledby={labelledBy}
      {getAriaValueText}
    />
  {/snippet}
</parts.LevelRuler>
