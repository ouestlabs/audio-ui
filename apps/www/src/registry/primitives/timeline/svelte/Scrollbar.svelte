<script lang="ts">
import type { ComponentProps, Snippet } from "svelte";
import { type Known, parts } from "./parts";

/** Where the window is in the whole timeline: a drag, a press off its thumb or its native input's keys scroll it. */
let {
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children: content,
  getAriaValueText,
  ...rest
}: Omit<Known<ComponentProps<typeof parts.Scrollbar>>, "children"> & {
  "aria-describedby"?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  children?: Snippet;
  getAriaValueText?: (value: number, duration: number) => string;
} = $props();
</script>

<parts.Scrollbar {...rest}>
  {#snippet children()}
    {@render content?.()}
    <parts.ScrollInput
      aria-describedby={describedBy}
      aria-label={label}
      aria-labelledby={labelledBy}
      {getAriaValueText}
    />
  {/snippet}
</parts.Scrollbar>
