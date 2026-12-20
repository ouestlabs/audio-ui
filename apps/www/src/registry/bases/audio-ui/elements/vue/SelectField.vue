<script lang="ts" setup>
import type { Glyph } from "@audio-ui/icons";
import { check, chevronsUpDown, info } from "@audio-ui/icons/glyphs";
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
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipTrigger,
} from "@ui-sdk/vue/tooltip";
import { ref } from "vue";

const props = withDefaults(
  defineProps<{
    /** The value it starts at, when it keeps its own value. */
    defaultValue?: string;
    disabled?: boolean;
    /** A short note on what the setting does, shown by an info button after its name. */
    hint?: string;
    /** A glyph before its name, from `@audio-ui/icons`. */
    icon?: Glyph;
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

// The menu opens against the whole row, as wide as it, not against the trigger at its end.
const row = ref<HTMLElement>();

/** A glyph, drawn at its slot's size. */
const GlyphOf = (attrs: { glyph: Glyph }) =>
  iconVNode(attrs.glyph, { size: "100%" });
</script>

<template>
  <!-- The row holds the name, its hint and the trigger, whose box reaches over the row: a press anywhere opens the menu. -->
  <div
    data-slot="select-field"
    ref="row"
    :data-disabled="disabled ? '' : undefined"
    :data-size="size"
  >
    <span aria-hidden="true" data-slot="select-field-label"
      ><span aria-hidden="true" data-slot="setting-field-icon" v-if="icon"
        ><GlyphOf :glyph="icon" /></span
      >{{ label }}</span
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
    <Select
      :default-value="defaultValue"
      :disabled="disabled"
      :items="[...props.options]"
      :value="value"
      @value-change="choose"
    >
      <SelectTrigger :aria-label="label">
        <span data-slot="select-field-value">
          <SelectValue />
          <span data-slot="select-field-icon"><Arrows /></span>
        </span>
      </SelectTrigger>
      <SelectContent data-part="select-field" :anchor="row">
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
