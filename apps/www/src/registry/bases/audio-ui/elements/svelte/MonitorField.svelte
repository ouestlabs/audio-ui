<script lang="ts">
import type { Glyph } from "@audio-ui/icons";
import { iconElement } from "@audio-ui/icons/dom";
import { info } from "@audio-ui/icons/glyphs";
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipTrigger,
} from "@ui-sdk/svelte/tooltip";
import { untrack } from "svelte";
import { Plot } from "@/registry/primitives/plot/svelte/index";
import { createSource, type Source } from "@/registry/primitives/primitive";

let {
  format = (value: number) => value.toFixed(2),
  interval = 50,
  hint,
  icon,
  label,
  max = 1,
  min = 0,
  samples = 64,
  size = "default",
  source,
}: {
  /** Writes the value at the field's end, two digits after the point without it. */
  format?: (value: number) => string;
  /** How often it reads `source`, in ms. */
  interval?: number;
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** Names the field, shown at its start. */
  label: string;
  /** The value at the top of the field. */
  max?: number;
  /** The value at its foot. */
  min?: number;
  /** How many readings it draws, the oldest first. */
  samples?: number;
  /** "sm" for a dense panel. */
  size?: "default" | "sm";
  /** The value it watches, read without a render. */
  source: Source<number>;
} = $props();

// The readings it starts from, and the text it starts with: the value as it is, written in place from here.
const history = createSource<Float32Array>(
  untrack(() => new Float32Array(samples).fill(source.getSnapshot()))
);
const first = untrack(() => format(source.getSnapshot()));
let text: HTMLSpanElement | undefined = $state();

// One reading an interval, on the frame: the line shifts by one, the text is the latest, both written in place.
$effect(() => {
  let readings = history.getSnapshot();
  if (readings.length !== samples) {
    readings = new Float32Array(samples).fill(source.getSnapshot());
  }
  const node = text?.firstChild as Text | null;
  let last = Number.NEGATIVE_INFINITY;
  let frame = 0;
  const read = (now: number) => {
    frame = requestAnimationFrame(read);
    if (now - last < interval) {
      return;
    }
    last = now;
    const value = source.getSnapshot();
    readings.copyWithin(0, 1);
    readings[readings.length - 1] = value;
    history.set(readings);
    if (node) {
      node.data = format(value);
    }
  };
  frame = requestAnimationFrame(read);
  return () => cancelAnimationFrame(frame);
});

/** Draws a glyph in its slot, at the slot's size. */
const drawIcon = (shape: Glyph) => (slot: HTMLElement) => {
  slot.replaceChildren(iconElement(shape, { size: "100%" }));
};
</script>

<div data-size={size} data-slot="monitor-field">
  <Plot.Root aria-hidden="true" maxX={1} maxY={max} minX={0} minY={min}>
    <Plot.Trace fillTo={min} source={history} />
    <Plot.Trace source={history} />
  </Plot.Root>
  <span data-slot="monitor-field-label"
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
  <span data-slot="monitor-field-value" bind:this={text}>{first}</span>
</div>
