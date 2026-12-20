<script lang="ts" setup>
import type { ChangeDetails } from "@ui-sdk/core";
import { Field, FieldLabel } from "@ui-sdk/vue/field";
import { Input } from "@ui-sdk/vue/input";
import { Textarea } from "@ui-sdk/vue/textarea";

withDefaults(
  defineProps<{
    /** The text at first, when it keeps its own. */
    defaultValue?: string;
    disabled?: boolean;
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
}>();

const onValueChange = (next: string, details: ChangeDetails) => {
  emit("valueChange", next, details);
};
</script>

<template>
  <div data-slot="text-field" :data-size="size">
    <!-- ui-sdk's field ties the name to the text: a press anywhere in the field puts the caret in it. -->
    <Field :data-multiline="multiline ? '' : undefined" :disabled="disabled">
      <FieldLabel>{{ label }}</FieldLabel>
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
        @value-change="onValueChange"
      />
    </Field>
  </div>
</template>
