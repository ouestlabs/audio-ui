/** A wave coloured by its frequencies: from a column's spectrum, where on a colormap it goes. Pure, over magnitudes it is given. */

import { shareOfFrequency, type WaveformFrequencyScale } from "./frequencies";

/** How a column takes its colour: not at all, by the shares of its low, mid and high bands, each band its own layer, by its spectral centroid, or by its loudest frequency. */
export type WaveformSpectralColor =
  | "bands"
  | "centroid"
  | "dominant"
  | "layers"
  | "none";

/** The ways, in the order a setting lists them. */
export const SPECTRAL_COLORS: readonly WaveformSpectralColor[] = [
  "none",
  "bands",
  "layers",
  "centroid",
  "dominant",
];

/** Where the low band ends and the high one begins, in hertz. */
export const BAND_EDGES: readonly number[] = [250, 4000];

/** The frequency of bin `index` of `count` bins from 0 Hz to half `sampleRate`, both included. */
const hzOf = (index: number, count: number, sampleRate: number) =>
  (index * sampleRate) / 2 / Math.max(count - 1, 1);

/** The share of a spectrum's energy in each band between `edges`, from the lowest: they sum to 1, or are all 0 in silence. */
export function bandEnergies(
  magnitudes: ArrayLike<number>,
  sampleRate: number,
  edges: readonly number[] = BAND_EDGES
) {
  const energies = new Array<number>(edges.length + 1).fill(0);
  let total = 0;
  for (let index = 0; index < magnitudes.length; index += 1) {
    const hz = hzOf(index, magnitudes.length, sampleRate);
    const band = edges.filter((edge) => hz >= edge).length;
    const energy = (magnitudes[index] ?? 0) ** 2;
    energies[band] = (energies[band] ?? 0) + energy;
    total += energy;
  }
  return energies.map((energy) => (total > 0 ? energy / total : 0));
}

/** The spectral centroid, the mean frequency weighted by magnitude, in hertz; `null` in silence. */
export function spectralCentroid(
  magnitudes: ArrayLike<number>,
  sampleRate: number
) {
  let sum = 0;
  let weighted = 0;
  for (let index = 0; index < magnitudes.length; index += 1) {
    const magnitude = Math.abs(magnitudes[index] ?? 0);
    sum += magnitude;
    weighted += magnitude * hzOf(index, magnitudes.length, sampleRate);
  }
  return sum > 0 ? weighted / sum : null;
}

/** The loudest frequency, between bins by the parabola through the peak and its neighbours, in hertz; `null` in silence. */
export function dominantFrequency(
  magnitudes: ArrayLike<number>,
  sampleRate: number
) {
  let peak = -1;
  let most = 0;
  for (let index = 1; index < magnitudes.length; index += 1) {
    const magnitude = Math.abs(magnitudes[index] ?? 0);
    if (magnitude > most) {
      most = magnitude;
      peak = index;
    }
  }
  if (peak < 0) {
    return null;
  }
  const before = Math.abs(magnitudes[peak - 1] ?? 0);
  const after = Math.abs(magnitudes[peak + 1] ?? 0);
  const curve = before - 2 * most + after;
  const shift = curve < 0 ? (0.5 * (before - after)) / curve : 0;
  return hzOf(peak + shift, magnitudes.length, sampleRate);
}

/**
 * Where a column goes on a colormap, from 0 to 1, by its spectrum: the bands
 * weigh low at 0, mid at a half and high at 1; a centroid or a loudest
 * frequency sits where it is on the frequency axis. `null` in silence, or with
 * no colour.
 */
export function spectralPosition(
  way: WaveformSpectralColor,
  magnitudes: ArrayLike<number>,
  sampleRate: number,
  scale: WaveformFrequencyScale = "log"
) {
  if (way === "none") {
    return null;
  }
  if (way === "bands" || way === "layers") {
    const shares = bandEnergies(magnitudes, sampleRate);
    const last = Math.max(shares.length - 1, 1);
    const sum = shares.reduce((all, share) => all + share, 0);
    return sum > 0
      ? shares.reduce((all, share, band) => all + (share * band) / last, 0)
      : null;
  }
  const hz =
    way === "centroid"
      ? spectralCentroid(magnitudes, sampleRate)
      : dominantFrequency(magnitudes, sampleRate);
  return hz === null ? null : shareOfFrequency(scale, hz, sampleRate / 2);
}
