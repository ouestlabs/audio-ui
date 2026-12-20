<script lang="ts" setup>
import type { Glyph } from "@audio-ui/icons";
import { info } from "@audio-ui/icons/glyphs";
import { iconVNode } from "@audio-ui/icons/vue";
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipTrigger,
} from "@ui-sdk/vue/tooltip";
import { Knob } from "@/registry/primitives/knob/vue";

withDefaults(
  defineProps<{
    /** A short note on what the setting does, shown by an info button after its name. */
    hint?: string;
    /** A glyph before its name, from `@audio-ui/icons`. */
    icon?: Glyph;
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

/** Ten steps, which Shift and Page take, whatever the step: a `largeStep` given wins. */
const largeStepOf = (attrs: Record<string, unknown>) =>
  (Number(attrs.step) || 1) * 10;

/** A glyph, drawn at its slot's size. */
const GlyphOf = (attrs: { glyph: Glyph }) =>
  iconVNode(attrs.glyph, { size: "100%" });
</script>

<template>
  <div data-slot="angle-field" :data-size="size">
    <Knob.Root
      editable
      wrap
      :default-value="0"
      :format="{ maximumFractionDigits: 0, style: 'unit', unit: 'degree', unitDisplay: 'narrow' }"
      :large-step="largeStepOf($attrs)"
      :max="360"
      :min="0"
      :parse="readAngle"
      v-bind="$attrs"
    >
      <span aria-hidden="true" data-slot="angle-field-label"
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
