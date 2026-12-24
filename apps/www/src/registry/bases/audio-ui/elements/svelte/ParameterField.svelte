<script lang="ts">
import type { Glyph } from "@audio-ui/icons";
import { iconElement } from "@audio-ui/icons/dom";
import { minus, plus, width } from "@audio-ui/icons/glyphs";
import type { ChangeDetails } from "@ui-sdk/core";
import {
  NumberInput,
  NumberInputControl,
  NumberInputDecrement,
  NumberInputIncrement,
  NumberInputScrubArea,
  NumberInputScrubAreaCursor,
} from "@ui-sdk/svelte/number-input";
import type { Snippet } from "svelte";
import {
  bindAddons,
  parameterFieldFormat,
  parameterFieldSteppers,
  parameterFieldParts as parts,
  parameterFieldSizes as sizes,
} from "@/registry/bases/audio-ui/elements/parameter-field-parts";
import { cn } from "@/registry/lib/utils";
import {
  bindReset,
  bindTypedValue,
  typedValueOf,
} from "@/registry/primitives/typed-value";

let {
  defaultValue,
  disabled = false,
  format,
  hideLabel = false,
  label,
  largeStep,
  locale,
  max,
  min,
  onValueChange,
  onValueCommit,
  parse,
  precision,
  scrub = "horizontal",
  scrubSensitivity = 4,
  shortLabel,
  size = "default",
  smallStep,
  step = 1,
  steppers = false,
  unit,
  value,
}: {
  /** The value it starts at, when it keeps its own value, and what a double click on its label or its unit returns it to. With none, it starts at `min`, or 0, and has no reset. */
  defaultValue?: number;
  disabled?: boolean;
  /** How the value is shown and read back, past `precision`: a sign, a percent, grouping (off by default). */
  format?: Intl.NumberFormatOptions;
  /** Keeps the label out of sight: it still names the field. */
  hideLabel?: boolean;
  /** Names the field, shown at its start unless `hideLabel`: drag it to scrub. */
  label: string;
  /** The step of Shift, the Page keys, and a scrub with Shift held. @default step × 10 */
  largeStep?: number;
  /** The language numbers are written and read in, `"fr"` for `1,5`. @default the page's */
  locale?: string;
  max?: number;
  min?: number;
  /** Every change, as a scrub or a step goes; a typed value once it is committed. `details.cancel()` refuses it. */
  onValueChange?: (value: number, details: ChangeDetails) => void;
  /** A gesture that changed the value ended: a scrub let go, a step, a typed value committed, a reset. */
  onValueCommit?: (value: number) => void;
  /** Reads a value typed in its unit, as the parameter does (`2k`, `2 kHz`), or returns `undefined` for text that is no value, refused on Enter with the range it takes. */
  parse?: (text: string) => number | undefined;
  /** Digits after the point. @default as many as `step` has, or as `format` says when it is given */
  precision?: number;
  /** Which way a drag on the label or the unit moves the value: sideways or up and down. `false` for no scrubbing. */
  scrub?: "horizontal" | "vertical" | false;
  /** Pixels of drag per step when scrubbing. */
  scrubSensitivity?: number;
  /** What the field shows at its start, when the label is longer than the room. @default label */
  shortLabel?: string;
  /** "sm" for a dense panel. */
  size?: "default" | "sm";
  /** The step of Alt, and of a scrub with Alt held. @default step ÷ 10 */
  smallStep?: number;
  step?: number;
  /** Adds a decrement and an increment button either side, named "Decrease" and "Increase" and the label, or as given. */
  steppers?: boolean | { decrement: string; increment: string };
  /** The unit after the value, such as "dB", "Hz" or "BPM": drag it to scrub. */
  unit?: string;
  /** The value, when it is held outside. */
  value?: number;
} = $props();

let own = $state(value ?? defaultValue ?? min ?? 0);
const current = $derived(value ?? own);

const shown = $derived(parameterFieldFormat(step, precision, format));
const names = $derived(parameterFieldSteppers(label, steppers));
const orientation = $derived(scrub || "horizontal");
const start = cn(
  parts["input-group-addon"],
  parts["input-group-addon[data-align=inline-start]"]
);
const end = cn(
  parts["input-group-addon"],
  parts["input-group-addon[data-align=inline-end]"]
);

/** A change of the steps, a scrub or a reset, told as it comes: the field's own value follows unless it was refused. */
const changed = (next: number, details: ChangeDetails) => {
  onValueChange?.(next, details);
  if (!details.canceled) {
    own = next;
  }
};
const handleValueChange = (next: number | null, details: ChangeDetails) => {
  // While it is being typed the field keeps its own text.
  if (next !== null && details.reason !== "input-change") {
    changed(next, details);
  }
};
const handleValueCommit = (next: number | null) => {
  if (next !== null) {
    onValueCommit?.(next);
  }
};

// A value typed in its unit, and a reset on a double click, read as the props are at each key.
const bind = (el: HTMLElement) => {
  const stops = [
    bindAddons(el),
    bindTypedValue(el, () =>
      parse
        ? typedValueOf({
            format: shown,
            host: el,
            locale,
            max,
            min,
            parse,
            unit,
            value: current,
          })
        : undefined
    ),
    bindReset(el, () => ({
      defaultValue,
      disabled,
      onValueChange: changed,
      onValueCommit: (next) => onValueCommit?.(next),
      value: current,
    })),
  ];
  return () => {
    for (const stop of stops) {
      stop();
    }
  };
};

/** Draws a glyph in what holds it. */
const icon = (glyph: Glyph, className?: string) => (slot: HTMLElement) => {
  slot.replaceChildren(iconElement(glyph, { className }));
};
</script>

{#snippet scrubbed(
  content: Snippet
)}
  {#if scrub && !disabled}
    <NumberInputScrubArea
      class={cn(
        parts["number-input-scrub-area"],
        parts[`number-input-scrub-area[data-orientation=${orientation}]`]
      )}
      {orientation}
      pixelsPerStep={scrubSensitivity}
    >
      {@render content()}
      <NumberInputScrubAreaCursor
        class="drop-shadow-sm"
        {@attach icon(width, "size-5")}
      />
    </NumberInputScrubArea>
  {:else}
    {@render content()}
  {/if}
{/snippet}

{#snippet name()}
  <span
    class={cn(
      parts["parameter-field-label"],
      size === "sm" && sizes["parameter-field-label"].sm
    )}
    data-part="parameter-field-label"
    >{shortLabel ?? label}</span
  >
{/snippet}

{#snippet unitName()}
  <span class={parts["parameter-field-unit"]} data-part="parameter-field-unit"
    >{unit}</span
  >
{/snippet}

<NumberInput
  class={cn(parts["number-input"], size === "sm" && sizes["number-input"].sm)}
  data-part="parameter-field"
  data-size={size}
  {disabled}
  format={shown}
  largeStep={largeStep ?? step * 10}
  {locale}
  {max}
  {min}
  onValueChange={handleValueChange}
  onValueCommit={handleValueCommit}
  role="group"
  smallStep={smallStep ?? step / 10}
  {step}
  value={current}
  wheel={false}
  {@attach bind}
>
  {#if !hideLabel}
    <div
      class={start}
      data-align="inline-start"
      data-slot="input-group-addon"
      role="group"
    >
      {@render scrubbed(name)}
    </div>
  {/if}
  {#if steppers}
    <div
      class={start}
      data-align="inline-start"
      data-slot="input-group-addon"
      role="group"
    >
      <NumberInputDecrement aria-label={names.decrement} class={parts.button}>
        {#snippet render({
          props,
        })}
          <button
            {...props}
            data-size="icon-xs"
            data-slot="button"
            type="button"
            {@attach icon(minus)}
          ></button>
        {/snippet}
      </NumberInputDecrement>
    </div>
  {/if}
  <NumberInputControl aria-label={label} class={parts["input-group-control"]}>
    {#snippet render({
      props,
    })}
      <!-- The group's focus and invalid styles find its control by this slot. -->
      <input {...props} data-slot="input-group-control">
    {/snippet}
  </NumberInputControl>
  {#if unit !== undefined || steppers}
    <div
      class={end}
      data-align="inline-end"
      data-slot="input-group-addon"
      role="group"
    >
      {#if unit !== undefined}
        {@render scrubbed(unitName)}
      {/if}
      {#if steppers}
        <NumberInputIncrement aria-label={names.increment} class={parts.button}>
          {#snippet render({
            props,
          })}
            <button
              {...props}
              data-size="icon-xs"
              data-slot="button"
              type="button"
              {@attach icon(plus)}
            ></button>
          {/snippet}
        </NumberInputIncrement>
      {/if}
    </div>
  {/if}
</NumberInput>
