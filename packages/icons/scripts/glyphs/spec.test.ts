// Every glyph keeps the set's rules (style-spec.json), measured by spec.ts.
import { describe, expect, test } from "bun:test";
import { catalog } from "../../src/core/catalog.ts";
import type { Glyph } from "../../src/core/glyph.ts";
import * as glyphs from "../../src/core/glyphs.ts";
import { problems } from "./spec.ts";

const byName = glyphs as Record<string, Glyph>;

describe("the spec", () => {
  for (const { category, glyph } of catalog) {
    test(`${glyph} keeps every rule`, () => {
      expect({
        glyph,
        problems: problems(byName[glyph] ?? [], glyph, category),
      }).toEqual({
        glyph,
        problems: [],
      });
    });
  }
});
