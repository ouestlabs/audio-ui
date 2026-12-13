<script lang="ts" setup>
import { check, chevronsUpDown } from "@audio-ui/icons/glyphs";
import { iconVNode } from "@audio-ui/icons/vue";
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
} from "@ui-sdk/vue/select";

const props = withDefaults(
  defineProps<{
    /** The value it starts at, when it keeps its own value. */
    defaultValue?: string;
    disabled?: boolean;
    /** Names the field, shown at its start: the trigger's accessible name too. */
    label: string;
    /** Its values, in the order the menu lists them. */
    options: readonly { label: string; value: string }[];
    /** "sm" for a dense panel. */
    size?: "default" | "sm";
    /** The value, when it is held outside. */
    value?: string;
  }>(),
  { disabled: false, size: "default" }
);

const emit = defineEmits<{
  /** A value chosen in the menu, by a press or the keys. */
  valueChange: [value: string, details: ChangeDetails];
}>();

// The glyphs, drawn at the size of the slot that holds them.
const Arrows = () => iconVNode(chevronsUpDown, { size: "100%" });
const Check = () => iconVNode(check, { size: "100%" });

// A select is never left with none chosen by a hand: what it reports is a value.
const choose = (next: string | null, details: ChangeDetails) => {
  if (next !== null) {
    emit("valueChange", next, details);
  }
};
</script>

<template>
  <div data-slot="select-field" :data-size="size">
    <Select
      :default-value="defaultValue"
      :disabled="disabled"
      :items="[...props.options]"
      :value="value"
      @value-change="choose"
    >
      <SelectTrigger :aria-label="label">
        <span aria-hidden="true" data-slot="select-field-label">{{
          label
        }}</span>
        <span data-slot="select-field-value">
          <SelectValue />
          <span data-slot="select-field-icon"><Arrows /></span>
        </span>
      </SelectTrigger>
      <SelectContent data-part="select-field">
        <SelectGroup>
          <SelectItem
            v-for="option in options"
            :key="option.value"
            :value="option.value"
          >
            <SelectItemText>{{ option.label }}</SelectItemText>
            <SelectItemIndicator>
              <span data-slot="select-field-check"><Check /></span>
            </SelectItemIndicator>
          </SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
  </div>
</template>
