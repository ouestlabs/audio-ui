import "@/registry/primitives/waveform/web";
import { createSpectralStretches } from "@/engine/analysis/tint";
import { weighedLeaves } from "@/engine/analysis/weighting";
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

function formatTime(seconds) {
  return `0:${seconds.toFixed(1).padStart(4, "0")}`;
}

const describePosition = (value, duration) =>
  `${formatTime(value)} of ${formatTime(duration)}`;

/** Draws the waveform into `element`, and returns what takes it away. The canvas and the inputs are made for you. */
export default function waveformWebDemo(element) {
  element.innerHTML = `
    <div style="display: flex; flex-direction: column; gap: 0.5rem; width: 100%; min-width: 0">
      <audio-ui-waveform default-value="1" duration="${SECONDS}" zoomable>
        <audio-ui-waveform-control aria-label="Loop">
          <audio-ui-waveform-grid></audio-ui-waveform-grid>
          <audio-ui-waveform-wave></audio-ui-waveform-wave>
          <audio-ui-waveform-edges></audio-ui-waveform-edges>
          <audio-ui-waveform-region region="loop" value="[2,4]">
            <audio-ui-waveform-region-start aria-label="Loop start" region="loop"></audio-ui-waveform-region-start>
            <audio-ui-waveform-region-end aria-label="Loop end" region="loop"></audio-ui-waveform-region-end>
          </audio-ui-waveform-region>
          <audio-ui-waveform-marker value="0.5"><span data-slot="waveform-marker-label">Verse</span></audio-ui-waveform-marker>
          <audio-ui-waveform-hover></audio-ui-waveform-hover>
          <audio-ui-waveform-playhead></audio-ui-waveform-playhead>
        </audio-ui-waveform-control>
        <audio-ui-waveform-scrollbar aria-label="Scroll">
          <audio-ui-waveform-scroll-thumb></audio-ui-waveform-scroll-thumb>
        </audio-ui-waveform-scrollbar>
        <audio-ui-waveform-ruler></audio-ui-waveform-ruler>
      </audio-ui-waveform>
      <p style="color: var(--muted-foreground); font-size: 0.875rem; font-variant-numeric: tabular-nums" data-loop>Loop 0:02.0 to 0:04.0</p>
    </div>`;
  const waveform = element.querySelector("audio-ui-waveform");
  const control = element.querySelector("audio-ui-waveform-control");
  const hover = element.querySelector("audio-ui-waveform-hover");
  const label = element.querySelector("[data-loop]");
  if (waveform) {
    waveform.paint = PAINT;
    waveform.channels = CHANNELS;
  }
  if (control) {
    control.getAriaValueText = describePosition;
  }
  if (hover) {
    hover.format = formatTime;
  }
  const onRegion = (event) => {
    const [start, end] = event.detail.value;
    if (label) {
      label.textContent = `Loop ${formatTime(start)} to ${formatTime(end)}`;
    }
  };
  waveform?.addEventListener("regionchange", onRegion);
  return () => {
    waveform?.removeEventListener("regionchange", onRegion);
    element.innerHTML = "";
  };
}
