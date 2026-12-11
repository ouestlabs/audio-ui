/** The looks the painters wear, as the waveform primitive's `waveLook` and `spectrogramLook` give them whole. */

import type { WaveformColormap } from "./colormaps";
import type { WaveformFill } from "./fills";
import type { WaveformSpectralColor } from "./spectral-color";

/** How the wave is drawn: its colour by frequency, its fill, its channels in a row each or in one (in every view, the spectrogram then of their mix), the colormap, and the weighting of its levels. */
export interface WaveLook {
  color: WaveformSpectralColor;
  fill: WaveformFill;
  lanes: "one" | "split";
  map: WaveformColormap;
  weighting: "a" | "k" | "none";
}

/** How a spectrogram is drawn. */
export interface SpectrogramLook {
  /** dB from the loudest down to the floor. */
  depth: number;
  /** A level's share of the range raised to it: under 1 the quiet parts show brighter. */
  gamma: number;
  map: WaveformColormap;
  method: "bands" | "frames" | "reassigned";
  /** The FFT size; `null` fits the view, 40 ms and more on a zoomed band. */
  size: number | null;
}
