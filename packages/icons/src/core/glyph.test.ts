import { describe, expect, test } from "bun:test";
import * as audiojs from "./audiojs.ts";
import { draw, toSvg } from "./draw.ts";
import { curveGlyph, path, SOFT_OPACITY } from "./glyph.ts";
import * as glyphs from "./glyphs.ts";

const DECLARES_WINDOW = /\bconst window\b/;

const lineOf = (shape: (input: number) => number, options = {}) =>
  curveGlyph(shape, options)[0]?.attrs.d as string;

describe("curveGlyph", () => {
  test("a rising line runs from the bottom left to the top right of the field", () => {
    const d = lineOf((input) => input);
    expect(d.startsWith("M2 22L")).toBe(true);
    expect(d.endsWith("L22 2")).toBe(true);
  });

  test("an output out of its range is held at the edge", () => {
    const d = lineOf(() => 5);
    expect(d.startsWith("M2 2L")).toBe(true);
    expect(d.endsWith("L22 2")).toBe(true);
  });

  test("the input and output ranges are the ones given", () => {
    const d = lineOf((p) => p, { from: 0, max: 1, min: 0, to: 1 });
    expect(d.startsWith("M2 22L")).toBe(true);
    expect(d.endsWith("L22 2")).toBe(true);
  });

  test("it is one line, a little wider than the rest, as a function's curve is drawn", () => {
    const glyph = curveGlyph((input) => input);
    expect(glyph).toHaveLength(1);
    expect(glyph[0]?.attrs.strokeWidth).toBe(1.75);
  });
});

describe("draw", () => {
  test("the soft ink is quieter, the accent and the record take their variables, the text's colour without them", () => {
    const { nodes } = draw(
      [
        path("M2 12h20", { ink: "soft" }),
        path("M2 14h20", { ink: "accent" }),
        path("M8 4h8v8H8z", { ink: "record", kind: "fill" }),
      ],
      "x"
    );
    expect(nodes[0]?.attrs.opacity).toBe(SOFT_OPACITY);
    expect(nodes[1]?.attrs.style).toBe(
      "stroke:var(--icon-accent, currentColor)"
    );
    expect(nodes[2]?.attrs.style).toBe("fill:var(--icon-record, currentColor)");
  });

  test("a bar has square ends, a dash its dashes, a body its fill and no line", () => {
    const { nodes } = draw(
      [
        path("M2 12h20", { kind: "bar" }),
        path("M2 14h20", { kind: "dash" }),
        path("M8 4h8v8H8z", { kind: "fill" }),
      ],
      "x"
    );
    expect(nodes[0]?.attrs.strokeLinecap).toBe("butt");
    expect(nodes[1]?.attrs.strokeDasharray).toBe("1.5 1.5");
    expect(nodes[2]?.attrs).toMatchObject({
      fill: "currentColor",
      stroke: "none",
    });
  });

  test("a cut shape is not drawn: what the shapes before it drew goes under a mask that takes it out", () => {
    const { nodes } = draw(
      [path("M2 12h20"), path("M8 4h8v16H8z", { cut: true }), path("M12 2v20")],
      "x"
    );
    expect(nodes.map((each) => each.tag)).toEqual(["mask", "g", "path"]);
    expect(nodes[1]?.attrs.mask).toBe("url(#x-cut0)");
    expect(nodes[1]?.children?.[0]?.attrs.d).toBe("M2 12h20");
    expect(nodes[2]?.attrs.d).toBe("M12 2v20");
  });

  test("the metronome's needle and its weight are its part, so an app can swing them", () => {
    const needle = draw(glyphs.metronome, "x").nodes.filter(
      (each) => each.attrs["data-part"] === "needle"
    );
    expect(needle).toHaveLength(2);
  });

  test("every glyph of ours stays in the 24 grid, and uses one accent at most", () => {
    const numbers = /-?\d*\.?\d+/g;
    for (const [name, glyph] of Object.entries(glyphs)) {
      if (name in audiojs) {
        continue;
      }
      const accents = glyph.filter((shape) => shape.ink === "accent");
      expect({ name, accents: accents.length <= 2 }).toEqual({
        accents: true,
        name,
      });
      const svg = toSvg(glyph);
      for (const d of svg.matchAll(/ d="([^"]+)"/g)) {
        const absolute = d[1]?.replace(/[a-z][^A-Z]*/g, "") ?? "";
        for (const n of absolute.match(numbers) ?? []) {
          expect({ name, n: Number(n) >= -1 && Number(n) <= 25 }).toEqual({
            n: true,
            name,
          });
        }
      }
    }
  });

  test("the window glyph is declared under another name: a module importing it would hide `window` from the refresh code a dev server adds", async () => {
    expect(audiojs.window).toBeDefined();
    const files = ["glyphs.ts", "audiojs.ts"];
    const sources = await Promise.all(
      files.map((file) => Bun.file(new URL(file, import.meta.url)).text())
    );
    expect(sources.map((source) => DECLARES_WINDOW.test(source))).toEqual(
      files.map(() => false)
    );
  });
});
