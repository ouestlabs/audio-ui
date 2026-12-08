/**
 * The waveform primitive's pictures on the GPU: its wave drawn by
 * gl-waveform, every column the exact lowest and highest of its samples with
 * the RMS inside and a line through the samples zoomed in, coloured by what
 * each stretch holds in frequency and weighted as it is heard; its
 * spectrogram computed by gl-spectrogram on one of four frequency axes.
 * `createWaveformPaint` gives the primitive's `paint`.
 */

import { attachSpectrogramGl } from "./spectrogram";
import {
  attachWaveformGl,
  type WaveAnalysis,
  type WaveformGlOptions,
} from "./wave";

export { colormapCss, type WaveformColormap } from "./colormaps";
export { fillShade, type WaveformColumn, type WaveformFill } from "./fills";
export type { SpectrogramLook, WaveLook } from "./look";
export {
  createSharedWaveform,
  type SharedWaveform,
  type WaveformStretch,
} from "./shared";
export type {
  SpectralMeasure,
  SpectralStretch,
  StretchesOf,
  WaveformSpectralColor,
} from "./spectral-color";
export {
  attachSpectrogramGl,
  type SpectrogramGlOptions,
  type SpectrogramPainter,
} from "./spectrogram";
export {
  attachWaveformGl,
  type PaintedBox,
  type PaintedPiece,
  type WaveAnalysis,
  type WaveformDraft,
  type WaveformGlOptions,
  type WaveformPainter,
  watchColor,
} from "./wave";

/**
 * The waveform's `paint`: its wave and its spectrogram drawn on the GPU,
 * each on its part's canvas, with one WebGL context a canvas. `analysis`
 * colours the wave by frequency and weighs its levels: give it the engine's
 * `createSpectralStretches` and `weighedLeaves`. Where WebGL 2 is missing,
 * or on a server, the canvases stay empty.
 */
export function createWaveformPaint(analysis: WaveAnalysis = {}) {
  return {
    spectrogram: attachSpectrogramGl,
    wave: (canvas: HTMLCanvasElement, options: WaveformGlOptions) =>
      attachWaveformGl(canvas, options, analysis),
  };
}
