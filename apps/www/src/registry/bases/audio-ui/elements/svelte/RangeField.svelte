<script lang="ts">
import type { ChangeDetails } from "@ui-sdk/core";
import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
  SliderValue,
} from "@ui-sdk/svelte/slider";

let {
  defaultValue,
  disabled = false,
  format,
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
    <span aria-hidden="true" data-slot="range-field-label">{label}</span>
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
