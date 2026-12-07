/** The colormaps of the spectrogram's levels and the waveform's frequencies, one list as audio.js's tint.js has it (MAPS): grey, the screen's ink, then matplotlib's magma, inferno and viridis, and the colour of light. Pure. */

import { decode, inGamut, lightness, oklab, type Rgba, srgb } from "./oklab";

/** A named colormap: grey, the screen's ink, or one with stops. */
export type WaveformColormap =
  | "grey"
  | "inferno"
  | "magma"
  | "temperature"
  | "viridis";

/** A colormap with stops of its own: all but grey, which is made from the screen's ink (`inked`). */
export type WaveformStopColormap = Exclude<WaveformColormap, "grey">;

/** The colormaps, in audio.js's order: grey first. */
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

/** A colour as red, green and blue from 0 to 255. */
export type Rgb = readonly [number, number, number];

/** The lightness the waveform's colours take, so they read on a light screen as on a dark one. */
export const WAVE_LIGHTNESS = 0.78;

/** Kelvin's mireds (10⁶ / K) at a candle, daylight and a clear sky: the waveform's temperature from 100 Hz to 10 kHz. */
const WARM = 1e6 / 1800;
const WHITE = 1e6 / 6500;
const COOL = 1e6 / 16_000;

/** A temperature's colour at OKLab lightness `L`: the Planckian locus in CIE 1960 uv (Krystek 1985), to XYZ, to linear sRGB, its hue and chroma kept. */
export function kelvin(T: number, L = WAVE_LIGHTNESS): Rgba {
  const u =
    (0.860_117_757 + 1.541_182_54e-4 * T + 1.286_412_12e-7 * T * T) /
    (1 + 8.424_202_35e-4 * T + 7.081_451_63e-7 * T * T);
  const v =
    (0.317_398_726 + 4.228_062_45e-5 * T + 4.204_816_91e-8 * T * T) /
    (1 - 2.897_418_16e-5 * T + 1.614_560_53e-7 * T * T);
  const d = 2 * u - 8 * v + 4;
  const x = (3 * u) / d;
  const y = (2 * v) / d;
  const X = x / y;
  const Z = (1 - x - y) / y;
  const linear = [
    3.240_454_2 * X - 1.537_138_5 - 0.498_531_4 * Z,
    -0.969_266 * X + 1.876_010_8 + 0.041_556 * Z,
    0.055_643_4 * X - 0.204_025_9 + 1.057_225_2 * Z,
  ].map((channel) => Math.max(0, channel));
  const [, a, b] = oklab(linear);
  const [red, green, blue] = inGamut(L, Math.hypot(a, b), Math.atan2(b, a));
  return [red, green, blue, 1];
}

/** A frequency's place, 0 to 1, as a colour temperature at lightness `L`: 100 Hz a candle's 1,800 K, 1 kHz daylight's 6,500 K, 10 kHz a clear sky's 16,000 K, even in mireds either side of white. */
export const temperature = (u: number, L = WAVE_LIGHTNESS) =>
  kelvin(
    1e6 /
      (u < 0.5
        ? WARM + (WHITE - WARM) * 2 * u
        : WHITE + (COOL - WHITE) * (2 * u - 1)),
    L
  );

const toRgb = ([red, green, blue]: Rgba): Rgb => [
  Math.round(red * 255),
  Math.round(green * 255),
  Math.round(blue * 255),
];

/** Each colormap's stops, evenly spaced from its floor to its top: matplotlib's read at 33 of their 256 entries (audio.js takes 9), and temperature's 9, from a coal's 1,000 K to a clear sky's 16,000 K even in mireds, its lightness rising evenly from 0.1 to 0.98. */
export const COLORMAP_STOPS: Record<WaveformStopColormap, readonly Rgb[]> = {
  magma: [
    [0, 0, 4],
    [3, 3, 18],
    [10, 8, 34],
    [19, 13, 52],
    [29, 17, 71],
    [41, 17, 90],
    [54, 16, 107],
    [68, 15, 118],
    [81, 18, 124],
    [93, 23, 127],
    [106, 28, 129],
    [118, 33, 129],
    [131, 38, 129],
    [144, 42, 129],
    [156, 46, 127],
    [170, 51, 125],
    [183, 55, 121],
    [194, 59, 117],
    [207, 64, 112],
    [219, 71, 106],
    [229, 80, 100],
    [238, 91, 94],
    [244, 105, 92],
    [249, 120, 93],
    [251, 135, 97],
    [253, 150, 104],
    [254, 165, 113],
    [254, 180, 123],
    [254, 194, 135],
    [254, 209, 148],
    [253, 224, 161],
    [252, 238, 176],
    [252, 253, 191],
  ],
  inferno: [
    [0, 0, 4],
    [4, 3, 18],
    [11, 7, 36],
    [21, 11, 55],
    [33, 12, 74],
    [47, 10, 91],
    [61, 9, 101],
    [74, 12, 107],
    [87, 16, 110],
    [100, 21, 110],
    [113, 25, 110],
    [125, 30, 109],
    [138, 34, 106],
    [151, 39, 102],
    [163, 44, 97],
    [176, 49, 91],
    [188, 55, 84],
    [198, 61, 77],
    [208, 69, 69],
    [218, 78, 60],
    [227, 89, 51],
    [235, 100, 41],
    [241, 113, 31],
    [246, 126, 20],
    [249, 140, 10],
    [251, 155, 6],
    [252, 170, 15],
    [251, 186, 31],
    [249, 201, 50],
    [245, 217, 73],
    [242, 232, 101],
    [243, 245, 134],
    [252, 255, 164],
  ],
  viridis: [
    [68, 1, 84],
    [71, 13, 96],
    [72, 24, 106],
    [72, 35, 116],
    [71, 45, 123],
    [69, 55, 129],
    [66, 64, 134],
    [62, 73, 137],
    [59, 82, 139],
    [55, 91, 141],
    [51, 99, 141],
    [47, 107, 142],
    [44, 114, 142],
    [41, 122, 142],
    [38, 130, 142],
    [35, 137, 142],
    [33, 145, 140],
    [31, 151, 139],
    [31, 159, 136],
    [33, 166, 133],
    [39, 173, 129],
    [49, 181, 123],
    [61, 188, 116],
    [76, 194, 108],
    [92, 200, 99],
    [110, 206, 88],
    [129, 211, 77],
    [149, 216, 64],
    [170, 220, 50],
    [192, 223, 37],
    [213, 226, 26],
    [234, 229, 26],
    [253, 231, 37],
  ],
  temperature: Array.from({ length: 9 }, (_, k) =>
    toRgb(kelvin(1e6 / (1000 + ((62.5 - 1000) * k) / 8), 0.1 + (0.88 * k) / 8))
  ),
};

/** The colour at `t` of a colormap, 0 its floor and 1 its top, between its stops; outside, the nearest end. */
export function colorAt(map: WaveformStopColormap, t: number): Rgb {
  const stops = COLORMAP_STOPS[map];
  const last = stops.length - 1;
  const at = Number.isFinite(t) ? Math.min(Math.max(t, 0), 1) * last : 0;
  const index = Math.min(Math.floor(at), last - 1);
  const share = at - index;
  const [r0, g0, b0] = stops[index] ?? [0, 0, 0];
  const [r1, g1, b1] = stops[index + 1] ?? [r0, g0, b0];
  const mix = (from: number, to: number) =>
    Math.round(from + (to - from) * share);
  return [mix(r0, r1), mix(g0, g1), mix(b0, b1)];
}

/** A colormap as CSS colours, its floor first. */
export const colormapCss = (map: WaveformStopColormap) =>
  COLORMAP_STOPS[map].map(
    ([red, green, blue]) => `rgb(${red} ${green} ${blue})`
  );

/** The spectrogram's colours as `gl-spectrogram` takes them: 17 stops of a colormap, each level's share bent by `gamma`; none for grey, whose levels are the screen's ink (`inked`). As audio.js's look.js paints them. */
export function paint(map: WaveformColormap, gamma = 1) {
  if (map === "grey") {
    return null;
  }
  return Array.from({ length: 17 }, (_, k) => {
    const [red, green, blue] = colorAt(map, (k / 16) ** gamma);
    return `rgb(${red} ${green} ${blue})`;
  });
}

/** A frequency's place in the half of a colormap that reads against `screen`: low at its middle, high at the end farther in lightness from the screen, as audio.js's waveform takes a map. */
export function colormap(
  map: WaveformStopColormap,
  screen: Rgba = [0, 0, 0, 1]
) {
  return halfOf(
    COLORMAP_STOPS[map].map(
      ([red, green, blue]) => [red / 255, green / 255, blue / 255, 1] as const
    ),
    screen
  );
}

/** The half of a ramp of `stops` that reads against `screen`, 0 its middle: each end over the screen, the farther in lightness its way. */
export function halfOf(stops: readonly Rgba[], screen: Rgba) {
  const ground = lightness(screen);
  const off = ([red, green, blue, alpha]: Rgba) =>
    Math.abs(
      lightness(
        [red, green, blue].map(
          (channel, index) =>
            channel * alpha + (screen[index] ?? 0) * (1 - alpha)
        )
      ) - ground
    );
  const first: Rgba = stops[0] ?? [0, 0, 0, 1];
  const way = off(stops.at(-1) ?? first) >= off(first) ? 1 : -1;
  return (u: number): Rgba => {
    const t = (0.5 + (way * u) / 2) * (stops.length - 1);
    const index = Math.min(stops.length - 2, Math.floor(t));
    const share = t - index;
    const low = stops[index] ?? first;
    const high = stops[index + 1] ?? low;
    return [0, 1, 2, 3].map(
      (channel) =>
        (low[channel] ?? 0) +
        ((high[channel] ?? 0) - (low[channel] ?? 0)) * share
    ) as unknown as Rgba;
  };
}

/** The spectrogram's levels in one ink, `n` stops as CSS colours: the ink at the coverage that steps OKLab lightness evenly from the far end of the screen (black under a light ink, white under a dark one) to the ink's, each step's share raised to `gamma`. As audio.js's grey. */
export function inked(ink: Rgba, n: number, gamma = 1) {
  const end = lightness(ink) > 0.5 ? 0 : 1;
  const over = (coverage: number) =>
    lightness([ink[0], ink[1], ink[2]].map((v) => end + coverage * (v - end)));
  const from = over(0);
  const to = over(1);
  const rgb = [ink[0], ink[1], ink[2]]
    .map((v) => Math.round(v * 255))
    .join(" ");
  return Array.from({ length: n }, (_, k) => {
    const want = from + (k / Math.max(n - 1, 1)) ** gamma * (to - from);
    let low = 0;
    let high = 1;
    for (let step = 0; step < 40; step += 1) {
      const middle = (low + high) / 2;
      if ((over(middle) - want) * Math.sign(to - from) < 0) {
        low = middle;
      } else {
        high = middle;
      }
    }
    return `rgb(${rgb} / ${(((low + high) / 2) * ink[3]).toFixed(4)})`;
  });
}

/** Channel `index` of `count` in one lane: its own hue at lightness `L`, opposite for a pair, evenly round for more, a little clear so where they cross both show. */
export function hue(index: number, count: number, L = WAVE_LIGHTNESS): Rgba {
  const angle = ((50 + (360 * index) / Math.max(count, 1)) * Math.PI) / 180;
  return [...srgb([L, 0.1 * Math.cos(angle), 0.1 * Math.sin(angle)]), 0.75];
}

/** Encoded sRGB to OKLab, for a test or a swatch. */
export const oklabOf = ([red, green, blue]: Rgba) =>
  oklab([red, green, blue].map(decode));
