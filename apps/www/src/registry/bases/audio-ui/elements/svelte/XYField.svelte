<script lang="ts">
import type { ComponentProps } from "svelte";
import { XYPad } from "@/registry/primitives/xypad/svelte/index";

let {
  formatValue,
  label,
  size = "default",
  ...rest
}: Omit<ComponentProps<typeof XYPad.Root>, "children"> & {
  /** Writes the point at the field's end, `x, y` in the pad's format without it. */
  formatValue?: (value: { x: number; y: number }) => string;
  /** Names the field, shown at its start: the pad's accessible name too. */
  label: string;
  /** "sm" for a dense panel. */
  size?: "default" | "sm";
} = $props();
</script>

<div data-size={size} data-slot="xy-field">
  <XYPad.Root {...rest}>
    <div data-slot="xy-field-header">
      <span aria-hidden="true" data-slot="xy-field-label">{label}</span>
      {#if formatValue}
        <XYPad.Value aria-hidden="true">
          {#snippet children(
            state
          )}
            {formatValue(state.value)}
          {/snippet}
        </XYPad.Value>
      {:else}
        <XYPad.Value aria-hidden="true" />
      {/if}
    </div>
    <XYPad.Control>
      <span
        aria-hidden="true"
        data-orientation="vertical"
        data-slot="xy-field-line"
      ></span>
      <span
        aria-hidden="true"
        data-orientation="horizontal"
        data-slot="xy-field-line"
      ></span>
      <XYPad.Thumb aria-label={label} />
    </XYPad.Control>
  </XYPad.Root>
</div>
