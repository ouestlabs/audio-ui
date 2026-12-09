import {
  cascade,
  process as filterSection,
  highpass,
  lowpass,
  state,
} from "@audio/biquad";
import crossover from "@audio/eq-crossover";
import { stftAnalyse } from "@audio/stft";

/** What each slice of a sound is made of: the share of its lows, mids and highs, the loudest of the three being 1. */
export interface BandShares {
  high: Float32Array;
  low: Float32Array;
  mid: Float32Array;
}

/** Where the lows end and the highs begin, in hertz. */
const LOW_UNDER = 250;
const HIGH_OVER = 2500;

/**
 * Reads a sound as `count` slices of equal length, each by how its energy is
 * spread over three bands: the lows under 250 Hz, the highs over 2.5 kHz and
 * the mids between. It is what colours a waveform by its frequencies, a drum
 * low and a hat high. Channels are mixed to one; silence is all zeros. It
 * reads every sample once for each band.
 */
export function bandShares(
  channels: readonly Float32Array[],
  sampleRate: number,
  count: number
): BandShares {
  const length = channels[0]?.length ?? 0;
  const mix = new Float32Array(length);
  for (const channel of channels) {
    for (let index = 0; index < length; index += 1) {
      mix[index] =
        (mix[index] as number) + (channel[index] as number) / channels.length;
    }
  }
  const low = Float32Array.from(mix);
  filterSection(low, lowpass(LOW_UNDER, Math.SQRT1_2, sampleRate));
  const high = Float32Array.from(mix);
  filterSection(high, highpass(HIGH_OVER, Math.SQRT1_2, sampleRate));
  const shares: BandShares = {
    high: new Float32Array(count),
    low: new Float32Array(count),
    mid: new Float32Array(count),
  };
  for (let slice = 0; slice < count; slice += 1) {
    const from = Math.floor((slice * length) / count);
    const to = Math.max(from + 1, Math.floor(((slice + 1) * length) / count));
    let l = 0;
    let m = 0;
    let h = 0;
    for (let index = from; index < to && index < length; index += 1) {
      const lo = low[index] as number;
      const hi = high[index] as number;
      const mi = (mix[index] as number) - lo - hi;
      l += lo * lo;
      m += mi * mi;
      h += hi * hi;
    }
    const top = Math.max(l, m, h);
    if (top > 1e-12) {
      shares.low[slice] = Math.sqrt(l / top);
      shares.mid[slice] = Math.sqrt(m / top);
      shares.high[slice] = Math.sqrt(h / top);
    }
  }
  return shares;
}

/** A sound as three signals: what it has under 250 Hz, between, and over 2.5 kHz. */
export interface SplitBands {
  high: Float32Array;
  low: Float32Array;
  mid: Float32Array;
  /** The loudest sample of each band, 0 to 1: draw each as tall as its own loudest reaches, so a band that is quiet in the mix still shows. */
  peaks: { high: number; low: number; mid: number };
}

/** The three bands of a stretch of sound: its lows under 250 Hz, its highs over 2.5 kHz, and the mids between. */
export interface Bands {
  high: Float32Array;
  low: Float32Array;
  mid: Float32Array;
}

/**
 * Splits a sound in three a stretch at a time, as `splitBands` does: each call
 * takes the stretch that follows the one before and carries the crossover's
 * state over, so stretches split in order are the sound split whole. Start
 * another for another sound, or to read from somewhere else: a stretch read on
 * its own settles once some tens of milliseconds have gone through.
 */
export function createBandSplit(
  sampleRate: number
): (stretch: ArrayLike<number>) => Bands {
  const bands = crossover([LOW_UNDER, HIGH_OVER], 4, sampleRate);
  const [lowBand = [], midBand = [], highBand = []] = bands;
  const kept = [lowBand, midBand, highBand].map((sections) =>
    sections.map(() => state())
  );
  const through = (
    stretch: ArrayLike<number>,
    sections: Parameters<typeof cascade>[1],
    states: ReturnType<typeof state>[] | undefined
  ) => {
    const out = Float32Array.from(stretch);
    cascade(out, sections, states);
    return out;
  };
  return (stretch) => ({
    high: through(stretch, highBand, kept[2]),
    low: through(stretch, lowBand, kept[0]),
    mid: through(stretch, midBand, kept[1]),
  });
}

/**
 * The sound's channels mixed to one and split in three by a Linkwitz-Riley
 * crossover (`@audio/eq-crossover`, 24 dB an octave) at 250 Hz and 2.5 kHz:
 * the three bands add back to the mix, level and phase. Draw each as a
 * waveform of its own to colour a sound by its frequencies, as DJ software
 * does; `bandShares` is the same split read as shares per slice. It holds
 * three copies of the mix, so call it when a view asks for it; a sound too
 * long to hold is split a stretch at a time by `createBandSplit`.
 */
export function splitBands(
  channels: readonly Float32Array[],
  sampleRate: number
): SplitBands {
  const length = channels[0]?.length ?? 0;
  const mix = new Float32Array(length);
  for (const channel of channels) {
    for (let index = 0; index < length; index += 1) {
      mix[index] =
        (mix[index] as number) + (channel[index] as number) / channels.length;
    }
  }
  const { high, low, mid } = createBandSplit(sampleRate)(mix);
  const loudest = (values: Float32Array) =>
    values.reduce((top, value) => Math.max(top, Math.abs(value)), 0);
  return {
    high,
    low,
    mid,
    peaks: { high: loudest(high), low: loudest(low), mid: loudest(mid) },
  };
}

/** The samples a stretch's spectrum is read over, at its middle. */
export const SPECTRUM_SIZE = 1024;
/** Where the lows end and the highs begin, in hertz, as DJ software splits a wave's colours. */
export const BAND_SPLIT = [600, 4000] as const;
/** The octaves a centroid or a loudest frequency is placed on, in hertz. */
const OCTAVES_LOW = 100;
const OCTAVES_HIGH = 10_000;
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
    Math.min(
      1,
      Math.log2(Math.max(hz, 1) / OCTAVES_LOW) /
        Math.log2(OCTAVES_HIGH / OCTAVES_LOW)
    )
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
    if (hz >= OCTAVES_LOW && hz <= OCTAVES_HIGH) {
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

/** A stretch of a channel, in samples, with what it holds in frequency; `measure` is `null` where it is silent. */
export interface SpectralStretch {
  from: number;
  measure: SpectralMeasure | null;
  to: number;
}

/**
 * Reads the stretches of a sound's channels, each measured once: what
 * colours a wave by its frequencies, a colour every 4 to 8 px on a grid of
 * the sound's own samples, so the colours stay put as the view scrolls. It
 * returns the stretches of a channel over samples `from` to `to`, at
 * `perPixel` samples a CSS px, the first and the last cut there.
 */
export function createSpectralStretches(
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
  return (
    channel: number,
    from: number,
    to: number,
    perPixel: number
  ): SpectralStretch[] => {
    if (kept.size > MOST_KEPT) {
      kept.clear();
    }
    const length = 2 ** Math.max(4, Math.ceil(Math.log2(perPixel * 4)));
    const stretches: SpectralStretch[] = [];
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
