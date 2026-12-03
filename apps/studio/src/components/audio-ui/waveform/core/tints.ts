/** The stretches a wave is coloured by: a colour every 4 to 8 px, on a grid of the sound's own samples, so the colours stay put as the view scrolls, as audio.js's render.js (drawWave) has them. */

import { stftAnalyse } from "@audio/stft";
import {
  measureSpectrum,
  SPECTRUM_SIZE,
  type SpectralMeasure,
} from "./spectral-color";

/** The least a bin is read at, in dB: silence has no logarithm. */
const FLOOR = -150;

/** The stretches kept measured: past them, they are measured again. */
const MOST_KEPT = 20_000;

/** What samples `from` to `to` hold in frequency: the spectrum of the 1,024 at their middle, silence past the sound's ends; `null` where it is silent. */
export function measureStretch(
  samples: ArrayLike<number>,
  from: number,
  to: number,
  rate: number
): SpectralMeasure | null {
  const start = Math.round((from + to) / 2) - SPECTRUM_SIZE / 2;
  const frame = Float32Array.from(
    { length: SPECTRUM_SIZE },
    (_, index) => samples[start + index] ?? 0
  );
  let levels: Float64Array | null = null;
  stftAnalyse(
    frame,
    (magnitude) => {
      // A full-scale sine on its bin reads a quarter of the frame through a Hann window.
      levels = magnitude.map((each) =>
        Math.max(FLOOR, 20 * Math.log10(each / (SPECTRUM_SIZE / 4)))
      );
    },
    { frameSize: SPECTRUM_SIZE, hopSize: SPECTRUM_SIZE }
  );
  return levels && measureSpectrum(levels, rate);
}

/** A stretch of a channel, in samples, with what it holds in frequency. */
export interface WaveformStretch {
  from: number;
  measure: SpectralMeasure | null;
  to: number;
}

/** Reads the stretches of a sound's channels, each measured once. */
export function createTints(
  channels: readonly ArrayLike<number>[],
  rate: number
) {
  const kept = new Map<string, SpectralMeasure | null>();
  const measureOf = (channel: number, length: number, index: number) => {
    const key = `${channel} ${length} ${index}`;
    const known = kept.get(key);
    if (known !== undefined) {
      return known;
    }
    const measure = measureStretch(
      channels[channel] ?? [],
      index * length,
      (index + 1) * length,
      rate
    );
    kept.set(key, measure);
    return measure;
  };
  /** The stretches of `channel` over samples `from` to `to`, at `perPixel` samples a CSS px, the first and the last cut there. */
  return (
    channel: number,
    from: number,
    to: number,
    perPixel: number
  ): WaveformStretch[] => {
    if (kept.size > MOST_KEPT) {
      kept.clear();
    }
    const length = 2 ** Math.max(4, Math.ceil(Math.log2(perPixel * 4)));
    const stretches: WaveformStretch[] = [];
    for (
      let index = Math.floor(from / length);
      index * length < to;
      index += 1
    ) {
      stretches.push({
        from: Math.max(from, index * length),
        measure: measureOf(channel, length, index),
        to: Math.min(to, (index + 1) * length),
      });
    }
    return stretches;
  };
}
