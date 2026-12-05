import { describe, expect, test } from "bun:test";
import { Window } from "happy-dom";
import { renderToString } from "vue/server-renderer";
import * as glyphs from "../core/glyphs.ts";
import { iconElement } from "./dom/index.ts";
import { iconVNode } from "./vue/index.ts";

const window = new Window();
globalThis.document = window.document as unknown as Document;

const NEEDLE = { needle: { class: "swing", "data-slot": "needle" } };

describe("the dom provider", () => {
  test("draws the glyph as an <svg>, its attributes as SVG spells them", () => {
    const svg = iconElement(glyphs.knob, {
      className: "size-4",
      weight: "fill",
    });
    expect(svg.getAttribute("class")).toBe("size-4");
    expect(svg.getAttribute("viewBox")).toBe("0 0 24 24");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.querySelector("mask")?.getAttribute("maskUnits")).toBe(
      "userSpaceOnUse"
    );
  });

  test("gives the parts a glyph names their attributes", () => {
    const needle = iconElement(glyphs.metronome, {
      parts: NEEDLE,
    }).querySelector('[data-part="needle"]');
    expect(needle?.getAttribute("class")).toBe("swing");
    expect(needle?.getAttribute("data-slot")).toBe("needle");
  });
});

describe("the vue provider", () => {
  test("renders the glyph and its parts", async () => {
    const markup = await renderToString(
      iconVNode(glyphs.metronome, { class: "size-4", parts: NEEDLE })
    );
    expect(markup).toContain('class="size-4"');
    expect(markup).toContain('stroke-width="1.5"');
    expect(markup).toContain('data-part="needle"');
    expect(markup).toContain('class="swing"');
  });

  test("keeps the attributes SVG spells in camel case", async () => {
    const markup = await renderToString(
      iconVNode(glyphs.knob, { weight: "fill" })
    );
    expect(markup).toContain('maskUnits="userSpaceOnUse"');
    expect(markup).toContain('stroke-width="1.5"');
  });
});
