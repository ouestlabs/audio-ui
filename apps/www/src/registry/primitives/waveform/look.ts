/** How a wave and a spectrogram are drawn, as audio.js's looks (config.js WAVE and LOOK). Pure. */

import type { WaveformGrid } from "./ruler";

/** A named colormap: grey, the screen's ink, or one with stops. */
export type WaveformColormap =
  | "grey"
  | "inferno"
  | "magma"
  | "temperature"
  | "viridis";

/** The colormaps of the spectrogram's levels and the wave's frequencies, in audio.js's order: grey first. */
export const COLORMAPS: readonly WaveformColormap[] = [
  "grey",
  "magma",
  "inferno",
  "viridis",
  "temperature",
];

/** What each colormap is, for a setting's hint, in audio.js's words. */
export const COLORMAP_HINTS: Record<WaveformColormap, string> = {
  grey: "The screen's ink, the page through it",
  inferno: "Matplotlib's inferno",
  magma: "Matplotlib's magma",
  temperature:
    "The colour of light: a coal's red, a candle's orange, daylight's white, a clear sky's blue",
  viridis: "Matplotlib's viridis",
};

/** How the wave is filled: three densities, the RMS band, or the peaks alone in one shade (flat). */
export type WaveformFill = "body" | "cloud" | "density" | "flat" | "rms";

/** The fills, in audio.js's order. */
export const FILLS: readonly WaveformFill[] = [
  "density",
  "cloud",
  "body",
  "rms",
  "flat",
];

/** The fill audio.js starts with. */
export const DEFAULT_FILL: WaveformFill = "density";

/** Each fill's name and what it does, in audio.js's words, for a setting. */
export const FILL_HINTS: Record<WaveformFill, readonly [string, string]> = {
  body: ["Body", "One shade to about its RMS, soft past it"],
  cloud: [
    "Cloud",
    "A soft cloud, bright at the axis, fading early: as speech spreads (Gazor & Zhang 2003)",
  ],
  density: ["Density", "Brighter where the sound is most often: a full body"],
  flat: ["Flat", "One solid shade, peak to peak"],
  rms: ["RMS", "A lighter core as loud as its RMS"],
};

/** How the wave takes its colour: one colour, its bands as red, green and blue, each band its own layer, where its spectrum centres, or its loudest frequency greyed as it is noisy. */
export type WaveformSpectralColor =
  | "bands"
  | "centroid"
  | "dominant"
  | "layers"
  | "none";

/** The ways, in audio.js's order: one colour first. */
export const SPECTRAL_COLORS: readonly WaveformSpectralColor[] = [
  "none",
  "bands",
  "layers",
  "centroid",
  "dominant",
];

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

/** How a column draws its frames: each frame's spectrum as it is, each bin's energy where its phase puts it, or long frames for the lows and short ones for the highs. */
export type WaveformSpectrogramMethod = "bands" | "frames" | "reassigned";

/** A spectrogram's look. */
export interface WaveformSpectrogramLook {
  /** dB from the loudest down to the floor. */
  depth: number;
  /** A level's share of the range raised to it: under 1 the quiet parts show brighter. */
  gamma: number;
  /** Its colours: grey, the screen's ink, or a colormap. */
  map: WaveformColormap;
  method: WaveformSpectrogramMethod;
  /** The FFT size; `null` fits the view, 40 ms and more on a zoomed band. */
  size: number | null;
}

/** audio.js's look, the default. */
export const SPECTROGRAM_LOOK: WaveformSpectrogramLook = {
  depth: 80,
  gamma: 1,
  map: "grey",
  method: "reassigned",
  size: null,
};

/** The values each key takes, in audio.js's order. */
export const SPECTROGRAM_LOOKS = {
  depth: [60, 80, 100, 120],
  gamma: [0.5, 0.75, 1, 1.5],
  map: COLORMAPS,
  method: ["frames", "reassigned", "bands"],
  size: [null, 1024, 2048, 4096],
} as const satisfies {
  [Key in keyof WaveformSpectrogramLook]: readonly WaveformSpectrogramLook[Key][];
};

/** A look whole: the keys given over the default. */
export const lookOf = (
  look?: Partial<WaveformSpectrogramLook> | null
): WaveformSpectrogramLook => ({ ...SPECTROGRAM_LOOK, ...look });

/** Where a sound's channels are, in every view: a row each, or all in one, each in its own hue in the wave, as their mix in the spectrogram. */
export type WaveformLanes = "one" | "split";

/** A wave's look. */
export interface WaveformWaveLook {
  /** How it takes its colour from what it holds in frequency: `none`, the text colour. */
  color: WaveformSpectralColor;
  fill: WaveformFill;
  /** A row for each channel, or all of them in one, in every view: over each other in the wave, as their mix in the spectrogram, the notes once. Tracks keep a row each. */
  lanes: WaveformLanes;
  /** The colormap `layers`, `centroid` and `dominant` colour it in, low to high. */
  map: WaveformColormap;
  /** Zoomed out, its levels as they are heard: `k` as loud as it sounds, `a` as a sound level meter weighs it; zoomed in, its samples. */
  weighting: WaveformWeighting;
}

/** audio.js's look of a wave, the default. */
export const WAVE_LOOK: WaveformWaveLook = {
  color: "none",
  fill: DEFAULT_FILL,
  lanes: "split",
  map: "temperature",
  weighting: "none",
};

/** The values each key of a wave's look takes, in audio.js's order. */
export const WAVE_LOOKS = {
  color: SPECTRAL_COLORS,
  fill: FILLS,
  lanes: ["split", "one"],
  map: COLORMAPS,
  weighting: WEIGHTINGS,
} as const satisfies {
  [Key in keyof WaveformWaveLook]: readonly WaveformWaveLook[Key][];
};

/** A wave's look whole: the keys given over the default. */
export const waveLookOf = (
  look?: Partial<WaveformWaveLook> | null
): WaveformWaveLook => ({ ...WAVE_LOOK, ...look });

/** What stands around the sound: its ruler, its grid, its edges, its clipping. */
export interface WaveformFrameLook {
  /** Whether what is at full scale or past it is marked. */
  clipping: "marked" | "none";
  /** An edge of the window the sound runs on past: the sound fades out there, or stops. */
  edges: "cut" | "faded";
  /** The lines behind the sound: at the rulers' marks, as squared paper, or none. */
  grid: WaveformGrid;
  /** How the time ruler marks time: ticks and their times, ticks alone, or nothing; it is pressed and dragged all the same. */
  ruler: "labels" | "none" | "ticks";
}

/** audio.js's frame, the default. */
export const FRAME_LOOK: WaveformFrameLook = {
  clipping: "marked",
  edges: "faded",
  grid: "lines",
  ruler: "labels",
};

/** The values each key of a frame takes, in audio.js's order. */
export const FRAME_LOOKS = {
  clipping: ["marked", "none"],
  edges: ["faded", "cut"],
  grid: ["lines", "paper", "none"],
  ruler: ["labels", "ticks", "none"],
} as const satisfies {
  [Key in keyof WaveformFrameLook]: readonly WaveformFrameLook[Key][];
};

/** A frame whole: the keys given over the default. */
export const frameLookOf = (
  look?: Partial<WaveformFrameLook> | null
): WaveformFrameLook => ({ ...FRAME_LOOK, ...look });

/** Why a look cannot be worn, or `null`: a key unknown or a value out of its list, among `looks`. */
export function lookRefused(
  look: object,
  looks: Readonly<Record<string, readonly unknown[]>> = SPECTROGRAM_LOOKS
) {
  for (const [key, value] of Object.entries(look)) {
    const values = Object.hasOwn(looks, key) ? looks[key] : undefined;
    if (!values) {
      return `No look key "${key}". Keys: ${Object.keys(looks).join(", ")}.`;
    }
    if (!values.includes(value)) {
      return `No ${key} ${String(value)}. Values: ${values.map(String).join(", ")}.`;
    }
  }
  return null;
}

/** Two looks the same. */
export const sameLook = <Look extends object>(a: Look, b: Look) =>
  (Object.keys(a) as (keyof Look)[]).every((key) => a[key] === b[key]);

/** What the rows of a waveform show: the sound's shape, its frequencies over time, or a voice's notes on a piano's keys. */
export type WaveformViewKind = "notes" | "spectrogram" | "wave";
