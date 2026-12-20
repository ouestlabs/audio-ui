<script lang="ts" setup>
import { XYPad } from "@/registry/primitives/xypad/vue";

withDefaults(
  defineProps<{
    /** Writes the point at the field's end, `x, y` in the pad's format without it. */
    formatValue?: (value: { x: number; y: number }) => string;
    /** Names the field, shown at its start: the pad's accessible name too. */
    label: string;
    /** "sm" for a dense panel. */
    size?: "default" | "sm";
  }>(),
  { size: "default" }
);

// The pad's own options (`value`, `minX`, `maxX`, `stepX`…) and its events go to its root.
defineOptions({ inheritAttrs: false });
</script>

<template>
  <div data-slot="xy-field" :data-size="size">
    <XYPad.Root v-bind="$attrs">
      <div data-slot="xy-field-header">
        <span aria-hidden="true" data-slot="xy-field-label">{{ label }}</span>
        <XYPad.Value aria-hidden="true">
          <template v-if="formatValue" #default="{ state }">{{
            formatValue(state.value)
          }}</template>
        </XYPad.Value>
      </div>
      <XYPad.Control>
        <span
          aria-hidden="true"
          data-orientation="vertical"
          data-slot="xy-field-line"
        />
        <span
          aria-hidden="true"
          data-orientation="horizontal"
          data-slot="xy-field-line"
        />
        <XYPad.Thumb :aria-label="label" />
      </XYPad.Control>
    </XYPad.Root>
  </div>
</template>
