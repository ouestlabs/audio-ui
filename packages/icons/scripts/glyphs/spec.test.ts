// Every glyph keeps the set's rules (style-spec.json), measured by spec.ts. The glyphs drawn before the spec and not
// redrawn yet are listed in PENDING: the list only shrinks, since a glyph that keeps every rule must leave it.
import { describe, expect, test } from "bun:test";
import { catalog } from "../../src/core/catalog.ts";
import type { Glyph } from "../../src/core/glyph.ts";
import * as glyphs from "../../src/core/glyphs.ts";
import { problems } from "./spec.ts";

/** Glyphs not redrawn to the spec yet. */
const PENDING = new Set([
  "amp",
  "audiograph",
  "audiotype",
  "auditory",
  "automationarm",
  "aweighting",
  "beat",
  "chain",
  "contrast",
  "countin",
  "decode",
  "delay",
  "dial",
  "effect",
  "filter",
  "grid",
  "lock",
  "losslesscheck",
  "loudness",
  "magnet",
  "measure",
  "metronome",
  "midinotes",
  "more",
  "normalize",
  "notekeys",
  "overlap",
  "pad",
  "patchbay",
  "piano",
  "plugin",
  "punchin",
  "punchout",
  "recorder",
  "restore",
  "reverb",
  "shift",
  "sparkle",
  "spatial",
  "speaker",
  "spectral",
  "spectrogram",
  "spectrum",
  "stft",
  "stretch",
  "tape",
  "test",
  "transcribe",
  "tuner",
  "vinyl",
  "voice",
  "waterfall",
  "wavefont",
  "waveform",
]);

const byName = glyphs as Record<string, Glyph>;

describe("the spec", () => {
  for (const { glyph } of catalog) {
    const pending = PENDING.has(glyph);
    test(`${glyph} ${pending ? "is still to redraw" : "keeps every rule"}`, () => {
      const found = problems(byName[glyph] ?? [], glyph);
      if (pending) {
        expect({ glyph, pending: found.length > 0 }).toEqual({
          glyph,
          pending: true,
        });
      } else {
        expect({ glyph, problems: found }).toEqual({ glyph, problems: [] });
      }
    });
  }
});
