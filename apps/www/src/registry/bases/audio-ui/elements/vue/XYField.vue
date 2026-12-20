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
import { XYPad } from "@/registry/primitives/xypad/vue";

withDefaults(
  defineProps<{
    /** Writes the point at the field's end, `x, y` in the pad's format without it. */
    formatValue?: (value: { x: number; y: number }) => string;
    /** A short note on what the setting does, shown by an info button after its name. */
    hint?: string;
    /** A glyph before its name, from `@audio-ui/icons`. */
    icon?: Glyph;
    /** Names the field, shown at its start: the pad's accessible name too. */
    label: string;
    /** "sm" for a dense panel. */
    size?: "default" | "sm";
  }>(),
  { size: "default" }
);

// The pad's own options (`value`, `minX`, `maxX`, `stepX`…) and its events go to its root.
defineOptions({ inheritAttrs: false });

/** A glyph, drawn at its slot's size. */
const GlyphOf = (attrs: { glyph: Glyph }) =>
  iconVNode(attrs.glyph, { size: "100%" });
</script>

<template>
  <div data-slot="xy-field" :data-size="size">
    <XYPad.Root v-bind="$attrs">
      <div data-slot="xy-field-header">
        <span aria-hidden="true" data-slot="xy-field-label"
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
