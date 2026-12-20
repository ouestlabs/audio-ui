<script lang="ts" setup>
import type { Glyph } from "@audio-ui/icons";
import { info } from "@audio-ui/icons/glyphs";
import { iconVNode } from "@audio-ui/icons/vue";
import type { ChangeDetails } from "@ui-sdk/core";
import { Switch, SwitchThumb } from "@ui-sdk/vue/switch";
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipTrigger,
} from "@ui-sdk/vue/tooltip";

withDefaults(
  defineProps<{
    /** Whether it is on, when it is held outside. */
    checked?: boolean;
    /** Whether it starts on, when it keeps its own state. */
    defaultChecked?: boolean;
    disabled?: boolean;
    /** A short note on what the setting does, shown by an info button after its name. */
    hint?: string;
    /** A glyph before its name, from `@audio-ui/icons`. */
    icon?: Glyph;
    /** Names the field, shown at its start: the switch's accessible name too. */
    label: string;
    /** "sm" for a dense panel, with the style's small switch. */
    size?: "default" | "sm";
  }>(),
  // Absent, a boolean stays absent: the switch keeps its own state.
  {
    checked: undefined,
    defaultChecked: undefined,
    disabled: false,
    size: "default",
  }
);

const emit = defineEmits<{
  /** Each toggle, by a press anywhere in the field or Space. */
  checkedChange: [checked: boolean, details: ChangeDetails];
}>();

const toggle = (next: boolean, details: ChangeDetails) => {
  emit("checkedChange", next, details);
};

/** A glyph, drawn at its slot's size. */
const GlyphOf = (attrs: { glyph: Glyph }) =>
  iconVNode(attrs.glyph, { size: "100%" });
</script>

<template>
  <!-- The field is the switch's label: it names the switch, and a press anywhere in it toggles it. -->
  <label
    data-slot="switch-field"
    :data-disabled="disabled ? '' : undefined"
    :data-size="size"
  >
    <span data-slot="switch-field-label"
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
    <Switch
      :checked="checked"
      :data-size="size"
      :default-checked="defaultChecked"
      :disabled="disabled"
      @checked-change="toggle"
    >
      <SwitchThumb />
    </Switch>
  </label>
</template>
