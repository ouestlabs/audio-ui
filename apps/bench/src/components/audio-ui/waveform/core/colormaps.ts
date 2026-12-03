/** Colormaps for a spectrogram's levels and a wave coloured by frequency: matplotlib's, read at 33 even stops from their 256-entry tables (turbo is Google's, as matplotlib ships it). Pure. */

/** A named colormap, from its floor to its top. */
export type WaveformColormap =
  | "grey"
  | "inferno"
  | "magma"
  | "plasma"
  | "turbo"
  | "viridis";

/** The colormaps, in the order a setting lists them. */
export const COLORMAPS: readonly WaveformColormap[] = [
  "grey",
  "viridis",
  "magma",
  "inferno",
  "plasma",
  "turbo",
];

/** A colour as red, green and blue from 0 to 255. */
export type Rgb = readonly [number, number, number];

/** Each colormap's stops, evenly spaced from its floor to its top. */
export const COLORMAP_STOPS: Record<WaveformColormap, readonly Rgb[]> = {
  grey: [
    [0, 0, 0],
    [255, 255, 255],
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
  plasma: [
    [13, 8, 135],
    [34, 6, 144],
    [49, 5, 151],
    [63, 4, 156],
    [76, 2, 161],
    [89, 1, 165],
    [102, 0, 167],
    [114, 1, 168],
    [126, 3, 168],
    [138, 9, 165],
    [149, 17, 161],
    [160, 26, 156],
    [170, 35, 149],
    [179, 44, 142],
    [188, 53, 135],
    [196, 62, 127],
    [204, 71, 120],
    [210, 79, 113],
    [217, 88, 106],
    [223, 98, 99],
    [229, 107, 93],
    [235, 117, 86],
    [240, 127, 79],
    [244, 137, 72],
    [248, 148, 65],
    [251, 159, 58],
    [253, 171, 51],
    [254, 183, 45],
    [253, 195, 40],
    [252, 208, 37],
    [249, 221, 37],
    [245, 235, 39],
    [240, 249, 33],
  ],
  turbo: [
    [48, 18, 59],
    [57, 42, 115],
    [64, 64, 162],
    [68, 86, 199],
    [70, 107, 227],
    [70, 128, 246],
    [66, 148, 255],
    [55, 168, 250],
    [40, 188, 235],
    [28, 205, 216],
    [24, 221, 194],
    [31, 233, 175],
    [50, 242, 152],
    [78, 249, 125],
    [109, 254, 98],
    [139, 255, 75],
    [164, 252, 60],
    [183, 247, 53],
    [203, 237, 52],
    [221, 224, 55],
    [236, 209, 58],
    [247, 193, 58],
    [253, 174, 53],
    [254, 153, 44],
    [251, 129, 34],
    [245, 105, 24],
    [236, 83, 15],
    [225, 65, 9],
    [210, 49, 5],
    [193, 35, 2],
    [172, 23, 1],
    [149, 13, 1],
    [122, 4, 3],
  ],
};

/** The colour at `t` of a colormap, 0 its floor and 1 its top, between its stops; outside, the nearest end. */
export function colorAt(map: WaveformColormap, t: number): Rgb {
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

/** A colormap as CSS colours, its floor first: what `gl-spectrogram` takes as its `color`. */
export const colormapCss = (map: WaveformColormap) =>
  COLORMAP_STOPS[map].map(
    ([red, green, blue]) => `rgb(${red} ${green} ${blue})`
  );
