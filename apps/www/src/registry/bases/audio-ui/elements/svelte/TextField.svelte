<script lang="ts">
import type { Glyph } from "@audio-ui/icons";
import { iconElement } from "@audio-ui/icons/dom";
import { info } from "@audio-ui/icons/glyphs";
import type { ChangeDetails } from "@ui-sdk/core";
import { Field, FieldLabel } from "@ui-sdk/svelte/field";
import { Input } from "@ui-sdk/svelte/input";
import { Textarea } from "@ui-sdk/svelte/textarea";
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
  maxLength,
  multiline = false,
  onValueChange,
  onValueCommit,
  placeholder,
  readOnly = false,
  size = "default",
  value,
}: {
  /** The text at first, when it keeps its own. */
  defaultValue?: string;
  disabled?: boolean;
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** Names the field, shown at its start, or above the text with lines: the text's accessible name too. */
  label: string;
  /** The most characters it takes. */
  maxLength?: number;
  /** Lines of text: the name above, the text below, growing as it is written. */
  multiline?: boolean;
  /** Every change of the text. */
  onValueChange?: (value: string, details: ChangeDetails) => void;
  /** The text is done: the field left, or Enter on a single line, once it changed. */
  onValueCommit?: (value: string) => void;
  /** What goes there, shown while it is empty. */
  placeholder?: string;
  /** Read and selected, not changed. */
  readOnly?: boolean;
  /** "sm" for a dense panel. */
  size?: "default" | "sm";
  /** The text, when it is held outside. */
  value?: string;
} = $props();

// The text as it was last committed, or as the field was entered: a commit says a change, once.
let committed: string | null = null;
const textOf = (event: Event) =>
  (event.currentTarget as HTMLInputElement | HTMLTextAreaElement).value;
const enter = (event: FocusEvent) => {
  committed = textOf(event);
};
const commit = (event: Event) => {
  const text = textOf(event);
  if (text !== committed) {
    committed = text;
    onValueCommit?.(text);
  }
};
const press = (event: KeyboardEvent) => {
  if (event.key === "Enter") {
    commit(event);
  }
};

/** Draws a glyph in its slot, at the slot's size. */
const drawIcon = (shape: Glyph) => (slot: HTMLElement) => {
  slot.replaceChildren(iconElement(shape, { size: "100%" }));
};
</script>

<div data-size={size} data-slot="text-field">
  <!-- ui-sdk's field ties the name to the text: a press anywhere in the field puts the caret in it. -->
  <Field data-multiline={multiline ? "" : undefined} {disabled}>
    <FieldLabel
      >{#if icon}
        <span
          aria-hidden="true"
          data-slot="setting-field-icon"
          {@attach drawIcon(icon)}
        ></span>
      {/if}
      {label}</FieldLabel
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
    {#if multiline}
      <Textarea
        autocomplete="off"
        autoResize
        {defaultValue}
        maxlength={maxLength}
        onblur={commit}
        onfocus={enter}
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
        onblur={commit}
        onfocus={enter}
        onkeydown={press}
        {onValueChange}
        {placeholder}
        readonly={readOnly}
        {value}
      />
    {/if}
  </Field>
</div>
