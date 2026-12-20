<script lang="ts" setup>
import { computed } from "vue";
import {
  faderParts,
  faderSizes,
} from "@/registry/bases/audio-ui/elements/fader-parts";
import { cn } from "@/registry/lib/utils";
import { Fader } from "@/registry/primitives/fader/vue";

/** A graduation on the fader's scale: a value, or a value and its label. */
export type FaderMark = number | { label?: string; value: number };

const props = withDefaults(
  defineProps<{
    /** Lets you type the value: a double click on the readout, or Enter or F2 on the fader. */
    editableValue?: boolean;
    /** Prints the value in the readout and in what screen readers announce, e.g. as `"-6 dB"`. */
    formatValue?: (value: number) => string;
    /** Graduations drawn beside the track: a ruler for the value. */
    marks?: readonly FaderMark[];
    orientation?: "horizontal" | "vertical";
    size?: "sm" | "default" | "lg";
    /** How many grip lines the thumb carries, or `false` for none. */
    thumbMarks?: number | false;
    /** When the value shows beside the thumb: while hovered, dragged or focused (`auto`), `always`, or `hidden`. */
    valueLabel?: "always" | "auto" | "hidden";
  }>(),
  {
    orientation: "vertical",
    size: "default",
    thumbMarks: 3,
    valueLabel: "auto",
  }
);

defineOptions({ inheritAttrs: false });

/** The classes of a part, with those of the fader's size. */
const look = (slot: keyof typeof faderParts) =>
  cn(
    faderParts[slot],
    (faderSizes as Record<string, Record<string, string>>)[slot]?.[props.size]
  );

// The fader's options go to its root, its name to the thumb's input, its classes after the fader's own.
const forRoot = ({
  "aria-describedby": _describedBy,
  "aria-label": _label,
  "aria-labelledby": _labelledBy,
  class: _class,
  ...rest
}: Record<string, unknown>) => rest;

const markValue = (mark: FaderMark) =>
  typeof mark === "number" ? mark : mark.value;
const markLabel = (mark: FaderMark) =>
  typeof mark === "number" ? undefined : mark.label;

/** What the scale holds, for the parts to leave it room: labels, ticks alone, or nothing. */
const scale = computed(() => {
  if (!props.marks) {
    return;
  }
  return props.marks.some((mark) => markLabel(mark) !== undefined)
    ? "labels"
    : "ticks";
});

const grips = computed(() =>
  props.thumbMarks === false ? 0 : props.thumbMarks
);

// The readout's format: formatValue, else a `format` given as an attribute.
const valueFormat = ({ format }: Record<string, unknown>) =>
  props.formatValue ??
  (format as
    | Intl.NumberFormatOptions
    | ((value: number) => string)
    | undefined);

const ariaValueText = computed(() => {
  const format = props.formatValue;
  return format
    ? (_formatted: string, value: number) => format(value)
    : undefined;
});
</script>

<template>
  <Fader.Root
    v-bind="forRoot($attrs)"
    :class="cn(look('fader'), $attrs.class as string)"
    :data-marks="scale"
    :data-readout="valueLabel === 'hidden' ? undefined : valueLabel"
    :data-size="size"
    :editable="editableValue"
    :format="valueFormat($attrs)"
    :orientation="orientation"
  >
    <Fader.Control :class="look('fader-control')">
      <Fader.Track :class="look('fader-track')">
        <Fader.Indicator :class="look('fader-indicator')" />
      </Fader.Track>
      <div
        aria-hidden="true"
        data-slot="fader-scale"
        v-if="marks"
        :class="look('fader-scale')"
      >
        <Fader.Mark
          v-for="mark in marks"
          :key="markValue(mark)"
          :class="look('fader-mark')"
          :value="markValue(mark)"
        >
          <span data-slot="fader-mark-tick" :class="look('fader-mark-tick')" />
          <span
            data-slot="fader-mark-label"
            v-if="markLabel(mark) !== undefined"
            :class="look('fader-mark-label')"
            >{{
              markLabel(mark)
            }}</span
          >
        </Fader.Mark>
      </div>
      <Fader.Thumb
        :aria-describedby="$attrs['aria-describedby']"
        :aria-label="$attrs['aria-label']"
        :aria-labelledby="$attrs['aria-labelledby']"
        :class="look('fader-thumb')"
        :get-aria-value-text="ariaValueText"
      >
        <div
          data-slot="fader-thumb-inner"
          :class="look('fader-thumb-inner')"
          :data-orientation="orientation"
        >
          <div
            data-slot="fader-thumb-mark"
            v-for="grip in grips"
            :key="grip"
            :class="look('fader-thumb-mark')"
            :data-orientation="orientation"
          />
        </div>
        <Fader.Value
          v-if="valueLabel !== 'hidden'"
          :class="look('fader-value')"
        >
          <template #default="{ state }">{{
            formatValue ? formatValue(state.value) : state.formatted
          }}</template>
        </Fader.Value>
      </Fader.Thumb>
    </Fader.Control>
  </Fader.Root>
</template>
