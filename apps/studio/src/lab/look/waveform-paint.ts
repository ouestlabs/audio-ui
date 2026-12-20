import { createSpectralStretches, weighedLeaves } from "@/lib/engine/analysis";
import { createWaveformPaint } from "@/lib/webgl/editor";

/** What draws the sound of a waveform in Vue and on the web, as React's element does: its wave and its spectrogram on the GPU, coloured and weighted by the engine's analysis. With none, a waveform draws no sound. */
export const WAVEFORM_PAINT = createWaveformPaint({
  stretches: createSpectralStretches,
  weigh: weighedLeaves,
});
