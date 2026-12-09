import { describe, expect, it } from "bun:test";
import {
  COLORMAP_STOPS,
  colorAt,
  colormap,
  colormapCss,
  hue,
  inked,
  kelvin,
  oklabOf,
  paint,
  temperature,
} from "@/registry/lib/webgl/editor/colormaps.ts";
import { COLORMAPS } from "@/registry/primitives/waveform/look.ts";

describe("the colormaps", () => {
  it("are audio.js's list, grey first", () => {
    expect(COLORMAPS).toStrictEqual([
      "grey",
      "magma",
      "inferno",
      "viridis",
      "temperature",
    ]);
  });

  it("are matplotlib's, from its tables' first and last entries", () => {
    expect(colorAt("viridis", 0)).toStrictEqual([68, 1, 84]);
    expect(colorAt("viridis", 1)).toStrictEqual([253, 231, 37]);
    expect(colorAt("magma", 1)).toStrictEqual([252, 253, 191]);
    expect(colorAt("inferno", 1)).toStrictEqual([252, 255, 164]);
    expect(colorAt("magma", -1)).toStrictEqual([0, 0, 4]);
    expect(colormapCss("viridis")[0]).toBe("rgb(68 1 84)");
  });

  it("makes the colour of light dark and red to pale and blue", () => {
    const stops = COLORMAP_STOPS.temperature;
    expect(stops).toHaveLength(9);
    const [first, last] = [stops[0], stops.at(-1)];
    expect((first?.[0] ?? 0) > (first?.[2] ?? 0)).toBe(true);
    expect((last?.[2] ?? 0) > (last?.[0] ?? 0)).toBe(true);
    expect(
      oklabOf([...(last ?? [0, 0, 0]).map((v) => v / 255), 1] as never)[0]
    ).toBeCloseTo(0.98, 1);
  });

  it("places 100 Hz warm, 1 kHz white and 10 kHz cool, at one lightness", () => {
    const [warm, white, cool] = [0, 0.5, 1].map((u) => temperature(u));
    expect((warm?.[0] ?? 0) > (warm?.[2] ?? 0)).toBe(true);
    expect((cool?.[2] ?? 0) > (cool?.[0] ?? 0)).toBe(true);
    for (const colour of [warm, white, cool]) {
      // Within a just noticeable difference, as the gamut mapping allows.
      expect(Math.abs(oklabOf(colour as never)[0] - 0.78)).toBeLessThanOrEqual(
        0.02
      );
    }
    expect(kelvin(6500)[3]).toBe(1);
  });

  it("paints 17 stops bent by a gamma, and none for grey", () => {
    expect(paint("grey")).toBeNull();
    const even = paint("magma");
    expect(even).toHaveLength(17);
    expect(even?.[0]).toBe("rgb(0 0 4)");
    expect(paint("magma", 2)?.[8]).toBe(
      `rgb(${colorAt("magma", 0.25).join(" ")})`
    );
  });

  it("takes the half of a map that reads against the screen", () => {
    const onDark = colormap("magma", [0, 0, 0, 1]);
    const onLight = colormap("magma", [1, 1, 1, 1]);
    expect(onDark(1)).toStrictEqual([252 / 255, 253 / 255, 191 / 255, 1]);
    expect(onLight(1)).toStrictEqual([0, 0, 4 / 255, 1]);
    expect(onDark(0)).toStrictEqual(onLight(0));
  });

  it("inks grey from the far end of the screen, and gives each channel its hue", () => {
    const white = inked([1, 1, 1, 1], 17);
    expect(white).toHaveLength(17);
    expect(white[0]).toBe("rgb(255 255 255 / 0.0000)");
    expect(white[16]).toBe("rgb(255 255 255 / 1.0000)");
    const [left, right] = [hue(0, 2), hue(1, 2)];
    expect(left[3]).toBe(0.75);
    expect(oklabOf(left)[1]).toBeCloseTo(-oklabOf(right)[1], 2);
  });
});
