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
import { computed, ref } from "vue";

const props = withDefaults(
  defineProps<{
    /** The value it starts at, when it keeps its own value. */
    defaultValue?: number;
    disabled?: boolean;
    /** Writes the value, at the end of the field and as the slider's value text: a unit, a sign, a pan's side. */
    format?: (value: number) => string;
    /** Names the field, shown at its start: the slider's accessible name too. */
    label: string;
    /** What Shift and the Page keys step by. */
    largeStep?: number;
    max?: number;
    min?: number;
    /** Where the fill starts, as a value: at 0 for a pan, the fill goes left or right from the centre, marked. @default min */
    origin?: number;
    /** "sm" for a dense panel. */
    size?: "default" | "sm";
    step?: number;
    /** The value, when it is held outside. */
    value?: number;
  }>(),
  { disabled: false, max: 100, min: 0, size: "default", step: 1 }
);

const emit = defineEmits<{
  /** Every change, as a press, a drag or a key goes. */
  valueChange: [value: number, details: ChangeDetails];
  /** A gesture that changed the value ended: a drag let go, a key. */
  valueCommit: [value: number];
}>();

const own = ref(props.value ?? props.defaultValue ?? props.min);
const current = computed(() => props.value ?? own.value);

/** Where a value sits along the field, in percent. */
const percentOf = (value: number) =>
  props.max > props.min
    ? Math.min(
        100,
        Math.max(0, ((value - props.min) / (props.max - props.min)) * 100)
      )
    : 0;
const from = computed(() =>
  props.origin === undefined ? null : percentOf(props.origin)
);
// The fill from the origin, as the track's variables: ui-sdk keeps a style it sets on its own parts.
const span = computed(() => {
  if (from.value === null) {
    return;
  }
  const at = percentOf(current.value);
  return {
    "--slider-field-from": `${Math.min(at, from.value)}%`,
    "--slider-field-size": `${Math.abs(at - from.value)}%`,
  };
});

const onValueChange = (next: number | number[], details: ChangeDetails) => {
  const value = Array.isArray(next) ? (next[0] ?? props.min) : next;
  emit("valueChange", value, details);
  if (!details.canceled) {
    own.value = value;
  }
};
const onValueCommit = (next: number | number[]) => {
  emit("valueCommit", Array.isArray(next) ? (next[0] ?? props.min) : next);
};
</script>

<template>
  <div data-slot="slider-field" :data-size="size">
    <Slider
      :disabled="disabled"
      :format="format"
      :large-step="largeStep"
      :max="max"
      :min="min"
      :step="step"
      :value="current"
      @value-change="onValueChange"
      @value-commit="onValueCommit"
    >
      <span aria-hidden="true" data-slot="slider-field-label">{{ label }}</span>
      <SliderControl>
        <SliderTrack :style="span">
          <SliderIndicator v-if="from === null" />
          <template v-else>
            <span
              aria-hidden="true"
              data-slot="slider-field-origin"
              :style="{ insetInlineStart: `${from}%` }"
            />
            <span aria-hidden="true" data-slot="slider-field-fill" />
          </template>
          <!-- The value's own input, which takes the keys: the fill's end shows where it is. -->
          <SliderThumb :aria-label="label" />
        </SliderTrack>
      </SliderControl>
      <SliderValue aria-hidden="true" />
    </Slider>
  </div>
</template>
