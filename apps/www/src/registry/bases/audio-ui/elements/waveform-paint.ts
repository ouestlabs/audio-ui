import { createSpectralStretches } from "@/engine/analysis/tint";
import { weighedLeaves } from "@/engine/analysis/weighting";
import { createWaveformPaint } from "@/webgl/editor";

/** The wave and the spectrogram drawn on the GPU, coloured and weighted by the engine's analysis: what the styled waveform paints with in every framework, unless given another `paint`. */
export const waveformPaint = createWaveformPaint({
  stretches: createSpectralStretches,
  weigh: weighedLeaves,
});
