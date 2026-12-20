<script lang="ts" setup>
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { Plot } from "@/registry/primitives/plot/vue";
import { createSource, type Source } from "@/registry/primitives/primitive";

const props = withDefaults(
  defineProps<{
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
  }>(),
  {
    format: (value: number) => value.toFixed(2),
    interval: 50,
    max: 1,
    min: 0,
    samples: 64,
    size: "default",
  }
);

const history = createSource<Float32Array>(
  new Float32Array(props.samples).fill(props.source.getSnapshot())
);
const text = ref<HTMLSpanElement | null>(null);
let frame = 0;

// One reading an interval, on the frame: the line shifts by one, the text is the latest, both written in place.
const start = () => {
  cancelAnimationFrame(frame);
  let readings = history.getSnapshot();
  if (readings.length !== props.samples) {
    readings = new Float32Array(props.samples).fill(props.source.getSnapshot());
  }
  const node = text.value?.firstChild as Text | null;
  let last = Number.NEGATIVE_INFINITY;
  const read = (now: number) => {
    frame = requestAnimationFrame(read);
    if (now - last < props.interval) {
      return;
    }
    last = now;
    const value = props.source.getSnapshot();
    readings.copyWithin(0, 1);
    readings[readings.length - 1] = value;
    history.set(readings);
    if (node) {
      node.data = props.format(value);
    }
  };
  frame = requestAnimationFrame(read);
};

onMounted(start);
watch(() => [props.source, props.samples, props.interval, props.format], start);
onBeforeUnmount(() => cancelAnimationFrame(frame));
</script>

<template>
  <div data-slot="monitor-field" :data-size="size">
    <Plot.Root
      aria-hidden="true"
      :max-x="1"
      :max-y="max"
      :min-x="0"
      :min-y="min"
    >
      <Plot.Trace :fill-to="min" :source="history" />
      <Plot.Trace :source="history" />
    </Plot.Root>
    <span data-slot="monitor-field-label">{{ label }}</span>
    <span data-slot="monitor-field-value" ref="text">{{
      format(source.getSnapshot())
    }}</span>
  </div>
</template>
