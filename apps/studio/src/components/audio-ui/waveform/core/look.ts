/** How a wave and a spectrogram are drawn, as audio.js's looks (config.js WAVE and LOOK). Pure. */

import { COLORMAPS, type WaveformColormap } from "./colormaps";
import { DEFAULT_FILL, FILLS, type WaveformFill } from "./fills";
import type { WaveformGrid } from "./ruler";
import { SPECTRAL_COLORS, type WaveformSpectralColor } from "./spectral-color";
import { type WaveformWeighting, WEIGHTINGS } from "./weighting";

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

/** Where a sound's channels are: a row each, or all in one, each in its own hue. */
export type WaveformLanes = "one" | "split";

/** A wave's look. */
export interface WaveformWaveLook {
  /** How it takes its colour from what it holds in frequency: `none`, the text colour. */
  color: WaveformSpectralColor;
  fill: WaveformFill;
  /** A row for each channel, or all of them in one, over each other; tracks keep a row each. */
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
