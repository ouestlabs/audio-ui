import { createSpectralStretches } from "@/lib/engine/analysis/tint";
import { weighedLeaves } from "@/lib/engine/analysis/weighting";
import { createWaveformPaint } from "@/lib/webgl/editor";

/** The wave and the spectrogram drawn on the GPU, coloured and weighted by the engine's analysis: what the styled waveform paints with in every framework, unless given another `paint`. */
export const waveformPaint = createWaveformPaint({
  stretches: createSpectralStretches,
  weigh: weighedLeaves,
});
