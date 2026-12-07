/** The weightings of a waveform's levels, as audio.js weighs them zoomed out: the sound as each hears it, and how the weighted levels give way to the samples as the view zooms in. */

import aWeighting from "@audio/weighting-a";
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

/** The samples weighed at once: the page has its turn between two. */
const AT_ONCE = 512 * WEIGHED_LEAF;

const WEIGH = { a: aWeighting, k: kWeighting };

const known = new WeakMap<
  ArrayLike<number>,
  Map<string, Promise<Float32Array>>
>();

/** Lowest, highest, sum of squares and count of each leaf of `samples` weighted, as `gl-waveform` takes its peaks. */
async function weigh(
  samples: ArrayLike<number>,
  weighting: "a" | "k",
  rate: number
) {
  const leaves = new Float32Array(Math.ceil(samples.length / WEIGHED_LEAF) * 4);
  // The filter's state goes from one block to the next.
  const filter = { fs: rate };
  for (let from = 0; from < samples.length; from += AT_ONCE) {
    if (from > 0) {
      // biome-ignore lint/performance/noAwaitInLoops: the page's turn
      await new Promise((resolve) => setTimeout(resolve));
    }
    const to = Math.min(from + AT_ONCE, samples.length);
    const block = Float32Array.from(
      { length: to - from },
      (_, index) => samples[from + index] ?? 0
    );
    WEIGH[weighting](block, filter);
    for (let start = 0; start < block.length; start += WEIGHED_LEAF) {
      const leaf = block.subarray(start, start + WEIGHED_LEAF);
      let low = Number.POSITIVE_INFINITY;
      let high = Number.NEGATIVE_INFINITY;
      let sum = 0;
      for (const sample of leaf) {
        low = Math.min(low, sample);
        high = Math.max(high, sample);
        sum += sample * sample;
      }
      leaves.set(
        [low, high, sum, leaf.length],
        ((from + start) / WEIGHED_LEAF) * 4
      );
    }
  }
  return leaves;
}

/** The levels of a channel as `weighting` hears them, weighed once for the samples given. */
export function weighedLeaves(
  samples: ArrayLike<number>,
  weighting: "a" | "k",
  rate: number
) {
  const kept = known.get(samples) ?? new Map<string, Promise<Float32Array>>();
  known.set(samples, kept);
  const key = `${weighting} ${rate}`;
  const leaves = kept.get(key) ?? weigh(samples, weighting, rate);
  kept.set(key, leaves);
  return leaves;
}
