<script lang="ts">
import type { ChangeDetails } from "@ui-sdk/core";
import {
  NumberInput,
  NumberInputControl,
  NumberInputGroup,
  NumberInputScrubArea,
} from "@ui-sdk/svelte/number-input";
import {
  bindReset,
  bindTypedValue,
  typedValueOf,
} from "@/registry/primitives/typed-value";

let {
  defaultValue,
  disabled = false,
  hideLabel = false,
  label,
  locale,
  max,
  min,
  onValueChange,
  onValueCommit,
  parse,
  scrubSensitivity = 4,
  size = "default",
  step = 1,
  unit,
  value,
}: {
  /** The value it starts at, when it keeps its own value, and what a double click on its label or its unit returns it to. With none, it starts at `min`, or 0, and has no reset. */
  defaultValue?: number;
  disabled?: boolean;
  /** Keeps the label out of sight: it still names the field. */
  hideLabel?: boolean;
  /** Names the field, shown at its start unless `hideLabel`: drag it to scrub. */
  label: string;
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
  /** Pixels of drag per step when scrubbing. */
  scrubSensitivity?: number;
  /** "sm" for a dense panel. */
  size?: "default" | "sm";
  step?: number;
  /** The unit after the value, such as "dB", "Hz" or "BPM": drag it to scrub. */
  unit?: string;
  /** The value, when it is held outside. */
  value?: number;
} = $props();

let own = $state(value ?? defaultValue ?? min ?? 0);
const current = $derived(value ?? own);

/** How many digits after the point the step needs: 0.01 needs two. */
const format = $derived.by(() => {
  const text = String(step);
  const point = text.indexOf(".");
  const digits = point < 0 ? 0 : text.length - point - 1;
  // 1200 Hz, not 1,200.
  return {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
    useGrouping: false,
  };
});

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
    bindTypedValue(el, () =>
      parse
        ? typedValueOf({
            format,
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
</script>

<div data-size={size} data-slot="parameter-field" {@attach bind}>
  <NumberInput
    {disabled}
    {format}
    largeStep={step * 10}
    {locale}
    {max}
    {min}
    onValueChange={handleValueChange}
    onValueCommit={handleValueCommit}
    smallStep={step / 10}
    {step}
    value={current}
    wheel={false}
  >
    <NumberInputGroup>
      {#if !hideLabel}
        <NumberInputScrubArea pixelsPerStep={scrubSensitivity}>
          <span data-slot="parameter-field-label">{label}</span>
        </NumberInputScrubArea>
      {/if}
      <NumberInputControl aria-label={label} />
      {#if unit !== undefined}
        <NumberInputScrubArea pixelsPerStep={scrubSensitivity}>
          <span data-slot="parameter-field-unit">{unit}</span>
        </NumberInputScrubArea>
      {/if}
    </NumberInputGroup>
  </NumberInput>
</div>
