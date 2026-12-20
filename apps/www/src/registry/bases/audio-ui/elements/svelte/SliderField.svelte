<script lang="ts">
import type { Glyph } from "@audio-ui/icons";
import { iconElement } from "@audio-ui/icons/dom";
import { info } from "@audio-ui/icons/glyphs";
import type { ChangeDetails } from "@ui-sdk/core";
import { parseNumber } from "@ui-sdk/core/number";
import {
  createSliderController,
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
  onValueChange,
  onValueCommit,
  origin,
  parse,
  size = "default",
  step = 1,
  value,
}: {
  /** The value it starts at, when it keeps its own value. */
  defaultValue?: number;
  disabled?: boolean;
  /** Writes the value, at the end of the field and as the slider's value text: a unit, a sign, a pan's side. */
  format?: (value: number) => string;
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** Names the field, shown at its start: the slider's accessible name too. */
  label: string;
  /** What Shift and the Page keys step by. */
  largeStep?: number;
  max?: number;
  min?: number;
  /** Every change, as a press, a drag or a key goes. */
  onValueChange?: (value: number, details: ChangeDetails) => void;
  /** A gesture that changed the value ended: a drag let go, a key. */
  onValueCommit?: (value: number) => void;
  /** Where the fill starts, as a value: at 0 for a pan, the fill goes left or right from the centre, marked. @default min */
  origin?: number;
  /** Reads what is typed, when `format` writes more than a number: the value, or `undefined` for text that is none. The typing then opens on the text `format` writes. */
  parse?: (text: string) => number | undefined;
  /** "sm" for a dense panel. */
  size?: "default" | "sm";
  step?: number;
  /** The value, when it is held outside. */
  value?: number;
} = $props();

let own = $state(value ?? defaultValue ?? min);
const current = $derived(value ?? own);

/** Where a value sits along the field, in percent. */
const percentOf = (at: number) =>
  max > min ? Math.min(100, Math.max(0, ((at - min) / (max - min)) * 100)) : 0;
const from = $derived(origin === undefined ? null : percentOf(origin));
// The fill from the origin, as the track's variables: ui-sdk keeps a style it sets on its own parts.
const span = $derived.by(() => {
  if (from === null) {
    return;
  }
  const at = percentOf(current);
  return `--slider-field-from: ${Math.min(at, from)}%; --slider-field-size: ${Math.abs(at - from)}%`;
});

const handleValueChange = (next: number | number[], details: ChangeDetails) => {
  const at = Array.isArray(next) ? (next[0] ?? min) : next;
  onValueChange?.(at, details);
  if (!details.canceled) {
    own = at;
  }
};
const handleValueCommit = (next: number | number[]) => {
  onValueCommit?.(Array.isArray(next) ? (next[0] ?? min) : next);
};

/** Text that is a number and nothing else, read when the locale's reading fails: `2.5`, `2,5`. */
const PLAIN_NUMBER = /^\s*[-+]?\d+(?:[.,]\d+)?\s*$/;

/** The keys on the slider that open its value for typing. */
const TYPE_KEYS = new Set(["Enter", "F2"]);

/** A value typed in, read by `parse` when it is given, as the locale writes a number or plainly otherwise; `undefined` for text that is no value. */
const typedNumber = (text: string) => {
  if (parse) {
    const parsed = parse(text);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  const read =
    parseNumber(text) ??
    (PLAIN_NUMBER.test(text)
      ? Number.parseFloat(text.replace(",", "."))
      : null);
  return read !== null && Number.isFinite(read) ? read : undefined;
};

// Moves the slider from the value typed in.
const controller = createSliderController<number>();
// The text being typed into the value, or null when it shows the value.
let typing = $state<string | null>(null);
let refused = $state(false);
// Set once the typing is over, so the focus leaving the closing input takes nothing again.
let done = true;

const open = (written: string | null) => {
  if (disabled) {
    return;
  }
  done = false;
  refused = false;
  typing = (parse && written) || String(controller.getValue());
};
const close = (refocus: boolean) => {
  done = true;
  typing = null;
  refused = false;
  if (refocus) {
    controller.focus();
  }
};
/** Enter or F2 on the slider opens its value for typing. */
const openKey = (event: KeyboardEvent) => {
  if (TYPE_KEYS.has(event.key) && typing === null) {
    event.preventDefault();
    // The slider's value text is what `format` writes, which `parse` reads.
    open((event.target as Element).getAttribute("aria-valuetext"));
  }
};
/** Takes the text typed in: a number moves the slider and commits, other text is refused, or left when the focus goes. */
const take = (text: string, event: Event, leaving: boolean) => {
  if (done) {
    return;
  }
  const typed = typedNumber(text);
  if (typed === undefined) {
    if (leaving) {
      close(false);
    } else {
      refused = true;
    }
    return;
  }
  // The slider tells the value it took as a change, which `own` holds then.
  if (controller.setValue(typed, { event, reason: "imperative" })) {
    onValueCommit?.(own);
  }
  close(!leaving);
};
const typeKey = (event: KeyboardEvent) => {
  const input = event.currentTarget as HTMLInputElement;
  if (event.key === "Enter") {
    event.preventDefault();
    take(input.value, event, false);
  } else if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    close(true);
  }
};
const focusTyping = (input: HTMLInputElement) => {
  input.focus();
  input.select();
};

/** Draws a glyph in its slot, at the slot's size. */
const drawIcon = (shape: Glyph) => (slot: HTMLElement) => {
  slot.replaceChildren(iconElement(shape, { size: "100%" }));
};
</script>

<div data-size={size} data-slot="slider-field">
  <Slider
    {controller}
    {disabled}
    {format}
    {largeStep}
    {max}
    {min}
    onValueChange={handleValueChange}
    onValueCommit={handleValueCommit}
    {step}
    value={current}
  >
    <span aria-hidden="true" data-slot="slider-field-label"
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
      <SliderTrack style={span}>
        {#if from === null}
          <SliderIndicator />
        {:else}
          <span
            aria-hidden="true"
            data-slot="slider-field-origin"
            style:inset-inline-start="{from}%"
          ></span>
          <span aria-hidden="true" data-slot="slider-field-fill"></span>
        {/if}
        <!-- The value's own input, which takes the keys: the fill's end shows where it is. -->
        <SliderThumb aria-label={label} onkeydown={openKey} />
      </SliderTrack>
    </SliderControl>
    {#if typing === null}
      <SliderValue aria-hidden="true" />
    {:else}
      <input
        aria-invalid={refused || undefined}
        aria-label={label}
        data-slot="slider-field-input"
        enterkeyhint="done"
        inputmode="decimal"
        onblur={(event) => take(event.currentTarget.value, event, true)}
        oninput={(event) => {
          typing = event.currentTarget.value;
          refused = false;
        }}
        onkeydown={typeKey}
        value={typing}
        {@attach focusTyping}
      >
    {/if}
  </Slider>
</div>
