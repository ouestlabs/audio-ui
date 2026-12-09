/** A sound's levels as a weighting hears them, as audio.js weighs a waveform zoomed out: A-weighting (IEC 61672-1) or K-weighting (ITU-R BS.1770). */

import aWeighting from "@audio/weighting-a";
import kWeighting from "@audio/weighting-k";

/** The samples of a leaf: the lowest, highest, sum of squares and count of each 256 samples, as `gl-waveform` takes its peaks. */
export const WEIGHED_LEAF = 256;

/** The samples weighed at once: the page has its turn between two. */
const AT_ONCE = 512 * WEIGHED_LEAF;

const WEIGH = { a: aWeighting, k: kWeighting };

const known = new WeakMap<
  ArrayLike<number>,
  Map<string, Promise<Float32Array>>
>();

/** The page's turn, between two blocks. */
const turn = () => new Promise((resolve) => setTimeout(resolve));

/** Lowest, highest, sum of squares and count of each leaf of `samples` weighted, as `gl-waveform` takes its peaks. */
function weigh(samples: ArrayLike<number>, weighting: "a" | "k", rate: number) {
  const leaves = new Float32Array(Math.ceil(samples.length / WEIGHED_LEAF) * 4);
  // The filter's state goes from one block to the next.
  const filter = { fs: rate };
  const weighFrom = (from: number): Promise<Float32Array> => {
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
    return to < samples.length
      ? turn().then(() => weighFrom(to))
      : Promise.resolve(leaves);
  };
  return samples.length ? weighFrom(0) : Promise.resolve(leaves);
}

/**
 * The levels of a channel as `weighting` hears them, `a` as a sound level
 * meter weighs them and `k` as loud as they sound: the lowest, highest, sum
 * of squares and count of each leaf of 256 samples weighted, as `gl-waveform`
 * takes its peaks. Weighed once for the samples given, a block at a time so
 * the page has its turn between two.
 */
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
