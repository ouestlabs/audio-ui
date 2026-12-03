/** A wave coloured for what it holds in frequency, as audio.js's tint.js reads a stretch: its centroid, its loudest frequency, how tonal it is and its bands, then its colours in a mode. Pure, over a power spectrum it is given. */

import { WAVE_LIGHTNESS } from "./colormaps";
import { decode, inGamut, oklab, type Rgba, srgb } from "./oklab";

/** How the wave takes its colour: one colour, its bands as red, green and blue, each band its own layer, where its spectrum centres, or its loudest frequency greyed as it is noisy. */
export type WaveformSpectralColor =
  | "bands"
  | "centroid"
  | "dominant"
  | "layers"
  | "none";

/** The ways, in audio.js's order: one colour first. */
export const SPECTRAL_COLORS: readonly WaveformSpectralColor[] = [
  "none",
  "bands",
  "layers",
  "centroid",
  "dominant",
];

/** The samples a stretch's spectrum is read over, at its middle. */
export const SPECTRUM_SIZE = 1024;
/** Where the lows end and the highs begin, in hertz: Mixxx's. */
export const BAND_SPLIT = [600, 4000] as const;
/** The octaves a centroid or a loudest frequency is placed on, in hertz. */
const LOW = 100;
const HIGH = 10_000;
/** The power under which a bin is silent, on average: about -90 dB. */
const SILENT = 1e-9;

/** What a stretch holds in frequency: `centroid` and `dominant` placed on the octaves from 100 Hz to 10 kHz, 0 to 1; `tonal`, 1 a tone and 0 noise; `bands`, each band's share of the amplitude, lows, mids, highs. */
export interface SpectralMeasure {
  bands: readonly [number, number, number];
  centroid: number;
  dominant: number;
  tonal: number;
}

/** A frequency's place on the octaves from 100 Hz to 10 kHz, 0 to 1. */
export const octavePlace = (hz: number) =>
  Math.max(
    0,
    Math.min(1, Math.log2(Math.max(hz, 1) / LOW) / Math.log2(HIGH / LOW))
  );

/**
 * What a stretch holds, from its power spectrum in dB, one bin a frame's
 * `size` / `rate` apart up to half the rate (as a Hann frame normalized so a
 * full-scale sine reads 0 dB gives it); `null` where it is silent.
 */
export function measureSpectrum(
  db: ArrayLike<number>,
  rate: number,
  size = 2 * (db.length - 1)
): SpectralMeasure | null {
  const bin = rate / size;
  const bands: [number, number, number] = [0, 0, 0];
  let sum = 0;
  let weighted = 0;
  let top = 1;
  let inner = 0;
  let logs = 0;
  let count = 0;
  for (let k = 1; k < db.length; k += 1) {
    const level = db[k] ?? Number.NEGATIVE_INFINITY;
    const power = 10 ** (level / 10);
    const hz = k * bin;
    sum += power;
    weighted += power * hz;
    const band = BAND_SPLIT.filter((edge) => hz >= edge).length;
    bands[band as 0 | 1 | 2] += power;
    if (level > (db[top] ?? Number.NEGATIVE_INFINITY)) {
      top = k;
    }
    if (hz >= LOW && hz <= HIGH) {
      inner += power;
      logs += level;
      count += 1;
    }
  }
  if (sum < SILENT * db.length) {
    return null;
  }
  return {
    bands: [
      Math.sqrt(bands[0] / sum),
      Math.sqrt(bands[1] / sum),
      Math.sqrt(bands[2] / sum),
    ],
    centroid: octavePlace(weighted / sum),
    dominant: octavePlace((top + peakShift(db, top)) * bin),
    tonal: count
      ? Math.min(1, (logs / count - 10 * Math.log10(inner / count)) / -60)
      : 1,
  };
}

/** How far between bins the loudest is: the vertex of the parabola through it and its neighbours in dB (J. O. Smith, 2011). */
function peakShift(db: ArrayLike<number>, top: number) {
  if (top <= 1) {
    return 0;
  }
  const a = db[top - 1] ?? 0;
  const b = db[top] ?? 0;
  const c = db[top + 1] ?? b;
  return (0.5 * (a - c)) / (a - 2 * b + c) || 0;
}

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
