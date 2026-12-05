import { describe, expect, test } from "bun:test";
import { draw } from "./draw.ts";
import { curveGlyph, path, SOFT_OPACITY, WEIGHTS } from "./glyph.ts";
import * as glyphs from "./glyphs.ts";

const lineOf = (shape: (input: number) => number, options = {}) =>
  curveGlyph(shape, options).find((item) => !item.backdrop)?.attrs.d as string;

describe("curveGlyph", () => {
  test("a rising line runs from the bottom left to the top right of the grid, inside its margin", () => {
    const d = lineOf((input) => input);
    expect(d.startsWith("M3 21L")).toBe(true);
    expect(d.endsWith("L21 3")).toBe(true);
  });

  test("an output out of its range is held at the edge", () => {
    const d = lineOf(() => 5);
    expect(d.startsWith("M3 3L")).toBe(true);
    expect(d.endsWith("L21 3")).toBe(true);
  });

  test("the input and output ranges are the ones given", () => {
    const d = lineOf((p) => p, { from: 0, max: 1, min: 0, to: 1 });
    expect(d.startsWith("M3 21L")).toBe(true);
    expect(d.endsWith("L21 3")).toBe(true);
  });

  test("it has a tint under it in duotone, and is a bold line in fill", () => {
    const glyph = curveGlyph((input) => input);
    expect(draw(glyph, "duotone", "x").nodes).toHaveLength(2);
    expect(draw(glyph, "fill", "x").strokeWidth).toBe(2.25);
  });
});

describe("draw", () => {
  test("a soft shape is drawn in the quieter ink", () => {
    const { nodes } = draw([path("M2 12h20", { soft: true })], "regular", "x");
    expect(nodes[0]?.attrs.opacity).toBe(SOFT_OPACITY);
  });

  test("a cut shape is not drawn: what the shapes before it drew goes under a mask that takes it out", () => {
    const { nodes } = draw(
      [path("M2 12h20"), path("M8 4h8v16H8z", { cut: true }), path("M12 2v20")],
      "regular",
      "x"
    );
    expect(nodes.map((each) => each.tag)).toEqual(["mask", "g", "path"]);
    expect(nodes[1]?.attrs.mask).toBe("url(#x-cut0)");
    expect(nodes[1]?.children?.[0]?.attrs.d).toBe("M2 12h20");
    expect(nodes[2]?.attrs.d).toBe("M12 2v20");
  });

  test("the metronome's needle is a part of its own in every weight, so an app can swing it", () => {
    for (const weight of WEIGHTS) {
      const needles = draw(glyphs.metronome, weight, "x").nodes.filter(
        (each) => each.attrs["data-part"] === "needle"
      );
      expect(needles).toHaveLength(1);
    }
  });
});
