<script lang="ts" setup>
import type { Glyph } from "@audio-ui/icons";
import { info } from "@audio-ui/icons/glyphs";
import { iconVNode } from "@audio-ui/icons/vue";
import type { ChangeDetails } from "@ui-sdk/core";
import { Field, FieldLabel } from "@ui-sdk/vue/field";
import { Input } from "@ui-sdk/vue/input";
import { Textarea } from "@ui-sdk/vue/textarea";
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipTrigger,
} from "@ui-sdk/vue/tooltip";

withDefaults(
  defineProps<{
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
    /** What goes there, shown while it is empty. */
    placeholder?: string;
    /** Read and selected, not changed. */
    readOnly?: boolean;
    /** "sm" for a dense panel. */
    size?: "default" | "sm";
    /** The text, when it is held outside. */
    value?: string;
  }>(),
  {
    defaultValue: undefined,
    disabled: false,
    multiline: false,
    readOnly: false,
    size: "default",
    value: undefined,
  }
);

const emit = defineEmits<{
  /** Every change of the text. */
  valueChange: [value: string, details: ChangeDetails];
  /** The text is done: the field left, or Enter on a single line, once it changed. */
  valueCommit: [value: string];
}>();

const onValueChange = (next: string, details: ChangeDetails) => {
  emit("valueChange", next, details);
};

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
    emit("valueCommit", text);
  }
};

/** A glyph, drawn at its slot's size. */
const GlyphOf = (attrs: { glyph: Glyph }) =>
  iconVNode(attrs.glyph, { size: "100%" });
</script>

<template>
  <div data-slot="text-field" :data-size="size">
    <!-- ui-sdk's field ties the name to the text: a press anywhere in the field puts the caret in it. -->
    <Field :data-multiline="multiline ? '' : undefined" :disabled="disabled">
      <FieldLabel
        ><span aria-hidden="true" data-slot="setting-field-icon" v-if="icon"
          ><GlyphOf :glyph="icon" /></span
        >{{ label }}</FieldLabel
      >
      <Tooltip toggleable v-if="hint">
        <TooltipTrigger
          data-part="setting-field-hint"
          :aria-label="`About ${label}`"
          ><span aria-hidden="true" data-slot="setting-field-hint-icon"
            ><GlyphOf :glyph="info" /></span
          ></TooltipTrigger
        >
        <TooltipContent data-part="setting-field-hint"
          >{{ hint }}<TooltipArrow /></TooltipContent
        >
      </Tooltip>
      <Textarea
        auto-resize
        autocomplete="off"
        v-if="multiline"
        :default-value="defaultValue"
        :maxlength="maxLength"
        :placeholder="placeholder"
        :readonly="readOnly"
        :rows="2"
        :value="value"
        @blur="commit"
        @focus="enter"
        @value-change="onValueChange"
      />
      <Input
        autocomplete="off"
        v-else
        :default-value="defaultValue"
        :maxlength="maxLength"
        :placeholder="placeholder"
        :readonly="readOnly"
        :value="value"
        @blur="commit"
        @focus="enter"
        @keydown.enter="commit"
        @value-change="onValueChange"
      />
    </Field>
  </div>
</template>
