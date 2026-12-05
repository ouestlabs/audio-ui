// Every glyph keeps the set's rules (style-spec.json), measured by spec.ts. The glyphs drawn before the spec and not
// redrawn yet are listed in PENDING: the list only shrinks, since a glyph that keeps every rule must leave it.
import { describe, expect, test } from "bun:test";
import { catalog } from "../../src/core/catalog.ts";
import type { Glyph } from "../../src/core/glyph.ts";
import * as glyphs from "../../src/core/glyphs.ts";
import { problems } from "./spec.ts";

/** Glyphs not redrawn to the spec yet. */
const PENDING = new Set([
  "addaudiotrack",
  "addlane",
  "addmiditrack",
  "amp",
  "arrowdown",
  "arrowup",
  "assert",
  "audiograph",
  "audiotomidi",
  "audiotype",
  "auditory",
  "automationarm",
  "aweighting",
  "bandpass",
  "beat",
  "bpm",
  "chain",
  "check",
  "chevron",
  "clean",
  "clip",
  "compressor",
  "contrast",
  "copy",
  "copytotrack",
  "countin",
  "crate",
  "cut",
  "decode",
  "delay",
  "denoise",
  "dial",
  "digitalfilter",
  "distortion",
  "duplicate",
  "effect",
  "envelope",
  "fade",
  "faders",
  "filter",
  "grid",
  "highpass",
  "highshelf",
  "join",
  "knob",
  "lock",
  "losslesscheck",
  "loudness",
  "lowpass",
  "lowshelf",
  "magnet",
  "measure",
  "meter",
  "metronome",
  "midinotes",
  "minus",
  "mir",
  "more",
  "mute",
  "nofades",
  "normalize",
  "notch",
  "notekeys",
  "overlap",
  "pad",
  "patchbay",
  "pcmconvert",
  "peak",
  "piano",
  "pitchtempo",
  "plot",
  "plugin",
  "plus",
  "punchin",
  "punchout",
  "recorder",
  "resample",
  "restore",
  "reverb",
  "reverse",
  "rewind",
  "saturate",
  "sawtooth",
  "scope",
  "shapes",
  "shift",
  "sine",
  "sinusoidal",
  "sparkle",
  "spatial",
  "speaker",
  "spectral",
  "spectrogram",
  "spectrum",
  "split",
  "square",
  "stems",
  "stft",
  "stretch",
  "tape",
  "test",
  "tone",
  "transcribe",
  "triangle",
  "triplets",
  "tune",
  "tuner",
  "vinyl",
  "voice",
  "waterfall",
  "wavefont",
  "waveform",
  "weighting",
  "windowfunction",
]);

const byName = glyphs as Record<string, Glyph>;

describe("the spec", () => {
  for (const { glyph } of catalog) {
    const pending = PENDING.has(glyph);
    test(`${glyph} ${pending ? "is still to redraw" : "keeps every rule"}`, () => {
      const found = problems(byName[glyph] ?? []);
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
