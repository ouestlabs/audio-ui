/** A spectrogram's frequency axis: where a frequency sits on it. Pure, on the axes `gl-spectrogram` spaces its rows by. */

/** How a spectrogram spaces its rows: by octave from 20 Hz, by mel, by auditory filter (ERB) or by hertz, up to half the sample rate. */
export type WaveformFrequencyScale = "erb" | "lin" | "log" | "mel";

/** The part of the frequency axis shown, `[low, high]` as shares of it: 0 at its floor, 1 at half the sample rate. */
export type WaveformFrequencies = readonly [number, number];

const mel = (hz: number) => 2595 * Math.log10(1 + hz / 700);
const fromMel = (value: number) => 700 * (10 ** (value / 2595) - 1);
const erb = (hz: number) => 21.4 * Math.log10(1 + 0.004_37 * hz);
const fromErb = (value: number) => (10 ** (value / 21.4) - 1) / 0.004_37;

/** Each scale's warp, to it and back, and its floor in hertz. */
const AXES: Record<
  WaveformFrequencyScale,
  { from: (value: number) => number; low: number; to: (hz: number) => number }
> = {
  erb: { from: fromErb, low: 0, to: erb },
  lin: { from: (hz) => hz, low: 0, to: (hz) => hz },
  log: { from: (value) => 2 ** value, low: 20, to: Math.log2 },
  mel: { from: fromMel, low: 0, to: mel },
};

/** The frequency at `share` of the axis, 0 at its floor and 1 at `top`. */
export function frequencyAt(
  scale: WaveformFrequencyScale,
  share: number,
  top: number
) {
  const { from, low, to } = AXES[scale];
  return from(to(low) + share * (to(top) - to(low)));
}

/** Where `hz` sits on the axis, 0 at its floor and 1 at `top`. */
export function shareOfFrequency(
  scale: WaveformFrequencyScale,
  hz: number,
  top: number
) {
  const { low, to } = AXES[scale];
  return (to(Math.max(hz, low)) - to(low)) / (to(top) - to(low));
}

/** The frequencies shown, `[low, high]` in hertz, from the shares of the axis shown. */
export const bandOf = (
  [low, high]: WaveformFrequencies,
  scale: WaveformFrequencyScale,
  top: number
) =>
  [frequencyAt(scale, low, top), frequencyAt(scale, high, top)] as [
    number,
    number,
  ];
