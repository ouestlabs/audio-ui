/** How a spectrogram is drawn, as audio.js's look (config.js LOOK): its colours, the gamma bending them, the dB from the loudest to the floor, the FFT size and how a column draws its frames. Pure. */

import { COLORMAPS, type WaveformColormap } from "./colormaps";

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

/** Why a look cannot be worn, or `null`: a key unknown or a value out of its list. */
export function lookRefused(look: Partial<WaveformSpectrogramLook>) {
  for (const [key, value] of Object.entries(look)) {
    const values = SPECTROGRAM_LOOKS[key as keyof WaveformSpectrogramLook] as
      | readonly unknown[]
      | undefined;
    if (!values) {
      return `No look key "${key}". Keys: ${Object.keys(SPECTROGRAM_LOOKS).join(", ")}.`;
    }
    if (!values.includes(value)) {
      return `No ${key} ${String(value)}. Values: ${values.map(String).join(", ")}.`;
    }
  }
  return null;
}

/** Two looks the same. */
export const sameLook = (
  a: WaveformSpectrogramLook,
  b: WaveformSpectrogramLook
) =>
  (Object.keys(SPECTROGRAM_LOOK) as (keyof WaveformSpectrogramLook)[]).every(
    (key) => a[key] === b[key]
  );
