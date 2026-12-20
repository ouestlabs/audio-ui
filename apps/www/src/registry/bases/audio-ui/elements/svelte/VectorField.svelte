<script lang="ts">
import type { Glyph } from "@audio-ui/icons";
import { iconElement } from "@audio-ui/icons/dom";
import { info, link } from "@audio-ui/icons/glyphs";
import {
  NumberInput,
  NumberInputControl,
  NumberInputScrubArea,
} from "@ui-sdk/svelte/number-input";
import { Toggle } from "@ui-sdk/svelte/toggle";
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipTrigger,
} from "@ui-sdk/svelte/tooltip";
import { flushSync, untrack } from "svelte";

const AXES = ["X", "Y", "Z", "W"];

let {
  defaultValue = [0, 0],
  disabled = false,
  hint,
  icon,
  label,
  labels = AXES,
  linkable = false,
  max,
  min,
  onValueChange,
  onValueCommit,
  size = "default",
  step = 1,
  value,
}: {
  /** The values at first, one an axis, when the field keeps its own: two to four of them. */
  defaultValue?: readonly number[];
  disabled?: boolean;
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** Names the field, shown at its start: each axis is named after it and its letter. */
  label: string;
  /** The letters of the axes, which a drag scrubs. */
  labels?: readonly string[];
  /** A toggle before the axes that, pressed, keeps their proportions. */
  linkable?: boolean;
  max?: number;
  min?: number;
  /** Every change of one axis, as the whole vector. */
  onValueChange?: (value: number[]) => void;
  /** A gesture that changed it ended: a scrub let go, a step, a value typed. */
  onValueCommit?: (value: number[]) => void;
  /** "sm" for a dense panel. */
  size?: "default" | "sm";
  step?: number;
  /** The values, one an axis, when they are held outside. */
  value?: readonly number[];
} = $props();

// The values are the field's own from here, when no `value` holds them.
let own = $state<readonly number[]>(untrack(() => [...defaultValue]));
const vector = $derived(value ?? own);
// The vector as it was linked, which the axes keep the proportions of; null when they move alone.
let proportions = $state<readonly number[] | null>(null);

const letterOf = (index: number) =>
  labels[index] ?? AXES[index] ?? String(index + 1);

/** `scaled` on the grid of `step` from `min`, held to the range: a linked axis stays on the values its keys reach. */
const onStep = (scaled: number) => {
  const base = min ?? 0;
  const snapped = base + Math.round((scaled - base) / step) * step;
  return Number(
    Math.min(
      max ?? Number.POSITIVE_INFINITY,
      Math.max(min ?? Number.NEGATIVE_INFINITY, snapped)
    ).toPrecision(12)
  );
};

/** The vector with axis `index` at `next`: alone, or, when linked, with the others scaled as much from the proportions they were linked in, on the step and in the range. An axis linked at zero moves alone. */
const moved = (from: readonly number[], index: number, next: number) => {
  const linked = proportions;
  const at = linked?.[index] ?? 0;
  if (!linked || at === 0) {
    return from.map((axis, i) => (i === index ? next : axis));
  }
  const ratio = next / at;
  return from.map((axis, i) =>
    i === index ? next : onStep((linked[i] ?? axis) * ratio)
  );
};

// The vector a change starts from: the latest, as the next change of a scrub comes before the owner's.
let latest: readonly number[] = [];
$effect.pre(() => {
  latest = vector;
});

const change = (index: number, next: number | null) => {
  if (next === null) {
    return;
  }
  const updated = moved(latest, index, next);
  latest = updated;
  own = updated;
  onValueChange?.(updated);
};
// The scrub under way: Escape gives it up, the vector back where the press found it.
let scrub: { canceled: boolean } | null = null;
// A scrub given up commits nothing.
const commit = () => {
  if (!scrub?.canceled) {
    onValueCommit?.([...latest]);
  }
};

/**
 * Follows a scrub from the press `down` on an axis letter: Escape gives it up.
 * The scrub ends as when the platform takes the pointer away, then `restore`
 * puts the vector back. The gesture says whether it was given up, so its
 * commit is skipped.
 */
const followScrub = (down: PointerEvent, restore: () => void) => {
  const gesture = { canceled: false };
  const doc = (down.currentTarget as Element).ownerDocument;
  const view = doc.defaultView ?? window;
  const stop = () => {
    doc.removeEventListener("keydown", escape, true);
    doc.removeEventListener("pointerup", lift, true);
    doc.removeEventListener("pointercancel", lift, true);
  };
  const lift = (event: PointerEvent) => {
    if (event.pointerId === down.pointerId) {
      stop();
    }
  };
  const escape = (key: KeyboardEvent) => {
    if (key.key !== "Escape") {
      return;
    }
    key.preventDefault();
    key.stopPropagation();
    gesture.canceled = true;
    doc.dispatchEvent(
      new view.PointerEvent("pointercancel", { pointerId: down.pointerId })
    );
    restore();
  };
  doc.addEventListener("keydown", escape, true);
  doc.addEventListener("pointerup", lift, true);
  doc.addEventListener("pointercancel", lift, true);
  return gesture;
};

const scrubFrom = (down: PointerEvent) => {
  if (down.button !== 0 || disabled) {
    return;
  }
  const from = latest;
  scrub = followScrub(down, () => {
    // The scrub's last move lands as it ends: drawn first, the axis then sees the vector go back.
    flushSync();
    latest = from;
    own = from;
    onValueChange?.([...from]);
  });
};

// The glyph drawn into the slot that holds it, at its size.
const glyph = (slot: HTMLElement) => {
  slot.replaceChildren(iconElement(link, { size: "100%" }));
};

/** Draws a glyph in its slot, at the slot's size. */
const drawIcon = (shape: Glyph) => (slot: HTMLElement) => {
  slot.replaceChildren(iconElement(shape, { size: "100%" }));
};
</script>

<div
  aria-label={label}
  data-disabled={disabled ? "" : undefined}
  data-size={size}
  data-slot="vector-field"
  role="group"
>
  <span aria-hidden="true" data-slot="vector-field-label"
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
  <div data-slot="vector-field-axes">
    {#if linkable}
      <Toggle
        aria-label="Link {label}"
        {disabled}
        onPressedChange={(pressed: boolean) => {
          proportions = pressed ? latest : null;
        }}
        pressed={proportions !== null}
      >
        <span
          aria-hidden="true"
          data-slot="vector-field-link-icon"
          {@attach glyph}
        ></span>
      </Toggle>
    {/if}
    {#each vector as axis, index (letterOf(index))}
      <NumberInput
        {disabled}
        largeStep={step * 10}
        {max}
        {min}
        onValueChange={(next: number | null) => change(index, next)}
        onValueCommit={commit}
        {step}
        value={axis}
        wheel={false}
      >
        <NumberInputScrubArea aria-hidden="true" onpointerdown={scrubFrom}>
          <span data-slot="vector-field-letter">{letterOf(index)}</span>
        </NumberInputScrubArea>
        <NumberInputControl aria-label="{label} {letterOf(index)}" />
      </NumberInput>
    {/each}
  </div>
</div>
