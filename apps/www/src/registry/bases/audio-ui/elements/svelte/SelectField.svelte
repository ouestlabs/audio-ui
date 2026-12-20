<script lang="ts">
import type { Glyph } from "@audio-ui/icons";
import { iconElement } from "@audio-ui/icons/dom";
import { check, chevronsUpDown, info } from "@audio-ui/icons/glyphs";
import type { ChangeDetails } from "@ui-sdk/core";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/svelte/select";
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
  /** Names the field, shown at its start: the trigger's accessible name too. */
  label: string;
  /** A value chosen in the menu, by a press or the keys. */
  onValueChange?: (value: string, details: ChangeDetails) => void;
  /** Its values, in the order the menu lists them. */
  options: readonly { label: string; value: string }[];
  /** "sm" for a dense panel. */
  size?: "default" | "sm";
  /** The value, when it is held outside. */
  value?: string;
} = $props();

// The select writes the value it has from its items, the menu shut.
const items = $derived([...options]);

// A select is never left with none chosen by a hand: what it reports is a value.
const choose = (next: string | null, details: ChangeDetails) => {
  if (next !== null) {
    onValueChange?.(next, details);
  }
};

// The menu opens against the whole row, as wide as it, not against the trigger at its end.
let row = $state<HTMLElement>();

// A glyph drawn into the slot that holds it, at its size.
const glyph = (shape: Glyph) => (slot: HTMLElement) => {
  slot.replaceChildren(iconElement(shape, { size: "100%" }));
};
</script>

<!-- The row holds the name, its hint and the trigger, whose box reaches over the row: a press anywhere opens the menu. -->
<div
  data-disabled={disabled ? "" : undefined}
  data-size={size}
  data-slot="select-field"
>
  <span aria-hidden="true" data-slot="select-field-label"
    >{#if icon}
      <span
        aria-hidden="true"
        data-slot="setting-field-icon"
        {@attach glyph(icon)}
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
          {@attach glyph(info)}
        ></span></TooltipTrigger
      >
      <TooltipContent data-part="setting-field-hint"
        >{hint}<TooltipArrow /></TooltipContent
      >
    </Tooltip>
  {/if}
  <Select {defaultValue} {disabled} {items} onValueChange={choose} {value}>
    <SelectTrigger aria-label={label}>
      <span data-slot="select-field-value">
        <SelectValue />
        <span
          data-slot="select-field-icon"
          {@attach glyph(chevronsUpDown)}
        ></span>
      </span>
    </SelectTrigger>
    <SelectContent anchor={row} data-part="select-field">
      <SelectGroup>
        {#each options as option (option.value)}
          <SelectItem value={option.value}>
            <SelectItemText>{option.label}</SelectItemText>
            <SelectItemIndicator>
              <span
                data-slot="select-field-check"
                {@attach glyph(check)}
              ></span>
            </SelectItemIndicator>
          </SelectItem>
        {/each}
      </SelectGroup>
    </SelectContent>
  </Select>
</div>
