<script lang="ts">
import type { Glyph } from "@audio-ui/icons";
import { iconElement } from "@audio-ui/icons/dom";
import { info } from "@audio-ui/icons/glyphs";
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipTrigger,
} from "@ui-sdk/svelte/tooltip";
import type { ComponentProps } from "svelte";
import { XYPad } from "@/registry/primitives/xypad/svelte/index";

let {
  formatValue,
  hint,
  icon,
  label,
  size = "default",
  ...rest
}: Omit<ComponentProps<typeof XYPad.Root>, "children"> & {
  /** Writes the point at the field's end, `x, y` in the pad's format without it. */
  formatValue?: (value: { x: number; y: number }) => string;
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** Names the field, shown at its start: the pad's accessible name too. */
  label: string;
  /** "sm" for a dense panel. */
  size?: "default" | "sm";
} = $props();

/** Draws a glyph in its slot, at the slot's size. */
const drawIcon = (shape: Glyph) => (slot: HTMLElement) => {
  slot.replaceChildren(iconElement(shape, { size: "100%" }));
};
</script>

<div data-size={size} data-slot="xy-field">
  <XYPad.Root {...rest}>
    <div data-slot="xy-field-header">
      <span aria-hidden="true" data-slot="xy-field-label"
        >{#if icon}
          <span
            aria-hidden="true"
            data-slot="setting-field-icon"
            {@attach drawIcon(icon)}
          ></span>
        {/if}
        {label}</span
      >
      {#if hint}
        <Tooltip toggleable>
          <TooltipTrigger
            aria-label={`About ${label}`}
            data-part="setting-field-hint"
            ><span
              aria-hidden="true"
              data-slot="setting-field-hint-icon"
              {@attach drawIcon(info)}
            ></span></TooltipTrigger
          >
          <TooltipContent data-part="setting-field-hint"
            >{hint}<TooltipArrow /></TooltipContent
          >
        </Tooltip>
      {/if}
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
