<script lang="ts">
import type { Glyph } from "@audio-ui/icons";
import { iconElement } from "@audio-ui/icons/dom";
import { check, chevronsUpDown } from "@audio-ui/icons/glyphs";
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

let {
  defaultValue,
  disabled = false,
  label,
  onValueChange,
  options,
  size = "default",
  value,
}: {
  /** The value it starts at, when it keeps its own value. */
  defaultValue?: string;
  disabled?: boolean;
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

// A glyph drawn into the slot that holds it, at its size.
const glyph = (shape: Glyph) => (slot: HTMLElement) => {
  slot.replaceChildren(iconElement(shape, { size: "100%" }));
};
</script>

<div data-size={size} data-slot="select-field">
  <Select {defaultValue} {disabled} {items} onValueChange={choose} {value}>
    <SelectTrigger aria-label={label}>
      <span aria-hidden="true" data-slot="select-field-label">{label}</span>
      <span data-slot="select-field-value">
        <SelectValue />
        <span
          data-slot="select-field-icon"
          {@attach glyph(chevronsUpDown)}
        ></span>
      </span>
    </SelectTrigger>
    <SelectContent data-part="select-field">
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
