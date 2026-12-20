<script lang="ts" setup>
import type { ChangeDetails } from "@ui-sdk/core";
import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
  SliderValue,
} from "@ui-sdk/vue/slider";

withDefaults(
  defineProps<{
    /** Both ends at first, low first, when it keeps its own value. */
    defaultValue?: number[];
    disabled?: boolean;
    /** Writes each end, at the end of the field and as its value text: a unit, a note, a bar. */
    format?: (value: number) => string;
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
      <span aria-hidden="true" data-slot="range-field-label">{{ label }}</span>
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
