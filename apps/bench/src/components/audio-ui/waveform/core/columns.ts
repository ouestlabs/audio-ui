/** What each pixel column of a wave holds, and how a fill shades a level in it, as `gl-waveform` draws them. Pure. */

/** How a column of the wave is filled: the RMS band, a body, a cloud, one flat shade, or the column's own spread of levels. */
export type WaveformFill = "body" | "cloud" | "density" | "flat" | "rms";

/** The fills, in the order a setting lists them. */
export const FILLS: readonly WaveformFill[] = [
  "rms",
  "body",
  "cloud",
  "flat",
  "density",
];

/** What `gl-waveform`'s `density` option is for each fill: none for the RMS band, its curve for a body, a cloud or a flat shade, and `null` for density, which it cannot draw: the column's own spread of levels. */
export const FILL_CURVES: Record<
  WaveformFill,
  "flat" | "gaussian" | "laplace" | false | null
> = {
  body: "gaussian",
  cloud: "laplace",
  density: null,
  flat: "flat",
  rms: false,
};

/** The generalized normal of unit variance, `[β, α]`, of each curve: `gl-waveform`'s own (Nadarajah 2005). */
const CURVES = {
  body: [2, Math.SQRT2],
  cloud: [1, Math.SQRT1_2],
  flat: [4, 1.720_079_974_649_039],
} as const;

/** One pixel column of the wave: its samples `[from, to)`, their extremes, their RMS, and the share of them in each band of levels from -1 to 1. */
export interface WaveformColumn {
  bins: Float32Array;
  from: number;
  max: number;
  min: number;
  rms: number;
  to: number;
}

/** The bin of `bins` from -1 to 1 a level falls in, held to the ends. */
const binOf = (level: number, bins: number) =>
  Math.min(bins - 1, Math.max(0, Math.floor(((level + 1) / 2) * bins)));

/** One column's samples `[from, to)` of `samples`, or `null` with none. */
function columnOf(
  samples: Float32Array,
  from: number,
  to: number,
  bins: number
): WaveformColumn | null {
  if (!(to > from)) {
    return null;
  }
  const shares = new Float32Array(bins);
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  let squares = 0;
  for (let index = from; index < to; index += 1) {
    const sample = samples[index] ?? 0;
    min = Math.min(min, sample);
    max = Math.max(max, sample);
    squares += sample * sample;
    shares[binOf(sample, bins)] += 1;
  }
  const count = to - from;
  for (let index = 0; index < bins; index += 1) {
    shares[index] = (shares[index] ?? 0) / count;
  }
  return { bins: shares, from, max, min, rms: Math.sqrt(squares / count), to };
}

/**
 * The `count` columns of `samples` over `range`, `[from, to]` in samples, each
 * with `bins` bands of levels; a column past the samples is `null`, a gap.
 */
export function columnsOf(
  samples: Float32Array,
  [start, end]: readonly [number, number],
  count: number,
  bins = 32
): (WaveformColumn | null)[] {
  const columns = Math.max(0, Math.floor(count));
  const width = (end - start) / Math.max(columns, 1);
  return Array.from({ length: columns }, (_, column) => {
    const from = Math.max(0, Math.floor(start + column * width));
    const to = Math.min(
      samples.length,
      Math.max(from + 1, Math.ceil(start + (column + 1) * width))
    );
    return columnOf(samples, from, to, Math.max(1, bins));
  });
}

/** How much `fill` shades `level` in `column`, from 0 to 1: nothing past its extremes. */
export function fillShade(
  fill: WaveformFill,
  level: number,
  column: WaveformColumn
) {
  if (level < column.min || level > column.max) {
    return 0;
  }
  if (fill === "rms") {
    return Math.abs(level) <= column.rms ? 1 : 0;
  }
  if (fill === "density") {
    const most = Math.max(...column.bins);
    return most > 0
      ? (column.bins[binOf(level, column.bins.length)] ?? 0) / most
      : 0;
  }
  if (!(column.rms > 0)) {
    return level === 0 ? 1 : 0;
  }
  const [beta, alpha] = CURVES[fill];
  return Math.exp(-((Math.abs(level) / (alpha * column.rms)) ** beta));
}
