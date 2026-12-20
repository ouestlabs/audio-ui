<script lang="ts">
import type { Glyph } from "@audio-ui/icons";
import { iconElement } from "@audio-ui/icons/dom";
import { info } from "@audio-ui/icons/glyphs";
import type { ChangeDetails } from "@ui-sdk/core";
import { Radio, RadioGroup } from "@ui-sdk/svelte/radio";
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipTrigger,
} from "@ui-sdk/svelte/tooltip";

let {
  defaultValue,
  disabled = false,
  hint,
  icon,
  label,
  onValueChange,
  options,
  size = "default",
  value,
}: {
  /** The value it starts at, when it keeps its own value. */
  defaultValue?: string;
  disabled?: boolean;
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** Names the field, shown at its start: the group's accessible name too. */
  label: string;
  /** A value chosen, by a press or the arrows. */
  onValueChange?: (value: string, details: ChangeDetails) => void;
  /** Its values, in the order the field shows them. */
  options: readonly { label: string; value: string }[];
  /** "sm" for a dense panel. */
  size?: "default" | "sm";
  /** The value, when it is held outside. */
  value?: string;
} = $props();

// A radio group is never left with none chosen by a hand: what it reports is a value.
const choose = (next: string | null, details: ChangeDetails) => {
  if (next !== null) {
    onValueChange?.(next, details);
  }
};

/** Draws a glyph in its slot, at the slot's size. */
const drawIcon = (shape: Glyph) => (slot: HTMLElement) => {
  slot.replaceChildren(iconElement(shape, { size: "100%" }));
};
</script>

<div
  data-disabled={disabled ? "" : undefined}
  data-size={size}
  data-slot="choice-field"
>
  <span aria-hidden="true" data-slot="choice-field-label"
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
  <RadioGroup
    aria-label={label}
    {defaultValue}
    {disabled}
    onValueChange={choose}
    {value}
  >
    {#each options as option (option.value)}
      <Radio value={option.value}>{option.label}</Radio>
    {/each}
  </RadioGroup>
</div>
