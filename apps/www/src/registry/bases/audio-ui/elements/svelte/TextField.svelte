<script lang="ts">
import type { ChangeDetails } from "@ui-sdk/core";
import { Field, FieldLabel } from "@ui-sdk/svelte/field";
import { Input } from "@ui-sdk/svelte/input";
import { Textarea } from "@ui-sdk/svelte/textarea";

let {
  defaultValue,
  disabled = false,
  label,
  maxLength,
  multiline = false,
  onValueChange,
  placeholder,
  readOnly = false,
  size = "default",
  value,
}: {
  /** The text at first, when it keeps its own. */
  defaultValue?: string;
  disabled?: boolean;
  /** Names the field, shown at its start, or above the text with lines: the text's accessible name too. */
  label: string;
  /** The most characters it takes. */
  maxLength?: number;
  /** Lines of text: the name above, the text below, growing as it is written. */
  multiline?: boolean;
  /** Every change of the text. */
  onValueChange?: (value: string, details: ChangeDetails) => void;
  /** What goes there, shown while it is empty. */
  placeholder?: string;
  /** Read and selected, not changed. */
  readOnly?: boolean;
  /** "sm" for a dense panel. */
  size?: "default" | "sm";
  /** The text, when it is held outside. */
  value?: string;
} = $props();
</script>

<div data-size={size} data-slot="text-field">
  <!-- ui-sdk's field ties the name to the text: a press anywhere in the field puts the caret in it. -->
  <Field data-multiline={multiline ? "" : undefined} {disabled}>
    <FieldLabel>{label}</FieldLabel>
    {#if multiline}
      <Textarea
        autocomplete="off"
        autoResize
        {defaultValue}
        maxlength={maxLength}
        {onValueChange}
        {placeholder}
        readonly={readOnly}
        rows={2}
        {value}
      />
    {:else}
      <Input
        autocomplete="off"
        {defaultValue}
        maxlength={maxLength}
        {onValueChange}
        {placeholder}
        readonly={readOnly}
        {value}
      />
    {/if}
  </Field>
</div>
