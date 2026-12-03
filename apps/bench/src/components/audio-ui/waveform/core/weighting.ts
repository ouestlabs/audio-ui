/** Weighting curves for a waveform's levels: what a level is worth to the ear at a frequency. Pure. */

import kWeighting from "@audio/weighting-k";

/** No weighting, A-weighting (IEC 61672-1) or K-weighting (ITU-R BS.1770). */
export type WaveformWeighting = "a" | "k" | "none";

/** The weightings, in the order a setting lists them. */
export const WEIGHTINGS: readonly WaveformWeighting[] = ["none", "a", "k"];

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
