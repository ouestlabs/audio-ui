<script lang="ts" setup>
import type { ChangeDetails } from "@ui-sdk/core";
import {
  NumberInput,
  NumberInputControl,
  NumberInputGroup,
  NumberInputScrubArea,
} from "@ui-sdk/vue/number-input";
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import {
  bindReset,
  bindTypedValue,
  typedValueOf,
} from "@/registry/primitives/typed-value";

const props = withDefaults(
  defineProps<{
    /** The value it starts at, when it keeps its own value, and what a double click on its label or its unit returns it to. With none, it starts at `min`, or 0, and has no reset. */
    defaultValue?: number;
    disabled?: boolean;
    /** Keeps the label out of sight: it still names the field. */
    hideLabel?: boolean;
    /** Names the field, shown at its start unless `hideLabel`: drag it to scrub. */
    label: string;
    /** The language numbers are written and read in, `"fr"` for `1,5`. @default the page's */
    locale?: string;
    max?: number;
    min?: number;
    /** Reads a value typed in its unit, as the parameter does (`2k`, `2 kHz`), or returns `undefined` for text that is no value, refused on Enter with the range it takes. */
    parse?: (text: string) => number | undefined;
    /** Pixels of drag per step when scrubbing. */
    scrubSensitivity?: number;
    /** "sm" for a dense panel. */
    size?: "default" | "sm";
    step?: number;
    /** The unit after the value, such as "dB", "Hz" or "BPM": drag it to scrub. */
    unit?: string;
    /** The value, when it is held outside. */
    value?: number;
  }>(),
  {
    disabled: false,
    hideLabel: false,
    scrubSensitivity: 4,
    size: "default",
    step: 1,
  }
);

const emit = defineEmits<{
  /** Every change, as a scrub or a step goes; a typed value once it is committed. `details.cancel()` refuses it. */
  valueChange: [value: number, details: ChangeDetails];
  /** A gesture that changed the value ended: a scrub let go, a step, a typed value committed, a reset. */
  valueCommit: [value: number];
}>();

const own = ref(props.value ?? props.defaultValue ?? props.min ?? 0);
const current = computed(() => props.value ?? own.value);

/** How many digits after the point the step needs: 0.01 needs two. */
const format = computed(() => {
  const text = String(props.step);
  const point = text.indexOf(".");
  const digits = point < 0 ? 0 : text.length - point - 1;
  return {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
    // 1200 Hz, not 1,200.
    useGrouping: false,
  };
});

/** A change of the steps, a scrub or a reset, told as it comes: the field's own value follows unless it was refused. */
const changed = (next: number, details: ChangeDetails) => {
  emit("valueChange", next, details);
  if (!details.canceled) {
    own.value = next;
  }
};
const onValueChange = (next: number | null, details: ChangeDetails) => {
  // While it is being typed the field keeps its own text.
  if (next !== null && details.reason !== "input-change") {
    changed(next, details);
  }
};
const onValueCommit = (next: number | null) => {
  if (next !== null) {
    emit("valueCommit", next);
  }
};

// A value typed in its unit, and a reset on a double click, read as the props are at each key.
const host = ref<HTMLElement | null>(null);
let stops: (() => void)[] = [];
onMounted(() => {
  const el = host.value;
  if (!el) {
    return;
  }
  stops = [
    bindTypedValue(el, () =>
      props.parse
        ? typedValueOf({
            format: format.value,
            locale: props.locale,
            max: props.max,
            min: props.min,
            parse: props.parse,
            unit: props.unit,
            value: current.value,
          })
        : undefined
    ),
    bindReset(el, () => ({
      defaultValue: props.defaultValue,
      disabled: props.disabled,
      onValueChange: changed,
      onValueCommit: (next) => emit("valueCommit", next),
      value: current.value,
    })),
  ];
});
onBeforeUnmount(() => {
  for (const stop of stops) {
    stop();
  }
});
</script>

<template>
  <div data-slot="parameter-field" ref="host" :data-size="size">
    <NumberInput
      :disabled="disabled"
      :format="format"
      :large-step="step * 10"
      :locale="locale"
      :max="max"
      :min="min"
      :small-step="step / 10"
      :step="step"
      :value="current"
      :wheel="false"
      @value-change="onValueChange"
      @value-commit="onValueCommit"
    >
      <NumberInputGroup>
        <NumberInputScrubArea
          v-if="!hideLabel"
          :pixels-per-step="scrubSensitivity"
        >
          <span data-slot="parameter-field-label">{{ label }}</span>
        </NumberInputScrubArea>
        <NumberInputControl :aria-label="label" />
        <NumberInputScrubArea
          v-if="unit !== undefined"
          :pixels-per-step="scrubSensitivity"
        >
          <span data-slot="parameter-field-unit">{{ unit }}</span>
        </NumberInputScrubArea>
      </NumberInputGroup>
    </NumberInput>
  </div>
</template>
