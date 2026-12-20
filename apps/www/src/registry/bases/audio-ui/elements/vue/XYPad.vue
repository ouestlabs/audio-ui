<script lang="ts" setup>
import {
  xypadParts,
  xypadSizes,
} from "@/registry/bases/audio-ui/elements/xypad-parts";
import { cn } from "@/registry/lib/utils";
import { XYPad } from "@/registry/primitives/xypad/vue";

const props = withDefaults(
  defineProps<{
    /** Takes the height left in a column in place of its size's, down to a strip: in a short panel it gives way to the controls under it. */
    fill?: boolean;
    /** Prints the value in the display, e.g. as `"440 Hz · 70 %"`. */
    formatValue?: (value: { x: number; y: number }) => string;
    size?: "sm" | "default" | "lg" | "xl";
    valueDisplay?: "visible" | "hidden";
  }>(),
  { fill: false, size: "default", valueDisplay: "visible" }
);

defineOptions({ inheritAttrs: false });

// The pad's options go to its root, its name to the thumb's inputs, its classes to the pad itself, as in React.
const forRoot = ({
  "aria-describedby": _describedBy,
  "aria-label": _label,
  "aria-labelledby": _labelledBy,
  class: _class,
  ...rest
}: Record<string, unknown>) => rest;

const LINES = [20, 40, 60, 80];

/** The pad's classes: its size's, unless it fills its column, then those it was given. */
const controlClass = (given: unknown) =>
  cn(
    xypadParts["xypad-control"],
    props.fill ? undefined : xypadSizes["xypad-control"][props.size],
    given as string
  );
</script>

<template>
  <XYPad.Root
    v-bind="forRoot($attrs)"
    :class="xypadParts.xypad"
    :data-fill="fill ? '' : undefined"
    :data-size="size"
  >
    <XYPad.Control :class="controlClass($attrs.class)">
      <div
        aria-hidden="true"
        data-slot="xypad-grid"
        :class="xypadParts['xypad-grid']"
      >
        <div
          data-orientation="vertical"
          data-slot="xypad-grid-line"
          v-for="position in LINES"
          :key="`vertical-${position}`"
          :class="xypadParts['xypad-grid-line']"
          :style="{ left: `${position}%` }"
        />
        <div
          data-orientation="horizontal"
          data-slot="xypad-grid-line"
          v-for="position in LINES"
          :key="`horizontal-${position}`"
          :class="xypadParts['xypad-grid-line']"
          :style="{ top: `${position}%` }"
        />
      </div>
      <div
        aria-hidden="true"
        data-orientation="vertical"
        data-slot="xypad-crosshair"
        :class="xypadParts['xypad-crosshair']"
      />
      <div
        aria-hidden="true"
        data-orientation="horizontal"
        data-slot="xypad-crosshair"
        :class="xypadParts['xypad-crosshair']"
      />
      <XYPad.Thumb
        :aria-describedby="$attrs['aria-describedby']"
        :aria-label="$attrs['aria-label']"
        :aria-labelledby="$attrs['aria-labelledby']"
        :class="xypadParts['xypad-thumb']"
      >
        <div
          data-slot="xypad-cursor-glow"
          :class="xypadParts['xypad-cursor-glow']"
        />
        <div
          data-slot="xypad-cursor-dot"
          :class="xypadParts['xypad-cursor-dot']"
        />
        <div
          data-slot="xypad-cursor-highlight"
          :class="xypadParts['xypad-cursor-highlight']"
        />
      </XYPad.Thumb>
      <XYPad.Value
        v-if="valueDisplay === 'visible'"
        :class="xypadParts['xypad-value']"
      >
        <template v-if="formatValue" #default="{ state }">{{
          formatValue(state.value)
        }}</template>
      </XYPad.Value>
    </XYPad.Control>
  </XYPad.Root>
</template>
