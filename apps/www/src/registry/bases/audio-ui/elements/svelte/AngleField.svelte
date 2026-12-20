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
import { Knob } from "@/registry/primitives/knob/svelte/index";

/** Writes an angle in whole degrees: `90°`. */
const DEGREES: Intl.NumberFormatOptions = {
  maximumFractionDigits: 0,
  style: "unit",
  unit: "degree",
  unitDisplay: "narrow",
};

/** Reads a typed angle, with its unit or without: `90`, `90°`, `-45`. */
const readAngle = (text: string) => Number.parseFloat(text.replace(",", "."));

let {
  hint,
  icon,
  label,
  size = "default",
  ...rest
}: Omit<ComponentProps<typeof Knob.Root>, "children"> & {
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** Names the field, shown at its start: the dial's accessible name too. */
  label: string;
  /** "sm" for a dense panel. */
  size?: "default" | "sm";
} = $props();

/** Draws a glyph in its slot, at the slot's size. */
const drawIcon = (shape: Glyph) => (slot: HTMLElement) => {
  slot.replaceChildren(iconElement(shape, { size: "100%" }));
};
</script>

<div data-size={size} data-slot="angle-field">
  <Knob.Root
    defaultValue={0}
    editable
    format={DEGREES}
    largeStep={(rest.step ?? 1) * 10}
    max={360}
    min={0}
    parse={readAngle}
    wrap
    {...rest}
  >
    <span aria-hidden="true" data-slot="angle-field-label"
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
    <div data-slot="angle-field-control">
      <Knob.Control>
        <Knob.Indicator strokeWidth={5} />
        <Knob.Thumb aria-label={label} />
      </Knob.Control>
      <Knob.Value aria-label={label} />
    </div>
  </Knob.Root>
</div>
