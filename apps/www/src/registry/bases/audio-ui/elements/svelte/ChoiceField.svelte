<script lang="ts">
import type { ChangeDetails } from "@ui-sdk/core";
import { Radio, RadioGroup } from "@ui-sdk/svelte/radio";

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
</script>

<div
  data-disabled={disabled ? "" : undefined}
  data-size={size}
  data-slot="choice-field"
>
  <span aria-hidden="true" data-slot="choice-field-label">{label}</span>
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
