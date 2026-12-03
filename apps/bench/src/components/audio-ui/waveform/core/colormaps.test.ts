import { describe, expect, it } from "bun:test";
import { COLORMAP_STOPS, COLORMAPS, colorAt, colormapCss } from "./colormaps";

describe("the colormaps", () => {
  it("are matplotlib's, from its tables' first and last entries", () => {
    expect(colorAt("viridis", 0)).toStrictEqual([68, 1, 84]);
    expect(colorAt("viridis", 1)).toStrictEqual([253, 231, 37]);
    expect(colorAt("magma", 1)).toStrictEqual([252, 253, 191]);
    expect(colorAt("inferno", 1)).toStrictEqual([252, 255, 164]);
    expect(colorAt("plasma", 0)).toStrictEqual([13, 8, 135]);
    expect(colorAt("turbo", 0)).toStrictEqual([48, 18, 59]);
  });

  it("goes between its stops, and holds its ends outside them", () => {
    expect(colorAt("grey", 0.5)).toStrictEqual([128, 128, 128]);
    expect(colorAt("grey", -1)).toStrictEqual([0, 0, 0]);
    expect(colorAt("grey", 2)).toStrictEqual([255, 255, 255]);
    expect(colorAt("grey", Number.NaN)).toStrictEqual([0, 0, 0]);
    for (const map of COLORMAPS) {
      const stops = COLORMAP_STOPS[map];
      expect(colorAt(map, 1 / (stops.length - 1))).toStrictEqual(
        stops[1] as never
      );
    }
  });

  it("is written as CSS colours for the spectrogram, its floor first", () => {
    const css = colormapCss("viridis");
    expect(css).toHaveLength(33);
    expect(css[0]).toBe("rgb(68 1 84)");
    expect(colormapCss("grey")).toStrictEqual([
      "rgb(0 0 0)",
      "rgb(255 255 255)",
    ]);
  });
});
