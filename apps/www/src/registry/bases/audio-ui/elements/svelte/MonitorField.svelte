<script lang="ts">
import { untrack } from "svelte";
import { Plot } from "@/registry/primitives/plot/svelte/index";
import { createSource, type Source } from "@/registry/primitives/primitive";

let {
  format = (value: number) => value.toFixed(2),
  interval = 50,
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
</script>

<div data-size={size} data-slot="monitor-field">
  <Plot.Root aria-hidden="true" maxX={1} maxY={max} minX={0} minY={min}>
    <Plot.Trace fillTo={min} source={history} />
    <Plot.Trace source={history} />
  </Plot.Root>
  <span data-slot="monitor-field-label">{label}</span>
  <span data-slot="monitor-field-value" bind:this={text}>{first}</span>
</div>
