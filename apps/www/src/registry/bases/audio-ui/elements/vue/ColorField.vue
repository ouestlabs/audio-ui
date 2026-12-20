<script lang="ts" setup>
import type { Glyph } from "@audio-ui/icons";
import { info } from "@audio-ui/icons/glyphs";
import { iconVNode } from "@audio-ui/icons/vue";
import type { ChangeDetails } from "@ui-sdk/core";
import {
  ColorPicker,
  ColorPickerArea,
  ColorPickerAreaCanvas,
  ColorPickerAreaThumb,
  ColorPickerInput,
  ColorPickerSlider,
  ColorPickerSliderThumb,
  type ColorPickerSpace,
  ColorPickerSwatch,
  ColorPickerSwatches,
  ColorPickerSwatchItem,
  createColorPickerController,
} from "@ui-sdk/vue/color-picker";
import { Field, FieldLabel } from "@ui-sdk/vue/field";
import { Popover, PopoverContent, PopoverTrigger } from "@ui-sdk/vue/popover";
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipTrigger,
} from "@ui-sdk/vue/tooltip";
import { nextTick, ref } from "vue";
import ChoiceField from "@/registry/bases/audio-ui/elements/vue/ChoiceField.vue";

/** The formats the color's text is written in, which the picker's Format row switches. */
type ColorFieldFormat = "hex" | "oklch" | "display-p3";

const FORMATS = [
  { label: "Hex", value: "hex" },
  { label: "OKLCH", value: "oklch" },
  { label: "P3", value: "display-p3" },
] as const;

const props = withDefaults(
  defineProps<{
    /** A slider of the color's opacity in the picker, under its hue. */
    alpha?: boolean;
    /** The color at first, when it keeps its own. */
    defaultValue?: string;
    disabled?: boolean;
    /** The format the color's text starts in, in the field and to `valueChange`: the picker's Format row switches it. */
    format?: ColorFieldFormat;
    /** A short note on what the setting does, shown by an info button after its name. */
    hint?: string;
    /** A glyph before its name, from `@audio-ui/icons`. */
    icon?: Glyph;
    /** Names the field, shown at its start: the color's text and its picker are named after it. */
    label: string;
    /** "sm" for a dense panel. */
    size?: "default" | "sm";
    /** What the picker's channels edit. */
    space?: ColorPickerSpace;
    /** Colors to pick in one press, under the picker's sliders. */
    swatches?: readonly string[];
    /** The color, as a CSS color, when it is held outside. */
    value?: string;
  }>(),
  { alpha: false, disabled: false, format: "hex", size: "default" }
);

const controller = createColorPickerController();
const shown = ref<ColorFieldFormat>(props.format);
// Once the picker has the format chosen, its color is written again in it, as a user's would be.
const chooseFormat = async (next: string) => {
  shown.value = next as ColorFieldFormat;
  await nextTick();
  controller.setValue(controller.getValue());
};

const emit = defineEmits<{
  /** Every change of a drag, a key or a typed color. */
  valueChange: [value: string, details: ChangeDetails];
  /** A gesture that changed the color ended: a drag let go, a key, a swatch picked. */
  valueCommit: [value: string];
}>();

const onValueChange = (next: string, details: ChangeDetails) => {
  emit("valueChange", next, details);
};
const onValueCommit = (next: string) => {
  emit("valueCommit", next);
};

/** A glyph, drawn at its slot's size. */
const GlyphOf = (attrs: { glyph: Glyph }) =>
  iconVNode(attrs.glyph, { size: "100%" });
</script>

<template>
  <div data-slot="color-field" :data-size="size">
    <Field :disabled="disabled">
      <FieldLabel
        ><span aria-hidden="true" data-slot="setting-field-icon" v-if="icon"
          ><GlyphOf :glyph="icon" /></span
        >{{ label }}</FieldLabel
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
      <!-- The picker is the field's control, which the field names. -->
      <ColorPicker
        :controller="controller"
        :default-value="defaultValue"
        :disabled="disabled"
        :format="shown"
        :space="space"
        :value="value"
        @value-change="onValueChange"
        @value-commit="onValueCommit"
      >
        <ColorPickerInput :aria-label="label" />
        <Popover>
          <PopoverTrigger :aria-label="`${label}, picker`" :disabled="disabled">
            <ColorPickerSwatch />
          </PopoverTrigger>
          <PopoverContent align="end" data-part="color-field" :side-offset="4">
            <!-- One stack of rows, as a panel: the surface, then a row a channel, each its name and its track. -->
            <ColorPickerArea>
              <!-- Lightness by chroma has a curved edge no gradient draws: the canvas paints it. -->
              <ColorPickerAreaCanvas v-if="space === 'oklch'" />
              <ColorPickerAreaThumb />
            </ColorPickerArea>
            <ChoiceField
              label="Format"
              :options="FORMATS"
              :value="shown"
              @value-change="chooseFormat"
            />
            <div data-slot="color-field-row">
              <span aria-hidden="true" data-slot="color-field-row-label"
                >Hue</span
              >
              <ColorPickerSlider channel="hue">
                <ColorPickerSliderThumb>
                  <ColorPickerSwatch aria-hidden="true" />
                </ColorPickerSliderThumb>
              </ColorPickerSlider>
            </div>
            <div data-slot="color-field-row" v-if="alpha">
              <span aria-hidden="true" data-slot="color-field-row-label"
                >Opacity</span
              >
              <ColorPickerSlider channel="alpha">
                <ColorPickerSliderThumb>
                  <ColorPickerSwatch aria-hidden="true" />
                </ColorPickerSliderThumb>
              </ColorPickerSlider>
            </div>
            <ColorPickerSwatches v-if="swatches?.length">
              <ColorPickerSwatchItem
                v-for="swatch in swatches"
                :key="swatch"
                :value="swatch"
              />
            </ColorPickerSwatches>
          </PopoverContent>
        </Popover>
      </ColorPicker>
    </Field>
  </div>
</template>
