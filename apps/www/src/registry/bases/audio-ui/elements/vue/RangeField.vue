<script lang="ts" setup>
import type { Glyph } from "@audio-ui/icons";
import { info } from "@audio-ui/icons/glyphs";
import { iconVNode } from "@audio-ui/icons/vue";
import type { ChangeDetails } from "@ui-sdk/core";
import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
  SliderValue,
} from "@ui-sdk/vue/slider";
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipTrigger,
} from "@ui-sdk/vue/tooltip";

withDefaults(
  defineProps<{
    /** Both ends at first, low first, when it keeps its own value. */
    defaultValue?: number[];
    disabled?: boolean;
    /** Writes each end, at the end of the field and as its value text: a unit, a note, a bar. */
    format?: (value: number) => string;
    /** A short note on what the setting does, shown by an info button after its name. */
    hint?: string;
    /** A glyph before its name, from `@audio-ui/icons`. */
    icon?: Glyph;
    /** Names the field, shown at its start: each end's accessible name begins with it. */
    label: string;
    /** What Shift and the Page keys step by. */
    largeStep?: number;
    max?: number;
    min?: number;
    /** How many steps the ends stay apart. */
    minStepsBetweenThumbs?: number;
    /** "sm" for a dense panel. */
    size?: "default" | "sm";
    step?: number;
    /** Both ends, low first, when they are held outside. */
    value?: number[];
  }>(),
  { disabled: false, max: 100, min: 0, size: "default", step: 1 }
);

const emit = defineEmits<{
  /** Every change, as a press, a drag or a key goes. */
  valueChange: [value: number[], details: ChangeDetails];
  /** A gesture that changed the value ended: a drag let go, a key. */
  valueCommit: [value: number[]];
}>();

const toEnds = (next: number | number[]) =>
  Array.isArray(next) ? next : [next];
const onValueChange = (next: number | number[], details: ChangeDetails) => {
  emit("valueChange", toEnds(next), details);
};
const onValueCommit = (next: number | number[]) => {
  emit("valueCommit", toEnds(next));
};

/** A glyph, drawn at its slot's size. */
const GlyphOf = (attrs: { glyph: Glyph }) =>
  iconVNode(attrs.glyph, { size: "100%" });
</script>

<template>
  <div data-slot="range-field" :data-size="size">
    <Slider
      :default-value="defaultValue"
      :disabled="disabled"
      :format="format"
      :large-step="largeStep"
      :max="max"
      :min="min"
      :min-steps-between-thumbs="minStepsBetweenThumbs"
      :step="step"
      :value="value"
      @value-change="onValueChange"
      @value-commit="onValueCommit"
    >
      <span aria-hidden="true" data-slot="range-field-label"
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
      <SliderControl>
        <SliderTrack>
          <SliderIndicator />
          <!-- Each end's own input, which takes the keys: the fill's ends show where they are, and the one the keys move draws itself. -->
          <SliderThumb :aria-label="`${label} start`" :index="0" />
          <SliderThumb :aria-label="`${label} end`" :index="1" />
        </SliderTrack>
      </SliderControl>
      <SliderValue aria-hidden="true" />
    </Slider>
  </div>
</template>
