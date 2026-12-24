<script lang="ts" setup>
import { minus, plus, width } from "@audio-ui/icons/glyphs";
import { iconVNode } from "@audio-ui/icons/vue";
import type { ChangeDetails } from "@ui-sdk/core";
import {
  NumberInput,
  NumberInputControl,
  NumberInputDecrement,
  NumberInputIncrement,
  NumberInputScrubArea,
  NumberInputScrubAreaCursor,
} from "@ui-sdk/vue/number-input";
import {
  type ComponentPublicInstance,
  computed,
  type FunctionalComponent,
  h,
  onBeforeUnmount,
  onMounted,
  ref,
} from "vue";
import {
  bindAddons,
  parameterFieldFormat,
  parameterFieldSteppers,
  parameterFieldParts as parts,
  parameterFieldSizes as sizes,
} from "@/registry/bases/audio-ui/elements/parameter-field-parts";
import { cn } from "@/registry/lib/utils";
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
    /** How the value is shown and read back, past `precision`: a sign, a percent, grouping (off by default). */
    format?: Intl.NumberFormatOptions;
    /** Keeps the label out of sight: it still names the field. */
    hideLabel?: boolean;
    /** Names the field, shown at its start unless `hideLabel`: drag it to scrub. */
    label: string;
    /** The step of Shift, the Page keys, and a scrub with Shift held. @default step × 10 */
    largeStep?: number;
    /** The language numbers are written and read in, `"fr"` for `1,5`. @default the page's */
    locale?: string;
    max?: number;
    min?: number;
    /** Reads a value typed in its unit, as the parameter does (`2k`, `2 kHz`), or returns `undefined` for text that is no value, refused on Enter with the range it takes. */
    parse?: (text: string) => number | undefined;
    /** Digits after the point. @default as many as `step` has, or as `format` says when it is given */
    precision?: number;
    /** Which way a drag on the label or the unit moves the value: sideways or up and down. `false` for no scrubbing. */
    scrub?: "horizontal" | "vertical" | false;
    /** Pixels of drag per step when scrubbing. */
    scrubSensitivity?: number;
    /** What the field shows at its start, when the label is longer than the room. @default label */
    shortLabel?: string;
    /** "sm" for a dense panel. */
    size?: "default" | "sm";
    /** The step of Alt, and of a scrub with Alt held. @default step ÷ 10 */
    smallStep?: number;
    step?: number;
    /** Adds a decrement and an increment button either side, named "Decrease" and "Increase" and the label, or as given. */
    steppers?: boolean | { decrement: string; increment: string };
    /** The unit after the value, such as "dB", "Hz" or "BPM": drag it to scrub. */
    unit?: string;
    /** The value, when it is held outside. */
    value?: number;
  }>(),
  {
    disabled: false,
    hideLabel: false,
    scrub: "horizontal",
    scrubSensitivity: 4,
    size: "default",
    step: 1,
    steppers: false,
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
const shown = computed(() =>
  parameterFieldFormat(props.step, props.precision, props.format)
);
const names = computed(() =>
  parameterFieldSteppers(props.label, props.steppers)
);
const start = cn(
  parts["input-group-addon"],
  parts["input-group-addon[data-align=inline-start]"]
);
const end = cn(
  parts["input-group-addon"],
  parts["input-group-addon[data-align=inline-end]"]
);

const scrubbed = computed(() => !!props.scrub && !props.disabled);
const area = computed(() => {
  const orientation = props.scrub || "horizontal";
  return {
    class: cn(
      parts["number-input-scrub-area"],
      parts[`number-input-scrub-area[data-orientation=${orientation}]`]
    ),
    orientation,
    pixelsPerStep: props.scrubSensitivity,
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
const field = ref<ComponentPublicInstance | null>(null);
let stops: (() => void)[] = [];
onMounted(() => {
  const el = field.value?.$el;
  if (!(el instanceof HTMLElement)) {
    return;
  }
  stops = [
    bindAddons(el),
    bindTypedValue(el, () =>
      props.parse
        ? typedValueOf({
            format: shown.value,
            host: el,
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

/** The name or the unit, in a strip a drag scrubs the number from: alone when the field takes no scrub. */
const Scrubbed: FunctionalComponent = (_props, { slots }) =>
  scrubbed.value
    ? h(NumberInputScrubArea, area.value, () => [
        slots.default?.(),
        h(NumberInputScrubAreaCursor, { class: "drop-shadow-sm" }, () =>
          iconVNode(width, { class: "size-5" })
        ),
      ])
    : slots.default?.();
const Minus = () => iconVNode(minus);
const Plus = () => iconVNode(plus);
</script>

<template>
  <NumberInput
    data-part="parameter-field"
    role="group"
    ref="field"
    :class="cn(parts['number-input'], size === 'sm' && sizes['number-input'].sm)"
    :data-size="size"
    :disabled="disabled"
    :format="shown"
    :large-step="largeStep ?? step * 10"
    :locale="locale"
    :max="max"
    :min="min"
    :small-step="smallStep ?? step / 10"
    :step="step"
    :value="current"
    :wheel="false"
    @value-change="onValueChange"
    @value-commit="onValueCommit"
  >
    <div
      data-align="inline-start"
      data-slot="input-group-addon"
      role="group"
      v-if="!hideLabel"
      :class="start"
    >
      <Scrubbed>
        <span
          data-part="parameter-field-label"
          :class="cn(parts['parameter-field-label'], size === 'sm' && sizes['parameter-field-label'].sm)"
          >{{
            shortLabel ?? label
          }}</span
        >
      </Scrubbed>
    </div>
    <div
      data-align="inline-start"
      data-slot="input-group-addon"
      role="group"
      v-if="steppers"
      :class="start"
    >
      <NumberInputDecrement :aria-label="names.decrement" :class="parts.button">
        <template #render="{ props: button }">
          <button
            v-bind="button"
            data-size="icon-xs"
            data-slot="button"
            type="button"
          >
            <Minus />
          </button>
        </template>
      </NumberInputDecrement>
    </div>
    <NumberInputControl
      :aria-label="label"
      :class="parts['input-group-control']"
    >
      <template #render="{ props: control }">
        <!-- The group's focus and invalid styles find its control by this slot. -->
        <input v-bind="control" data-slot="input-group-control">
      </template>
    </NumberInputControl>
    <div
      data-align="inline-end"
      data-slot="input-group-addon"
      role="group"
      v-if="unit !== undefined || steppers"
      :class="end"
    >
      <Scrubbed v-if="unit !== undefined">
        <span
          data-part="parameter-field-unit"
          :class="parts['parameter-field-unit']"
          >{{
            unit
          }}</span
        >
      </Scrubbed>
      <NumberInputIncrement
        v-if="steppers"
        :aria-label="names.increment"
        :class="parts.button"
      >
        <template #render="{ props: button }">
          <button
            v-bind="button"
            data-size="icon-xs"
            data-slot="button"
            type="button"
          >
            <Plus />
          </button>
        </template>
      </NumberInputIncrement>
    </div>
  </NumberInput>
</template>
