<script lang="ts" setup>
import type { Glyph } from "@audio-ui/icons";
import { info } from "@audio-ui/icons/glyphs";
import { iconVNode } from "@audio-ui/icons/vue";
import { Button } from "@ui-sdk/vue/button";
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipTrigger,
} from "@ui-sdk/vue/tooltip";

withDefaults(
  defineProps<{
    /** Its buttons, at the end of the field, in this order: left out, the field is one button. */
    actions?: readonly { disabled?: boolean; label: string; value: string }[];
    disabled?: boolean;
    /** A short note on what the setting does, shown by an info button after its name. */
    hint?: string;
    /** A glyph before its name, from `@audio-ui/icons`. */
    icon?: Glyph;
    /** Names the field, shown at its start: alone, what its one button says; with actions, the group's name. */
    label: string;
    /** "sm" for a dense panel. */
    size?: "default" | "sm";
  }>(),
  { actions: undefined, disabled: false, size: "default" }
);

const emit = defineEmits<{
  /** A press, by the pointer, Enter or Space: with actions, the value of the button pressed. */
  action: [value?: string];
}>();

/** A glyph, drawn at its slot's size. */
const GlyphOf = (attrs: { glyph: Glyph }) =>
  iconVNode(attrs.glyph, { size: "100%" });
</script>

<template>
  <div data-slot="action-field" :data-size="size">
    <div
      data-slot="action-field-row"
      v-if="actions"
      :data-disabled="disabled ? '' : undefined"
    >
      <span aria-hidden="true" data-slot="action-field-label"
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
      <div data-slot="action-field-actions" role="group" :aria-label="label">
        <Button
          v-for="action in actions"
          :key="action.value"
          :disabled="disabled || action.disabled"
          @click="emit('action', action.value)"
        >
          {{ action.label }}
        </Button>
      </div>
    </div>
    <!-- Alone, the field is the button: a press anywhere runs it. -->
    <Button
      data-part="action-field-whole"
      v-else
      :disabled="disabled"
      @click="emit('action')"
    >
      <span data-slot="action-field-label"
        ><span aria-hidden="true" data-slot="setting-field-icon" v-if="icon"
          ><GlyphOf :glyph="icon" /></span
        >{{ label }}</span
      >
    </Button>
    <!-- With a hint, its info button sits at the end of the button. -->
    <Tooltip toggleable v-if="!actions && hint">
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
  </div>
</template>
