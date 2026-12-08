<script lang="ts">
import type { ComponentProps, Snippet } from "svelte";
import { type Known, parts } from "./parts";

/** Resizes one edge of the selection, by dragging or from the keyboard through its native input. */
let {
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children: content,
  edge,
  getAriaValueText,
  ...rest
}: Omit<Known<ComponentProps<typeof parts.SelectionStart>>, "children"> & {
  "aria-describedby"?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  children?: Snippet;
  /** The edge of the selection this handle resizes. */
  edge: "end" | "start";
  /** Returns how the edge's position is announced. Defaults to its share, e.g. `"30%"`. */
  getAriaValueText?: (value: number, duration: number) => string;
} = $props();
</script>

{#if edge === "start"}
  <parts.SelectionStart {...rest}>
    {#snippet children()}
      {@render content?.()}
      <parts.SelectionStartInput
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        {getAriaValueText}
      />
    {/snippet}
  </parts.SelectionStart>
{:else}
  <parts.SelectionEnd {...rest}>
    {#snippet children()}
      {@render content?.()}
      <parts.SelectionEndInput
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        {getAriaValueText}
      />
    {/snippet}
  </parts.SelectionEnd>
{/if}
