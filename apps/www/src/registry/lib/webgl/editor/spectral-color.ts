/** A wave coloured for what it holds in frequency, as audio.js's tint.js colours a stretch: by its centroid, its loudest frequency, how tonal it is or its bands, in a mode. Pure, over what the engine measured of it. */

import { WAVE_LIGHTNESS } from "./colormaps";
import { decode, inGamut, oklab, type Rgba, srgb } from "./oklab";

/** How the wave takes its colour: one colour, its bands as red, green and blue, each band its own layer, where its spectrum centres, or its loudest frequency greyed as it is noisy. */
export type WaveformSpectralColor =
  | "bands"
  | "centroid"
  | "dominant"
  | "layers"
  | "none";

/** What a stretch holds in frequency, as the engine's `measureSpectrum` reads it: `centroid` and `dominant` placed on the octaves from 100 Hz to 10 kHz, 0 to 1; `tonal`, 1 a tone and 0 noise; `bands`, each band's share of the amplitude, lows, mids, highs. */
export interface SpectralMeasure {
  bands: readonly [number, number, number];
  centroid: number;
  dominant: number;
  tonal: number;
}

/** A stretch of a channel, in samples, with what it holds in frequency; `measure` is `null` where it is silent. */
export interface SpectralStretch {
  from: number;
  measure: SpectralMeasure | null;
  to: number;
}

/** The stretches of a sound's channel over samples `from` to `to`, at `perPixel` samples a CSS px: what the engine's `createSpectralStretches` returns. */
export type StretchesOf = (
  channel: number,
  from: number,
  to: number,
  perPixel: number
) => SpectralStretch[];

/** Lows, mids and highs as red, green and blue, the largest made full, mixed as light and held at OKLab lightness `L`: as Mixxx mixes its bands. */
export function bandsColor(bands: readonly number[], L = WAVE_LIGHTNESS): Rgba {
  const top = Math.max(...bands) || 1;
  const [, a, b] = oklab(bands.map((amplitude) => decode(amplitude / top)));
  const [red, green, blue] = inGamut(L, Math.hypot(a, b), Math.atan2(b, a));
  return [red, green, blue, 1];
}

/** A colour greyed as a sound is far from a tone: its OKLab chroma by `tonal`, its lightness and hue kept. */
export function greyed([red, green, blue, alpha]: Rgba, tonal: number): Rgba {
  const [L, A, B] = oklab([red, green, blue].map(decode));
  const [r, g, b] = srgb([L, A * tonal, B * tonal]);
  return [r, g, b, alpha];
}

/**
 * A stretch's colours in `way`, each with its share of the wave's height,
 * drawn in turn: the layers' lows, mids and highs at a colormap's low, middle
 * and top (`tone` gives a place's colour); else one colour, the whole height.
 */
export function coloured(
  way: Exclude<WaveformSpectralColor, "none">,
  measure: SpectralMeasure,
  tone: (place: number) => Rgba,
  L = WAVE_LIGHTNESS
): [Rgba, number][] {
  if (way === "layers") {
    return measure.bands.map((share, band) => [tone(band / 2), share]);
  }
  if (way === "bands") {
    return [[bandsColor(measure.bands, L), 1]];
  }
  if (way === "dominant") {
    return [[greyed(tone(measure.dominant), measure.tonal), 1]];
  }
  return [[tone(measure.centroid), 1]];
}
