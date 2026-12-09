/** A spectrogram's frequency axis: where a frequency sits on it and what is marked on it. Pure, on the axes `gl-spectrogram` spaces its rows by. */

/** How a spectrogram spaces its rows: by octave from 20 Hz, by mel, by auditory filter (ERB) or by hertz, up to half the sample rate. */
export type WaveformFrequencyScale = "erb" | "lin" | "log" | "mel";

/** The part of the frequency axis shown, `[low, high]` as shares of it: 0 at its floor, 1 at half the sample rate. */
export type WaveformFrequencies = readonly [number, number];

/** The scales, in the order a setting lists them. */
export const FREQUENCY_SCALES: readonly WaveformFrequencyScale[] = [
  "log",
  "mel",
  "erb",
  "lin",
];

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

/** A frequency as the axis writes it, no unit: `500`, `1.25k`, `20k`. */
export function formatFrequency(hz: number) {
  if (hz < 1000) {
    return String(Math.round(hz));
  }
  return `${Number((hz / 1000).toPrecision(3))}k`;
}

/** A mark of the frequency axis. */
export interface FrequencyMark {
  /** Down the row, 0 at its top and 1 at its foot. */
  depth: number;
  hz: number;
  label: string;
}

/** How many pixels a mark keeps clear around it. */
const MARK_ROOM = 18;

/** The round values marked first, then those between them, in each decade. */
const ROUNDS = [
  [1],
  [5],
  [2],
  [3, 4],
  [1.5, 2.5, 6, 7, 8, 9],
  [1.2, 1.4, 1.6, 1.8],
  [1.1, 1.3, 1.7, 1.9],
];

/**
 * The frequencies to mark on a row `height` px high showing `shown` of the
 * axis: the roundest first, then finer ones where there is room, none closer
 * than a few pixels to another.
 */
export function frequencyMarks(
  shown: WaveformFrequencies,
  scale: WaveformFrequencyScale,
  top: number,
  height: number
): FrequencyMark[] {
  const [low, high] = shown;
  if (!(height > 0 && high > low && top > 0)) {
    return [];
  }
  const depthOf = (hz: number) =>
    (high - shareOfFrequency(scale, hz, top)) / (high - low);
  // An axis from 0 Hz marks nothing under 10 Hz: 1 Hz would sit on its floor.
  const floor = Math.max(AXES[scale].low, 10);
  const taken: number[] = [];
  for (const tier of ROUNDS) {
    for (let decade = 1; decade <= top; decade *= 10) {
      for (const round of tier) {
        const hz = round * decade;
        const depth = depthOf(hz);
        const room = taken.every(
          (each) => Math.abs(depthOf(each) - depth) * height >= MARK_ROOM
        );
        if (hz >= floor && hz <= top && depth >= 0 && depth <= 1 && room) {
          taken.push(hz);
        }
      }
    }
  }
  return taken
    .sort((a, b) => b - a)
    .map((hz) => ({ depth: depthOf(hz), hz, label: formatFrequency(hz) }));
}

/** The whole frequency axis, as shares of it. */
export const FULL_FREQUENCIES: WaveformFrequencies = [0, 1];

/** The least of the axis a spectrogram shows: zoomed 64 times. */
const LEAST_FREQUENCY_SPAN = 1 / 64;

/** How far the frequency axis zooms in. */
export const MOST_FREQUENCY_ZOOM = 1 / LEAST_FREQUENCY_SPAN;

/** The shares shown around `middle`, `span` of the axis, kept inside it. */
export function frequenciesAround(
  middle: number,
  span: number
): WaveformFrequencies {
  const length = Math.min(Math.max(span, LEAST_FREQUENCY_SPAN), 1);
  const low = Math.min(Math.max(middle - length / 2, 0), 1 - length);
  return [low, low + length];
}

/** The shares an app asks for, as they can be shown; the whole axis when it asks for nothing usable. */
export function shownFrequencies(
  shares: WaveformFrequencies | undefined
): WaveformFrequencies {
  const [low, high] = shares ?? FULL_FREQUENCIES;
  return Number.isFinite(low) && Number.isFinite(high) && high > low
    ? frequenciesAround((low + high) / 2, high - low)
    : FULL_FREQUENCIES;
}

/** The shares as ui-sdk's viewport holds them, over a row `height` px high where zoom 1 is the whole axis. */
export function frequencyViewport(
  [low, high]: WaveformFrequencies,
  height: number
) {
  const zoom = 1 / (high - low);
  return { x: 0, y: (high - 1) * height * zoom, zoom };
}

/** The shares a viewport shows. */
export function frequenciesIn(
  { y, zoom }: { y: number; zoom: number },
  height: number,
  before: WaveformFrequencies
): WaveformFrequencies {
  if (!(height > 0 && zoom > 0)) {
    return before;
  }
  const span = 1 / zoom;
  const high = 1 + y / (height * zoom);
  return frequenciesAround(high - span / 2, span);
}

/** The frequencies shown, in words: `20 to 22.1k Hz`. */
export function describeFrequencies(
  shares: WaveformFrequencies,
  scale: WaveformFrequencyScale,
  top: number
) {
  const [low, high] = bandOf(shares, scale, top);
  return `${formatFrequency(low)} to ${formatFrequency(high)} Hz`;
}

/** A band in words: `1k to 4k Hz`. */
export const bandText = ([low, high]: readonly [number, number]) =>
  `${formatFrequency(low)} to ${formatFrequency(high)} Hz`;

/** A band of frequencies, `[low, high]` in Hz: with the selection's time range, a box of a spectrogram. */
export type WaveformBand = readonly [number, number];
