<script lang="ts" setup>
import type { ChangeDetails } from "@ui-sdk/core";
import { Radio, RadioGroup } from "@ui-sdk/vue/radio";

withDefaults(
  defineProps<{
    /** The value it starts at, when it keeps its own value. */
    defaultValue?: string;
    disabled?: boolean;
    /** Names the field, shown at its start: the group's accessible name too. */
    label: string;
    /** Its values, in the order the field shows them. */
    options: readonly { label: string; value: string }[];
    /** "sm" for a dense panel. */
    size?: "default" | "sm";
    /** The value, when it is held outside. */
    value?: string;
  }>(),
  { disabled: false, size: "default" }
);

const emit = defineEmits<{
  /** A value chosen, by a press or the arrows. */
  valueChange: [value: string, details: ChangeDetails];
}>();

// A radio group is never left with none chosen by a hand: what it reports is a value.
const choose = (next: string | null, details: ChangeDetails) => {
  if (next !== null) {
    emit("valueChange", next, details);
  }
};
</script>

<template>
  <div
    data-slot="choice-field"
    :data-disabled="disabled ? '' : undefined"
    :data-size="size"
  >
    <span aria-hidden="true" data-slot="choice-field-label">{{ label }}</span>
    <RadioGroup
      :aria-label="label"
      :default-value="defaultValue"
      :disabled="disabled"
      :value="value"
      @value-change="choose"
    >
      <Radio
        v-for="option in options"
        :key="option.value"
        :value="option.value"
      >
        {{ option.label }}
      </Radio>
    </RadioGroup>
  </div>
</template>
