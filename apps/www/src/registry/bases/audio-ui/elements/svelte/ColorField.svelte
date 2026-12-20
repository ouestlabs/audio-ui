<script lang="ts">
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
} from "@ui-sdk/svelte/color-picker";
import { Field, FieldLabel } from "@ui-sdk/svelte/field";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@ui-sdk/svelte/popover";
import { tick, untrack } from "svelte";
import ChoiceField from "@/registry/bases/audio-ui/elements/svelte/ChoiceField.svelte";

/** The formats the color's text is written in, which the picker's Format row switches. */
type ColorFieldFormat = "hex" | "oklch" | "display-p3";

const FORMATS = [
  { label: "Hex", value: "hex" },
  { label: "OKLCH", value: "oklch" },
  { label: "P3", value: "display-p3" },
] as const;

let {
  alpha = false,
  defaultValue,
  disabled = false,
  format: initialFormat = "hex",
  label,
  onValueChange,
  onValueCommit,
  size = "default",
  space,
  swatches,
  value,
}: {
  /** A slider of the color's opacity in the picker, under its hue. */
  alpha?: boolean;
  /** The color at first, when it keeps its own. */
  defaultValue?: string;
  disabled?: boolean;
  /** The format the color's text starts in, in the field and to `onValueChange`: the picker's Format row switches it. */
  format?: ColorFieldFormat;
  /** Names the field, shown at its start: the color's text and its picker are named after it. */
  label: string;
  /** Every change of a drag, a key or a typed color. */
  onValueChange?: (value: string, details: ChangeDetails) => void;
  /** A gesture that changed the color ended: a drag let go, a key, a swatch picked. */
  onValueCommit?: (value: string) => void;
  /** "sm" for a dense panel. */
  size?: "default" | "sm";
  /** What the picker's channels edit. */
  space?: ColorPickerSpace;
  /** Colors to pick in one press, under the picker's sliders. */
  swatches?: readonly string[];
  /** The color, as a CSS color, when it is held outside. */
  value?: string;
} = $props();

// The format is the field's own from here: the Format row switches it.
const controller = createColorPickerController();
let format = $state<ColorFieldFormat>(untrack(() => initialFormat));
// Once the picker has the format chosen, its color is written again in it, as a user's would be.
const chooseFormat = async (next: string) => {
  format = next as ColorFieldFormat;
  await tick();
  controller.setValue(controller.getValue());
};
</script>

<div data-size={size} data-slot="color-field">
  <Field {disabled}>
    <FieldLabel>{label}</FieldLabel>
    <!-- The picker is the field's control, which the field names. -->
    <ColorPicker
      {controller}
      {defaultValue}
      {disabled}
      {format}
      {onValueChange}
      onValueCommit={(next: string) => onValueCommit?.(next)}
      {space}
      {value}
    >
      <ColorPickerInput aria-label={label} />
      <Popover>
        <PopoverTrigger aria-label="{label}, picker" {disabled}>
          <ColorPickerSwatch />
        </PopoverTrigger>
        <PopoverContent align="end" data-part="color-field" sideOffset={4}>
          <!-- One stack of rows, as a panel: the surface, then a row a channel, each its name and its track. -->
          <ColorPickerArea>
            <!-- Lightness by chroma has a curved edge no gradient draws: the canvas paints it. -->
            {#if space === "oklch"}
              <ColorPickerAreaCanvas />
            {/if}
            <ColorPickerAreaThumb />
          </ColorPickerArea>
          <ChoiceField
            label="Format"
            onValueChange={chooseFormat}
            options={FORMATS}
            value={format}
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
          {#if alpha}
            <div data-slot="color-field-row">
              <span aria-hidden="true" data-slot="color-field-row-label"
                >Opacity</span
              >
              <ColorPickerSlider channel="alpha">
                <ColorPickerSliderThumb>
                  <ColorPickerSwatch aria-hidden="true" />
                </ColorPickerSliderThumb>
              </ColorPickerSlider>
            </div>
          {/if}
          {#if swatches?.length}
            <ColorPickerSwatches>
              {#each swatches as swatch (swatch)}
                <ColorPickerSwatchItem value={swatch} />
              {/each}
            </ColorPickerSwatches>
          {/if}
        </PopoverContent>
      </Popover>
    </ColorPicker>
  </Field>
</div>
