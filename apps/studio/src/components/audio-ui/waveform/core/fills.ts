/** How the wave is filled, as audio.js's view draws it over `gl-waveform`: three densities, the RMS band, or one solid shade. Pure. */

/** A fill: `gl-waveform`'s generalized normal at β 2 (density), 1 (cloud) or 4 (body), its RMS band, or the peaks alone in one shade (flat). */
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

/** What each fill sets on `gl-waveform`: its `density`, and its `rms`, `null` for its own band and `false` for none. As audio.js's render.js sets them. */
export const FILL_OPTIONS: Record<
  WaveformFill,
  { density: "flat" | "gaussian" | "laplace" | false; rms: false | null }
> = {
  body: { density: "flat", rms: false },
  cloud: { density: "laplace", rms: false },
  density: { density: "gaussian", rms: false },
  flat: { density: false, rms: false },
  rms: { density: false, rms: null },
};

/** The generalized normal of unit variance, `[β, α]`, of each density: `gl-waveform`'s own (Nadarajah 2005). */
const DENSITIES = {
  body: [4, 1.720_079_974_649_039],
  cloud: [1, Math.SQRT1_2],
  density: [2, Math.SQRT2],
} as const;

/** What a pixel column of the wave holds: its extremes and its RMS, as `gl-waveform`'s `pick` gives them. */
export interface WaveformColumn {
  max: number;
  min: number;
  rms: number;
}

/** How much `fill` shades `level` in `column`, from 0 to 1, for a swatch or a picture drawn without the GPU: nothing past its extremes; the RMS band its core; flat all of it. */
export function fillShade(
  fill: WaveformFill,
  level: number,
  column: WaveformColumn
) {
  if (level < column.min || level > column.max) {
    return 0;
  }
  if (fill === "flat") {
    return 1;
  }
  if (fill === "rms") {
    return Math.abs(level) <= column.rms ? 1 : 0;
  }
  if (!(column.rms > 0)) {
    return level === 0 ? 1 : 0;
  }
  const [beta, alpha] = DENSITIES[fill];
  return Math.exp(-((Math.abs(level) / (alpha * column.rms)) ** beta));
}
