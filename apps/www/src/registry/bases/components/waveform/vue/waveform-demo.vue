<script lang="ts" setup>
import { ref } from "vue";
import { createSpectralStretches } from "@/engine/analysis/tint";
import { weighedLeaves } from "@/engine/analysis/weighting";
import { Waveform } from "@/registry/primitives/waveform/vue";
import { createWaveformPaint } from "@/webgl/editor";

const RATE = 22_050;
const SECONDS = 8;

/** A made-up sound, in place of a decoded file: a kick every half second under a chord that swells, a little apart left and right. */
const CHANNELS = [0, 1].map((side) =>
  Float32Array.from({ length: RATE * SECONDS }, (_, index) => {
    const time = index / RATE;
    const beat = time % 0.5;
    const kick =
      Math.sin(2 * Math.PI * 50 * beat * (1 + 3 * Math.exp(-beat * 40))) *
      Math.exp(-beat * 9);
    const chord =
      [220, 261.63, 329.63].reduce(
        (sum, hz) => sum + Math.sin(2 * Math.PI * hz * (time + side / 500)),
        0
      ) / 3;
    const swell = 0.3 + 0.7 * Math.sin((Math.PI * time) / SECONDS) ** 2;
    return 0.6 * kick + 0.3 * swell * chord;
  })
);

/** The wave drawn on the GPU, coloured and weighted by the engine's analysis. */
const PAINT = createWaveformPaint({
  stretches: createSpectralStretches,
  weigh: weighedLeaves,
});

function formatTime(seconds: number): string {
  return `0:${seconds.toFixed(1).padStart(4, "0")}`;
}

const describePosition = (value: number, duration: number) =>
  `${formatTime(value)} of ${formatTime(duration)}`;

const loop = ref<readonly [number, number]>([2, 4]);
</script>

<template>
  <div
    style="display: flex; flex-direction: column; gap: 0.5rem; width: 100%; min-width: 0"
  >
    <Waveform.Root
      zoomable
      :channels="CHANNELS"
      :default-value="1"
      :duration="SECONDS"
      :paint="PAINT"
      @region-change="(next) => { loop = next; }"
    >
      <Waveform.Control
        aria-label="Loop"
        :get-aria-value-text="describePosition"
      >
        <Waveform.Grid />
        <Waveform.Wave />
        <Waveform.Edges />
        <Waveform.Region region="loop" :value="loop">
          <Waveform.RegionHandle
            aria-label="Loop start"
            edge="start"
            region="loop"
            :get-aria-value-text="formatTime"
          />
          <Waveform.RegionHandle
            aria-label="Loop end"
            edge="end"
            region="loop"
            :get-aria-value-text="formatTime"
          />
        </Waveform.Region>
        <Waveform.Marker :value="0.5">
          <span data-slot="waveform-marker-label">Verse</span>
        </Waveform.Marker>
        <Waveform.Hover :format="formatTime" />
        <Waveform.Playhead />
      </Waveform.Control>
      <Waveform.Scrollbar aria-label="Scroll">
        <Waveform.ScrollThumb />
      </Waveform.Scrollbar>
      <Waveform.Ruler />
    </Waveform.Root>
    <p
      style="color: var(--muted-foreground); font-size: 0.875rem; font-variant-numeric: tabular-nums"
    >
      Loop {{ formatTime(loop[0]) }} to {{ formatTime(loop[1]) }}
    </p>
  </div>
</template>
