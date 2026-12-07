/** OKLab (Ottosson 2020) and encoded sRGB (IEC 61966-2-1), and CSS Color 4's gamut mapping: the colour maths of the waveform's tints, as audio.js's tint.js has it. Pure. */

/** A colour as red, green, blue and alpha, each from 0 to 1, in encoded sRGB: as `gl-waveform` takes a colour. */
export type Rgba = readonly [number, number, number, number];

/** Encoded sRGB to linear. */
export const decode = (value: number) =>
  value <= 0.040_45 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;

const encode = (value: number) => {
  const held = Math.max(0, Math.min(1, value));
  return held <= 0.003_130_8 ? 12.92 * held : 1.055 * held ** (1 / 2.4) - 0.055;
};

/** Linear sRGB to OKLab, `[L, a, b]`. */
export function oklab([red, green, blue]: readonly number[]) {
  const r = red ?? 0;
  const g = green ?? 0;
  const b = blue ?? 0;
  const l = Math.cbrt(
    0.412_221_470_8 * r + 0.536_332_536_3 * g + 0.051_445_992_9 * b
  );
  const m = Math.cbrt(
    0.211_903_498_2 * r + 0.680_699_545_1 * g + 0.107_396_956_6 * b
  );
  const s = Math.cbrt(
    0.088_302_461_9 * r + 0.281_718_837_6 * g + 0.629_978_700_5 * b
  );
  return [
    0.210_454_255_3 * l + 0.793_617_785 * m - 0.004_072_046_8 * s,
    1.977_998_495_1 * l - 2.428_592_205 * m + 0.450_593_709_9 * s,
    0.025_904_037_1 * l + 0.782_771_766_2 * m - 0.808_675_766 * s,
  ] as const;
}

/** OKLab to encoded sRGB, `[r, g, b]` from 0 to 1, clipped. */
export function srgb([ok, a, b]: readonly number[]) {
  const L = ok ?? 0;
  const A = a ?? 0;
  const B = b ?? 0;
  const l = (L + 0.396_337_777_4 * A + 0.215_803_757_3 * B) ** 3;
  const m = (L - 0.105_561_345_8 * A - 0.063_854_172_8 * B) ** 3;
  const s = (L - 0.089_484_177_5 * A - 1.291_485_548 * B) ** 3;
  return [
    encode(4.076_741_662_1 * l - 3.307_711_591_3 * m + 0.230_969_929_2 * s),
    encode(-1.268_438_004_6 * l + 2.609_757_401_1 * m - 0.341_319_396_5 * s),
    encode(-0.004_196_086_3 * l - 0.703_418_614_7 * m + 1.707_614_701 * s),
  ] as const;
}

/** An encoded sRGB colour's OKLab lightness. */
export const lightness = ([red, green, blue]: readonly number[]) =>
  oklab([red ?? 0, green ?? 0, blue ?? 0].map(decode))[0];

/** A just noticeable difference in OKLab. */
const JND = 0.02;

/** OKLab lightness `L`, chroma `C` and hue `h` (radians) as encoded sRGB: chroma given up till sRGB holds it, lightness and hue kept (CSS Color 4, 13.2.2). */
export function inGamut(L: number, C: number, h: number) {
  const at = (chroma: number) =>
    [L, chroma * Math.cos(h), chroma * Math.sin(h)] as const;
  const off = (chroma: number) => {
    const want = at(chroma);
    const got = oklab(srgb(want).map(decode));
    return Math.hypot(want[0] - got[0], want[1] - got[1], want[2] - got[2]);
  };
  if (off(C) <= JND) {
    return srgb(at(C));
  }
  let low = 0;
  let high = C;
  while (high - low > 1e-4) {
    const middle = (low + high) / 2;
    if (off(middle) > JND) {
      high = middle;
    } else {
      low = middle;
    }
  }
  return srgb(at(low));
}
