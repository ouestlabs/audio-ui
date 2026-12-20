<script lang="ts" setup>
import type { Glyph } from "@audio-ui/icons";
import { info } from "@audio-ui/icons/glyphs";
import { iconVNode } from "@audio-ui/icons/vue";
import type { ChangeDetails } from "@ui-sdk/core";
import { Radio, RadioGroup } from "@ui-sdk/vue/radio";
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipTrigger,
} from "@ui-sdk/vue/tooltip";

withDefaults(
  defineProps<{
    /** The value it starts at, when it keeps its own value. */
    defaultValue?: string;
    disabled?: boolean;
    /** A short note on what the setting does, shown by an info button after its name. */
    hint?: string;
    /** A glyph before its name, from `@audio-ui/icons`. */
    icon?: Glyph;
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

/** A glyph, drawn at its slot's size. */
const GlyphOf = (attrs: { glyph: Glyph }) =>
  iconVNode(attrs.glyph, { size: "100%" });
</script>

<template>
  <div
    data-slot="choice-field"
    :data-disabled="disabled ? '' : undefined"
    :data-size="size"
  >
    <span aria-hidden="true" data-slot="choice-field-label"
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
