/** The weightings of a waveform's levels, as audio.js weighs them zoomed out: what a level is worth to the ear at a frequency, and how the weighted levels give way to the samples as the view zooms in. Pure. */

import kWeighting from "@audio/weighting-k";

/** No weighting, A-weighting (IEC 61672-1) or K-weighting (ITU-R BS.1770). */
export type WaveformWeighting = "a" | "k" | "none";

/** The weightings, in audio.js's order: K before A, as K's high-pass read the loudness of broadcast sound best of 12 meters and A 11th, worse than none (Soulodre 2004, Canadian Acoustics 32(3), Table 1). */
export const WEIGHTINGS: readonly WaveformWeighting[] = ["none", "k", "a"];

/** Each weighting's name and what it does, in audio.js's words, for a setting. */
export const WEIGHTING_HINTS: Record<
  WaveformWeighting,
  readonly [string, string]
> = {
  a: [
    "A-weighted",
    "Zoomed out, as a sound level meter weighs it, the ear at a quiet 40 phon: IEC 61672's A; zoomed in, its samples",
  ],
  k: [
    "K-weighted",
    "Zoomed out, as loud as it sounds: ITU-R BS.1770's K, the loudness meters' weighting; zoomed in, its samples",
  ],
  none: ["None", "Its levels as they are"],
};

/** The samples of a leaf of `gl-waveform`'s peaks: from one a pixel, the weighted levels are drawn. */
export const WEIGHED_LEAF = 256;

/** How much of a weighted wave is its weighted levels at `samplesPerPixel`, 0 to 1: all from a leaf a pixel, none under a quarter of one, between them by octaves. As audio.js's render.js has it. */
export const heardShare = (samplesPerPixel: number) =>
  Math.max(0, Math.min(1, Math.log2(samplesPerPixel / WEIGHED_LEAF) / 2 + 1));

/** The opacities of the weighted levels and of the samples at share `t`: 1 - t² and 1 - (1 - t)², so where both lie the fill thins a sixteenth at most. */
export const heardFades = (t: number) =>
  [1 - (1 - t) ** 2, 1 - t ** 2] as const;

const A_POLES = [20.6, 107.7, 737.9, 12_194] as const;
/** What puts the A curve at 0 dB at 1 kHz. */
const A_AT_1K = 2;

/** The A-weighting at `hz`, in decibels: IEC 61672-1's analytic curve, 0 dB at 1 kHz. */
export function aWeighting(hz: number) {
  if (!(hz > 0)) {
    return Number.NEGATIVE_INFINITY;
  }
  const [p1, p2, p3, p4] = A_POLES;
  const f2 = hz * hz;
  const gain =
    (p4 * p4 * f2 * f2) /
    ((f2 + p1 * p1) *
      Math.sqrt((f2 + p2 * p2) * (f2 + p3 * p3)) *
      (f2 + p4 * p4));
  return 20 * Math.log10(gain) + A_AT_1K;
}

/** The K-weighting at `hz`, in decibels: the magnitude of `@audio/weighting-k`'s shelf and high-pass at `sampleRate`. */
export function kWeightingAt(hz: number, sampleRate = 48_000) {
  if (!(hz > 0 && hz < sampleRate / 2)) {
    return Number.NEGATIVE_INFINITY;
  }
  return 20 * Math.log10(kWeighting.response(hz, sampleRate));
}

/** The gain of `weighting` at `hz`, in decibels; none is 0 dB everywhere. */
export function weightingGain(
  weighting: WaveformWeighting,
  hz: number,
  sampleRate = 48_000
) {
  if (weighting === "a") {
    return aWeighting(hz);
  }
  if (weighting === "k") {
    return kWeightingAt(hz, sampleRate);
  }
  return 0;
}
