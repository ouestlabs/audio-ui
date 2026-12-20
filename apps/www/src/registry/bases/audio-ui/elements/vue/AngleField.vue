<script lang="ts" setup>
import { Knob } from "@/registry/primitives/knob/vue";

withDefaults(
  defineProps<{
    /** Names the field, shown at its start: the dial's accessible name too. */
    label: string;
    /** "sm" for a dense panel. */
    size?: "default" | "sm";
  }>(),
  { size: "default" }
);

// The knob's own options (`value`, `step`, `format`…) and its events go to its root, over the angle's.
defineOptions({ inheritAttrs: false });

/** Reads a typed angle, with its unit or without: `90`, `90°`, `-45`. */
const readAngle = (text: string) => Number.parseFloat(text.replace(",", "."));
</script>

<template>
  <div data-slot="angle-field" :data-size="size">
    <Knob.Root
      editable
      wrap
      :default-value="0"
      :format="{ maximumFractionDigits: 0, style: 'unit', unit: 'degree', unitDisplay: 'narrow' }"
      :max="360"
      :min="0"
      :parse="readAngle"
      v-bind="$attrs"
    >
      <span aria-hidden="true" data-slot="angle-field-label">{{ label }}</span>
      <div data-slot="angle-field-control">
        <Knob.Control>
          <Knob.Indicator :stroke-width="5" />
          <Knob.Thumb :aria-label="label" />
        </Knob.Control>
        <Knob.Value :aria-label="label" />
      </div>
    </Knob.Root>
  </div>
</template>
