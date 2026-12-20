<script lang="ts">
import type { Glyph } from "@audio-ui/icons";
import { iconElement } from "@audio-ui/icons/dom";
import { info } from "@audio-ui/icons/glyphs";
import type { ChangeDetails } from "@ui-sdk/core";
import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
  SliderValue,
} from "@ui-sdk/svelte/slider";
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipTrigger,
} from "@ui-sdk/svelte/tooltip";

let {
  defaultValue,
  disabled = false,
  format,
  hint,
  icon,
  label,
  largeStep,
  max = 100,
  min = 0,
  minStepsBetweenThumbs,
  onValueChange,
  onValueCommit,
  size = "default",
  step = 1,
  value,
}: {
  /** Both ends at first, low first, when it keeps its own value. */
  defaultValue?: number[];
  disabled?: boolean;
  /** Writes each end, at the end of the field and as its value text: a unit, a note, a bar. */
  format?: (value: number) => string;
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** Names the field, shown at its start: each end's accessible name begins with it. */
  label: string;
  /** What Shift and the Page keys step by. */
  largeStep?: number;
  max?: number;
  min?: number;
  /** How many steps the ends stay apart. */
  minStepsBetweenThumbs?: number;
  /** Every change, as a press, a drag or a key goes. */
  onValueChange?: (value: number[], details: ChangeDetails) => void;
  /** A gesture that changed the value ended: a drag let go, a key. */
  onValueCommit?: (value: number[]) => void;
  /** "sm" for a dense panel. */
  size?: "default" | "sm";
  step?: number;
  /** Both ends, low first, when they are held outside. */
  value?: number[];
} = $props();

const toEnds = (next: number | number[]) =>
  Array.isArray(next) ? next : [next];
const handleValueChange = (next: number | number[], details: ChangeDetails) =>
  onValueChange?.(toEnds(next), details);
const handleValueCommit = (next: number | number[]) =>
  onValueCommit?.(toEnds(next));

/** Draws a glyph in its slot, at the slot's size. */
const drawIcon = (shape: Glyph) => (slot: HTMLElement) => {
  slot.replaceChildren(iconElement(shape, { size: "100%" }));
};
</script>

<div data-size={size} data-slot="range-field">
  <Slider
    {defaultValue}
    {disabled}
    {format}
    {largeStep}
    {max}
    {min}
    {minStepsBetweenThumbs}
    onValueChange={handleValueChange}
    onValueCommit={handleValueCommit}
    {step}
    {value}
  >
    <span aria-hidden="true" data-slot="range-field-label"
      >{#if icon}
        <span
          aria-hidden="true"
          data-slot="setting-field-icon"
          {@attach drawIcon(icon)}
        ></span>
      {/if}
      {label}</span
    >
    {#if hint}
      <Tooltip toggleable>
        <TooltipTrigger
          aria-label={`About ${label}`}
          data-part="setting-field-hint"
          ><span
            aria-hidden="true"
            data-slot="setting-field-hint-icon"
            {@attach drawIcon(info)}
          ></span></TooltipTrigger
        >
        <TooltipContent data-part="setting-field-hint"
          >{hint}<TooltipArrow /></TooltipContent
        >
      </Tooltip>
    {/if}
    <SliderControl>
      <SliderTrack>
        <SliderIndicator />
        <!-- Each end's own input, which takes the keys: the fill's ends show where they are, and the one the keys move draws itself. -->
        <SliderThumb aria-label="{label} start" index={0} />
        <SliderThumb aria-label="{label} end" index={1} />
      </SliderTrack>
    </SliderControl>
    <SliderValue aria-hidden="true" />
  </Slider>
</div>
