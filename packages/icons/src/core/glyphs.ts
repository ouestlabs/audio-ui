/**
 * The glyphs, in one style: a figure in the field 2 to 22 of the 24 grid, drawn in the ink, the soft ink and
 * at most one accent, each computed from what it draws (scripts/glyphs, the style of audio.js's module icons).
 * Written by `bun scripts/glyphs/build.ts`: change the pictures there, not this file.
 */
import { circle, type Glyph, path, rect } from "./glyph.ts";

/** A knob: its travel, the value it is set to, its body and its pointer. */
export const knob: Glyph = [
  /* @__PURE__ */ path("M5.64 19.62A9 9 0 1 1 18.36 19.62", { ink: "soft" }),
  /* @__PURE__ */ path("M5.64 19.62A9 9 0 0 1 18.36 6.9", {
    ink: "accent",
    width: 1.75,
  }),
  /* @__PURE__ */ circle(12, 13.25, 5),
  /* @__PURE__ */ path("M12 13.26L15.54 9.72"),
];

/** Faders: three slots, each level under its cap, the one being set lit. */
export const faders: Glyph = [
  /* @__PURE__ */ path("M5 3V21M12 3V21M19 3V21", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path("M5 14V21M12 8V21M19 11V21"),
  /* @__PURE__ */ rect(2.75, 12.75, 4.5, 2.5, 1, { kind: "fill" }),
  /* @__PURE__ */ rect(9.75, 6.75, 4.5, 2.5, 1, {
    ink: "accent",
    kind: "fill",
  }),
  /* @__PURE__ */ rect(16.75, 9.75, 4.5, 2.5, 1, { kind: "fill" }),
];

/** A fader: its scale, its slot, the level under its cap. */
export const fader: Glyph = [
  /* @__PURE__ */ path(
    "M5.81 3.94H7.81M5.81 7.94H7.81M5.81 11.94H7.81M5.81 15.94H7.81M5.81 19.94H7.81",
    { ink: "soft", width: 1.25 }
  ),
  /* @__PURE__ */ path("M14.81 2.94V20.94", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path("M14.81 10.94V20.94"),
  /* @__PURE__ */ rect(10.75, 8.75, 8, 3.5, 1, { ink: "accent", kind: "fill" }),
];

/** A pad that holds two values: its field, and the point set across and up. */
export const xyPad: Glyph = [
  /* @__PURE__ */ rect(2.75, 2.75, 18.5, 18.5, 2),
  /* @__PURE__ */ path("M15 3V21M3 9H21", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ circle(15, 9, 3, { cut: true }),
  /* @__PURE__ */ path("M15 9h0", { ink: "accent", width: 3.5 }),
];

/** A drum pad: its rim, and the rubber struck. */
export const pad: Glyph = [
  /* @__PURE__ */ rect(3.5, 3.5, 17, 17, 2),
  /* @__PURE__ */ rect(7.5, 7.5, 9, 9, 1, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ path("M17 7h0", { ink: "accent", width: 2.5 }),
];

/** A keyboard: its white keys, the black keys between them. */
export const piano: Glyph = [
  /* @__PURE__ */ path(
    "M2.5 6.25h3v11.5h-3zM6.5 6.25h3v11.5h-3zM14.5 6.25h3v11.5h-3zM18.5 6.25h3v11.5h-3z",
    { ink: "soft", kind: "fill" }
  ),
  /* @__PURE__ */ path("M10.5 6.25h3v11.5h-3z", {
    ink: "accent",
    kind: "fill",
  }),
  /* @__PURE__ */ path(
    "M4.8 6.25h2.4v6.75h-2.4zM8.8 6.25h2.4v6.75h-2.4zM16.8 6.25h2.4v6.75h-2.4z",
    { kind: "fill" }
  ),
];

/** A track's mute: its speaker, its sound struck out. */
export const mute: Glyph = [
  /* @__PURE__ */ path("M3.06 9H6.31V15H3.06ZM 6.31 9L11.31 4.5V19.5L6.31 15"),
  /* @__PURE__ */ path(
    "M14.49 8.82A4.5 4.5 0 0 1 14.49 15.18M17.32 5.99A8.5 8.5 0 0 1 17.32 18.01",
    { ink: "soft" }
  ),
  /* @__PURE__ */ path("M2.57 4.74L19.57 21.74L22.05 19.26L5.05 2.26 Z", {
    cut: true,
  }),
  /* @__PURE__ */ path("M3.81 3.5L20.81 20.5", { ink: "accent", width: 1.75 }),
];

/** A sound drawn whole: its peaks in the soft ink, its body inside them, lit (audio.js's). */
export const waveform: Glyph = [
  /* @__PURE__ */ path(
    "M2 10.65L2.5 10.24L3 8.32L3.5 7.99L4 7.36L4.5 7.48L5 5.87L5.5 4.3L6 6.71L6.5 7.08L7 7.47L7.5 6.91L8 9.28L8.5 9.85L9 10.3L9.5 10.47L10 9.71L10.5 9.71L11 9.71L11.5 7.63L12 8.5L12.5 7.49L13 7.58L13.5 7.81L14 8.34L14.5 8.15L15 9.52L15.5 9.9L16 9.88L16.5 8.71L17 7.91L17.5 6.57L18 5.74L18.5 4.47L19 4.7L19.5 4.53L20 7.16L20.5 8.7L21 9.39L21.5 10.15L22 10.7L22 13.82L21.5 14.31L21 15.02L20.5 15.65L20 17.06L19.5 19.49L19 19.32L18.5 19.54L18 18.37L17.5 17.62L17 16.37L16.5 15.64L16 14.56L15.5 14.55L15 14.9L14.5 16.16L14 15.98L13.5 16.47L13 16.68L12.5 16.76L12 15.84L11.5 16.64L11 14.72L10.5 14.72L10 14.72L9.5 14.02L9 14.18L8.5 14.6L8 15.12L7.5 17.29L7 16.78L6.5 17.14L6 17.48L5.5 19.7L5 18.26L4.5 16.77L4 16.89L3.5 16.31L3 15.99L2.5 14.23L2 13.86 Z",
    { ink: "soft", kind: "fill" }
  ),
  /* @__PURE__ */ path(
    "M2 11.5L2.5 11.27L3 10.97L3.5 10.63L4 10.28L4.5 9.97L5 9.74L5.5 9.64L6 9.69L6.5 9.86L7 10.14L7.5 10.48L8 10.82L8.5 11.1L9 11.3L9.5 11.39L10 11.37L10.5 11.22L11 10.99L11.5 10.7L12 10.42L12.5 10.22L13 10.15L13.5 10.23L14 10.42L14.5 10.7L15 10.98L15.5 11.16L16 11.21L16.5 11.04L17 10.69L17.5 10.21L18 9.74L18.5 9.44L19 9.41L19.5 9.68L20 10.16L20.5 10.7L21 11.18L21.5 11.53L22 11.74L22 12.86L21.5 13.05L21 13.37L20.5 13.81L20 14.31L19.5 14.75L19 15L18.5 14.97L18 14.69L17.5 14.26L17 13.82L16.5 13.49L16 13.35L15.5 13.38L15 13.55L14.5 13.81L14 14.06L13.5 14.25L13 14.32L12.5 14.25L12 14.06L11.5 13.81L11 13.54L10.5 13.32L10 13.2L9.5 13.17L9 13.26L8.5 13.44L8 13.71L7.5 14.01L7 14.32L6.5 14.58L6 14.74L5.5 14.78L5 14.69L4.5 14.48L4 14.2L3.5 13.88L3 13.56L2.5 13.29L2 13.08 Z",
    { ink: "accent", kind: "fill" }
  ),
];

/** A level meter: two channels against their scale, the peak held over one. */
export const meter: Glyph = [
  /* @__PURE__ */ rect(7.25, 3, 3.5, 18, 0, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(13.25, 3, 3.5, 18, 0, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(7.25, 10, 3.5, 11, 0, { kind: "fill" }),
  /* @__PURE__ */ rect(13.25, 13, 3.5, 8, 0, { kind: "fill" }),
  /* @__PURE__ */ path("M7.25 6.5H10.75", { ink: "accent", kind: "bar" }),
];

/** A dial gauge: its scale, its needle, the pivot. */
export const gauge: Glyph = [
  /* @__PURE__ */ path("M3.54 18.04A9 9 0 1 1 20.46 18.04", { ink: "soft" }),
  /* @__PURE__ */ path(
    "M3.54 18.04L5.66 17.27M4.63 9.8L6.47 11.09M12 5.96L12 8.21M19.37 9.8L17.53 11.09M20.46 18.04L18.34 17.27",
    { ink: "soft", width: 1.25 }
  ),
  /* @__PURE__ */ path("M12 14.96L16.93 8.66", { ink: "accent", width: 1.75 }),
  /* @__PURE__ */ circle(12, 15, 1.75, { kind: "fill" }),
];

/** A spectrum: the level at each frequency, the area under it. */
export const spectrum: Glyph = [
  /* @__PURE__ */ path(
    "M2 18.45L2.42 17.81L2.83 16.74L3.25 15.13L3.67 12.94L4.08 10.33L4.5 7.66L4.92 5.41L5.33 4.08L5.75 3.98L6.17 5.11L6.58 7.13L7 9.46L7.42 11.52L7.83 12.8L8.25 13.12L8.67 12.55L9.08 11.53L9.5 10.56L9.92 10.17L10.33 10.61L10.75 11.79L11.17 13.42L11.58 14.99L12 16.13L12.42 16.54L12.83 16.17L13.25 15.24L13.67 14.13L14.08 13.31L14.5 13.19L14.92 13.84L15.33 15.04L15.75 16.35L16.17 17.4L16.58 17.91L17 17.83L17.42 17.3L17.83 16.66L18.25 16.3L18.67 16.42L19.08 17.02L19.5 17.84L19.92 18.58L20.33 19.09L20.75 19.38L21.17 19.51L21.58 19.55L22 19.59V20.77H2 Z",
    { ink: "soft", kind: "fill" }
  ),
  /* @__PURE__ */ path(
    "M2 18.45L2.42 17.81L2.83 16.74L3.25 15.13L3.67 12.94L4.08 10.33L4.5 7.66L4.92 5.41L5.33 4.08L5.75 3.98L6.17 5.11L6.58 7.13L7 9.46L7.42 11.52L7.83 12.8L8.25 13.12L8.67 12.55L9.08 11.53L9.5 10.56L9.92 10.17L10.33 10.61L10.75 11.79L11.17 13.42L11.58 14.99L12 16.13L12.42 16.54L12.83 16.17L13.25 15.24L13.67 14.13L14.08 13.31L14.5 13.19L14.92 13.84L15.33 15.04L15.75 16.35L16.17 17.4L16.58 17.91L17 17.83L17.42 17.3L17.83 16.66L18.25 16.3L18.67 16.42L19.08 17.02L19.5 17.84L19.92 18.58L20.33 19.09L20.75 19.38L21.17 19.51L21.58 19.55L22 19.59",
    { ink: "accent" }
  ),
];

/** Spectra one behind the other, its peak moving as time goes back, each hidden, with a gap, where a nearer one stands. */
export const waterfall: Glyph = [
  /* @__PURE__ */ path(
    "M7.35 11.37L7.8 11L8.25 10.76L8.7 10.57L9.15 10.4L9.59 10.24L10.04 10.09L10.48 9.92L10.93 9.73L11.38 9.48L11.83 9.08L12.28 8.5L12.73 7.67L13.16 6.58L13.61 5.31L14.06 3.98L14.51 2.84L14.96 2.11L15.41 1.97L15.86 2.44L16.3 3.45L16.74 4.74L17.19 6.08L17.64 7.19L18.09 7.87L18.54 8.13L18.98 8.16L19.43 8.31L19.88 8.81L20.32 9.55L20.77 10.3L21.22 10.86L21.66 11.37",
    { ink: "soft", width: 1.25 }
  ),
  /* @__PURE__ */ path(
    "M3.74 16.16L4.74 15.11L5.27 14.83L5.7 14.61L6.07 14.4L6.36 14.19L6.64 13.91L6.96 13.43L7.35 12.67L7.76 11.59L8.19 10.28L8.65 8.87L9.15 7.6L9.86 6.49L11.74 6.09L12.81 7.12L13.35 8.28L13.81 9.55L14.23 10.7L14.55 11.35L14.26 11.2L13.78 11.21L14.47 10.92L16.08 11.27L16.86 12.27L17.33 13.23L17.71 13.95L17.97 14.28L18.17 14.45L18.5 14.62L18.96 14.83L19.5 15.11L20.51 16.16V17.57H3.74 Z",
    { cut: true }
  ),
  /* @__PURE__ */ path(
    "M4.97 16.62L5.42 16.24L5.87 16L6.32 15.77L6.76 15.51L7.2 15.2L7.65 14.74L8.1 14.09L8.55 13.19L9 12.02L9.44 10.68L9.89 9.3L10.34 8.14L10.78 7.42L11.23 7.3L11.68 7.79L12.13 8.76L12.57 9.99L13.02 11.19L13.47 12.08L13.92 12.47L14.36 12.39L14.81 12.18L15.25 12.28L15.7 12.9L16.15 13.81L16.6 14.64L17.05 15.22L17.5 15.56L17.93 15.8L18.38 16.01L18.83 16.25L19.28 16.62",
    { ink: "soft", width: 1.25 }
  ),
  /* @__PURE__ */ path(
    "M1.11 21.4L1.95 20.25L2.28 19.89L2.59 19.44L2.96 18.73L3.37 17.73L3.8 16.49L4.25 15.16L4.77 13.91L5.53 12.79L7.51 12.27L8.78 13.26L9.36 14.31L9.82 15.34L10.18 16.1L10.1 16.1L9.01 16.05L9.12 15.92L10.32 15.24L12.27 15.97L12.94 17.09L13.37 18.06L13.7 18.66L13.84 18.82L13.95 18.88L14.23 18.99L14.66 19.12L15.14 19.26L15.64 19.44L16.14 19.63L16.66 19.86L17.23 20.15L18.35 21.32V22.82H1.11 Z",
    { cut: true }
  ),
  /* @__PURE__ */ path(
    "M2.58 21.87L3.03 21.36L3.48 20.88L3.93 20.24L4.38 19.37L4.82 18.26L5.27 16.98L5.71 15.69L6.16 14.59L6.61 13.9L7.06 13.76L7.51 14.15L7.96 14.97L8.39 15.97L8.84 16.88L9.29 17.41L9.74 17.42L10.19 17.05L10.64 16.75L11.09 16.96L11.53 17.75L11.97 18.73L12.42 19.54L12.87 20.04L13.32 20.3L13.77 20.47L14.21 20.6L14.66 20.74L15.11 20.89L15.55 21.07L16 21.26L16.45 21.5L16.89 21.87",
    { ink: "accent", width: 1.75 }
  ),
];

/** An oscilloscope's trace, and the level it is triggered at, marked at its edge. */
export const scope: Glyph = [
  /* @__PURE__ */ path("M1.56 11.22H21.56", {
    ink: "soft",
    kind: "dash",
    width: 1.25,
  }),
  /* @__PURE__ */ path(
    "M4.06 6.41L4.42 7.21L4.79 7.94L5.15 8.51L5.52 8.93L5.88 9.27L6.25 9.62L6.61 10.12L6.98 10.88L7.34 11.95L7.71 13.3L8.07 14.84L8.44 16.38L8.8 17.71L9.16 18.61L9.53 18.91L9.89 18.51L10.26 17.41L10.62 15.7L10.99 13.58L11.35 11.31L11.72 9.13L12.08 7.3L12.45 5.97L12.81 5.24L13.17 5.09L13.54 5.42L13.9 6.07L14.27 6.87L14.63 7.64L15 8.29L15.36 8.77L15.73 9.13L16.09 9.46L16.46 9.88L16.82 10.52L17.19 11.45L17.55 12.69L17.91 14.17L18.28 15.73L18.64 17.18L19.01 18.29L19.37 18.86L19.74 18.77L20.1 17.96L20.47 16.49L20.83 14.53L21.2 12.29L21.56 10.03",
    { width: 1.75 }
  ),
  /* @__PURE__ */ path("M1.56 8.72L4.56 11.22L1.56 13.72 Z", {
    ink: "accent",
    kind: "fill",
  }),
];

/** A curve on its axes, and the point dragged on it. */
export const plot: Glyph = [
  /* @__PURE__ */ path("M2.25 2.88V21.13H20.5", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path(
    "M4.5 18.64L4.85 18.57L5.21 18.5L5.56 18.43L5.92 18.34L6.27 18.23L6.63 18.13L6.98 18L7.33 17.88L7.69 17.73L8.04 17.59L8.4 17.43L8.75 17.27L9.1 17.09L9.46 16.89L9.81 16.7L10.17 16.5L10.52 16.27L10.88 16.05L11.23 15.8L11.58 15.55L11.94 15.29L12.29 15.02L12.65 14.73L13 14.44L13.35 14.13L13.71 13.81L14.06 13.48L14.42 13.14L14.77 12.79L15.13 12.43L15.48 12.05L15.83 11.66L16.19 11.27L16.54 10.87L16.9 10.44L17.25 10.01L17.6 9.56L17.96 9.11L18.31 8.63L18.67 8.15L19.02 7.67L19.38 7.16L19.73 6.64L20.08 6.12L20.44 5.58L20.79 5.01L21.15 4.46L21.5 3.88",
    { width: 1.75 }
  ),
  /* @__PURE__ */ circle(14.5, 13.06, 3, { cut: true }),
  /* @__PURE__ */ path("M14.5 13.06h0", { ink: "accent", width: 3.5 }),
];

/** Play. */
export const play: Glyph = [
  /* @__PURE__ */ path("M6.75 5.5v13l10.5 -6.5 z", {
    ink: "accent",
    kind: "fill",
  }),
  /* @__PURE__ */ path("M6.75 5.5v13l10.5 -6.5 z", { ink: "accent" }),
];

/** Pause. */
export const pause: Glyph = [
  /* @__PURE__ */ rect(6.25, 5, 3.75, 14, 1, { ink: "accent", kind: "fill" }),
  /* @__PURE__ */ rect(14, 5, 3.75, 14, 1, { ink: "accent", kind: "fill" }),
];

/** Stop. */
export const stop: Glyph = [
  /* @__PURE__ */ rect(5.75, 5.75, 12.5, 12.5, 2, {
    ink: "accent",
    kind: "fill",
  }),
];

/** Record. */
export const record: Glyph = [
  /* @__PURE__ */ circle(12, 12, 6.5, { ink: "record", kind: "fill" }),
];

/** Back to the start: its bar, and the way back to it. */
export const skipBack: Glyph = [
  /* @__PURE__ */ rect(5, 5.5, 2.25, 13, 0, { kind: "fill" }),
  /* @__PURE__ */ path("M18.5 5.5v13L9 12z", { ink: "accent", kind: "fill" }),
  /* @__PURE__ */ path("M18.5 5.5v13L9 12z", { ink: "accent" }),
];

/** Forward, fast: one step, and the next lit. */
export const fastForward: Glyph = [
  /* @__PURE__ */ path("M5 7v10l6.5-5z", { kind: "fill" }),
  /* @__PURE__ */ path("M5 7v10l6.5-5z"),
  /* @__PURE__ */ path("M12.5 7v10l6.5-5z", { ink: "accent", kind: "fill" }),
  /* @__PURE__ */ path("M12.5 7v10l6.5-5z", { ink: "accent" }),
];

/** On to the end: the way there, and its bar. */
export const skipForward: Glyph = [
  /* @__PURE__ */ path("M5.5 5.5v13L15 12z", { ink: "accent", kind: "fill" }),
  /* @__PURE__ */ path("M5.5 5.5v13L15 12z", { ink: "accent" }),
  /* @__PURE__ */ rect(17, 5.5, 2.25, 13, 0, { kind: "fill" }),
];

/** Back to the locator before: its flag, and the way back to it. */
export const previousMarker: Glyph = [
  /* @__PURE__ */ path("M4.5 4.5V19.5"),
  /* @__PURE__ */ path("M4.5 4.5H9.5L8.25 6.75L9.5 9H4.5 Z", { kind: "fill" }),
  /* @__PURE__ */ path("M19.5 6.5v11l-7.5 -5.5 z", {
    ink: "accent",
    kind: "fill",
  }),
  /* @__PURE__ */ path("M19.5 6.5v11l-7.5 -5.5 z", { ink: "accent" }),
];

/** On to the next locator: the way there, and its flag. */
export const nextMarker: Glyph = [
  /* @__PURE__ */ path("M4.5 6.5v11l7.5 -5.5 z", {
    ink: "accent",
    kind: "fill",
  }),
  /* @__PURE__ */ path("M4.5 6.5v11l7.5 -5.5 z", { ink: "accent" }),
  /* @__PURE__ */ path("M19.5 4.5V19.5"),
  /* @__PURE__ */ path("M19.5 4.5H14.5L15.75 6.75L14.5 9H19.5 Z", {
    kind: "fill",
  }),
];

/** A loop: two arrows going round, the one going on lit. */
export const loop: Glyph = [
  /* @__PURE__ */ path(
    "M3.5 12V9.75A2.75 2.75 0 0 1 6.25 7H19.5M16.5 4L19.5 7L16.5 10",
    { ink: "accent" }
  ),
  /* @__PURE__ */ path(
    "M20.5 12V14.25A2.75 2.75 0 0 1 17.75 17H4.5M7.5 20L4.5 17L7.5 14"
  ),
];

/** A metronome: its case, and its needle with its weight, leaning (`data-part="needle"`), which swings about 12.1, 15.1. */
export const metronome: Glyph = [
  /* @__PURE__ */ path("M9.4 3.5h5.2l4 17H5.4z"),
  /* @__PURE__ */ path("M6.6 17H17.4"),
  /* @__PURE__ */ path("M12.1 15.1L18.1 7.1", {
    attrs: { "data-part": "needle" },
    ink: "accent",
  }),
  /* @__PURE__ */ path("M16.55 9.17h0", {
    attrs: { "data-part": "needle" },
    ink: "accent",
    width: 2.5,
  }),
];

/** Recording from a place: the sound already there before its bar, the sound recorded after it. */
export const punchIn: Glyph = [
  /* @__PURE__ */ path("M3 9V15M5.75 7V17M8.5 8.5V15.5", { ink: "soft" }),
  /* @__PURE__ */ rect(10.5, 3.5, 2, 17, 0, { kind: "fill" }),
  /* @__PURE__ */ path("M14.5 7V17M17.5 4.5V19.5M20.5 8V16", { ink: "record" }),
];

/** Recording until a place: the sound recorded before its bar, the sound already there after it. */
export const punchOut: Glyph = [
  /* @__PURE__ */ path("M3.5 8V16M6.5 4.5V19.5M9.5 7V17", { ink: "record" }),
  /* @__PURE__ */ rect(11.5, 3.5, 2, 17, 0, { kind: "fill" }),
  /* @__PURE__ */ path("M15.5 8.5V15.5M18.25 7V17M21 9V15", { ink: "soft" }),
];

/** The beats counted before the bar, the first accented. */
export const countIn: Glyph = [
  /* @__PURE__ */ path("M5.44 12h0", { ink: "accent", width: 3.5 }),
  /* @__PURE__ */ path("M9.94 12h0M14.44 12h0", { width: 3.5 }),
  /* @__PURE__ */ path("M19.44 5V19", { width: 1.75 }),
];

/** Automation armed: the line written on its lane, and the dot that writes it. */
export const automationArm: Glyph = [
  /* @__PURE__ */ path("M2.63 19.06H21.63", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path("M2.63 15.56H7.63L13.13 7.06H14.88", { width: 1.75 }),
  /* @__PURE__ */ circle(19.25, 7, 2.75, { ink: "record", kind: "fill" }),
];

/** Tracks: three lanes, each with its clip where it begins. */
export const tracks: Glyph = [
  /* @__PURE__ */ path("M2 5.5H8M14.5 12H22M2 18.5H6M17 18.5H22", {
    ink: "soft",
    width: 1.25,
  }),
  /* @__PURE__ */ rect(9.5, 3.25, 12, 4.5, 1, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(9.5, 3.25, 12, 2, 1, { kind: "fill" }),
  /* @__PURE__ */ rect(2.5, 9.75, 10.5, 4.5, 1, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(2.5, 9.75, 10.5, 2, 1, { ink: "accent", kind: "fill" }),
  /* @__PURE__ */ rect(7.5, 16.25, 8, 4.5, 1, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(7.5, 16.25, 8, 2, 1, { kind: "fill" }),
];

/** An envelope: struck, falling to where it is held, let go; the level it holds set. */
export const envelope: Glyph = [
  /* @__PURE__ */ path("M2.75 20.13H21.25", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path(
    "M3 20.13L7 3.88C8.5 8.88 9.75 10.38 13 10.38H16C17.5 10.38 18.5 20.13 21 20.13",
    { width: 1.75 }
  ),
  /* @__PURE__ */ circle(13, 10.38, 3, { cut: true }),
  /* @__PURE__ */ path("M13 10.38h0", { ink: "accent", width: 3.5 }),
];

/** A step sequencer: two rows of steps, those on filled, the one playing lit. */
export const sequencer: Glyph = [
  /* @__PURE__ */ path("M7.33 13h4v4h-4zM12.66 7h4v4h-4zM17.99 13h4v4h-4z", {
    ink: "soft",
    kind: "fill",
  }),
  /* @__PURE__ */ path("M2 13h4v4h-4zM12.66 13h4v4h-4zM17.99 7h4v4h-4z", {
    kind: "fill",
  }),
  /* @__PURE__ */ rect(2, 7, 4, 4, 0, { ink: "accent", kind: "fill" }),
  /* @__PURE__ */ path("M4 3.5V5M4 19V20.5", { ink: "soft", width: 1.25 }),
];

/** A piano roll: its keys at the side, and notes, one picked. */
export const pianoRoll: Glyph = [
  /* @__PURE__ */ rect(2.75, 2.75, 5, 18.5, 1, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ path(
    "M2.75 5.75h3v2h-3zM2.75 9.75h3v2h-3zM2.75 15.75h3v2h-3z",
    { kind: "fill" }
  ),
  /* @__PURE__ */ rect(10, 17.5, 4, 2.5, 1.25, { kind: "fill" }),
  /* @__PURE__ */ rect(12.5, 11.5, 4.5, 2.5, 1.25, { kind: "fill" }),
  /* @__PURE__ */ rect(17, 3.5, 4.25, 2.5, 1.25, { kind: "fill" }),
  /* @__PURE__ */ rect(15.5, 7.5, 5.75, 2.5, 1.25, {
    ink: "accent",
    kind: "fill",
  }),
];

/** A clip: a block laid on its track, its title bar over its body, whatever it holds. */
export const clip: Glyph = [
  /* @__PURE__ */ path("M2 12H4.25M19.75 12H22", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ rect(4.25, 6.5, 15.5, 11, 1, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(4.25, 6.5, 15.5, 2, 1, { ink: "accent", kind: "fill" }),
];

/** A value that moves: its points, and the curve between them, which stops short of each. */
export const automation: Glyph = [
  /* @__PURE__ */ path("M4 17.5C10 17.5 13 6.5 20 6.5", { width: 1.75 }),
  /* @__PURE__ */ rect(0.75, 14.25, 6.5, 6.5, 2, { cut: true }),
  /* @__PURE__ */ rect(2, 15.5, 4, 4, 0, { kind: "fill" }),
  /* @__PURE__ */ rect(16.75, 3.25, 6.5, 6.5, 2, { cut: true }),
  /* @__PURE__ */ rect(18, 4.5, 4, 4, 0, { ink: "accent", kind: "fill" }),
];

/** A magnet, to snap to the grid: its body, and its poles. */
export const magnet: Glyph = [
  /* @__PURE__ */ path(
    "M4 3H8.5V12.5A3.5 3.5 0 0 0 15.5 12.5V3H20V12.5A8 8 0 0 1 4 12.5Z",
    { ink: "soft", kind: "fill" }
  ),
  /* @__PURE__ */ rect(4, 3, 4.5, 4, 0, { ink: "accent", kind: "fill" }),
  /* @__PURE__ */ rect(15.5, 3, 4.5, 4, 0, { ink: "accent", kind: "fill" }),
];

/** A playhead over a sound: its handle, and its line. */
export const playhead: Glyph = [
  /* @__PURE__ */ path(
    "M3 12.64V14.61M5.5 10.59V16.66M8 10.44V16.82M16 11.88V15.38M18.5 10.53V16.73M21 12.45V14.8",
    { ink: "soft" }
  ),
  /* @__PURE__ */ path("M12 7.63V20.88", { ink: "accent" }),
  /* @__PURE__ */ path("M8.75 2.38H15.25V5.63L12 8.63L8.75 5.63 Z", {
    ink: "accent",
    kind: "fill",
  }),
];

/** A clip cut in two on its track: the halves, and the cut between them. */
export const split: Glyph = [
  /* @__PURE__ */ path("M2 12H4.25M19.75 12H22", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ rect(4.25, 6.5, 6.5, 11, 1, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(4.25, 6.5, 6.5, 2, 1, { kind: "fill" }),
  /* @__PURE__ */ rect(13.25, 6.5, 6.5, 11, 1, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(13.25, 6.5, 6.5, 2, 1, { kind: "fill" }),
  /* @__PURE__ */ path("M12 3.5V20.5", { ink: "accent", width: 1.75 }),
];

/** Clips joined on their track: one clip, and where its halves met. */
export const join: Glyph = [
  /* @__PURE__ */ path("M2 12H4.25M19.75 12H22", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ rect(4.25, 6.5, 15.5, 11, 1, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(4.25, 6.5, 15.5, 2, 1, { kind: "fill" }),
  /* @__PURE__ */ path("M12 10V17.5", { ink: "accent", kind: "dash" }),
];

/** A clip faded in and out: its body under the fades, and the fades' curves. */
export const fade: Glyph = [
  /* @__PURE__ */ path("M2 11.56H4.25M19.75 11.56H22", {
    ink: "soft",
    width: 1.25,
  }),
  /* @__PURE__ */ rect(4.25, 6, 15.5, 2, 1, { kind: "fill" }),
  /* @__PURE__ */ path(
    "M5 17.06L5.41 15.96L5.82 14.89L6.24 13.86L6.65 12.91L7.06 12.06L7.47 11.32L7.88 10.72L8.29 10.26L8.71 9.96L9.12 9.82L9.53 9.81L9.94 9.81L10.35 9.81L10.76 9.81L11.18 9.81L11.59 9.81L12 9.81L12.41 9.81L12.82 9.81L13.24 9.81L13.65 9.81L14.06 9.81L14.47 9.81L14.88 9.82L15.29 9.96L15.71 10.26L16.12 10.72L16.53 11.32L16.94 12.06L17.35 12.91L17.76 13.86L18.18 14.89L18.59 15.96L19 17.06V17.06H5 Z",
    { ink: "soft", kind: "fill" }
  ),
  /* @__PURE__ */ path(
    "M5 17.06L5.41 15.96L5.82 14.89L6.24 13.86L6.65 12.91L7.06 12.06L7.47 11.32L7.88 10.72L8.29 10.26L8.71 9.96L9.12 9.82L9.53 9.81L9.94 9.81L10.35 9.81L10.76 9.81L11.18 9.81L11.59 9.81L12 9.81L12.41 9.81L12.82 9.81L13.24 9.81L13.65 9.81L14.06 9.81L14.47 9.81L14.88 9.82L15.29 9.96L15.71 10.26L16.12 10.72L16.53 11.32L16.94 12.06L17.35 12.91L17.76 13.86L18.18 14.89L18.59 15.96L19 17.06",
    { ink: "accent", width: 1.75 }
  ),
];

/** Fades taken off a clip: its faded body, struck through. */
export const noFades: Glyph = [
  /* @__PURE__ */ path("M2 12H4.25M19.75 12H22", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ rect(4.25, 6.5, 15.5, 2, 1, { kind: "fill" }),
  /* @__PURE__ */ path(
    "M5 17.5L5.41 16.4L5.82 15.33L6.24 14.3L6.65 13.35L7.06 12.5L7.47 11.76L7.88 11.16L8.29 10.7L8.71 10.4L9.12 10.26L9.53 10.25L9.94 10.25L10.35 10.25L10.76 10.25L11.18 10.25L11.59 10.25L12 10.25L12.41 10.25L12.82 10.25L13.24 10.25L13.65 10.25L14.06 10.25L14.47 10.25L14.88 10.26L15.29 10.4L15.71 10.7L16.12 11.16L16.53 11.76L16.94 12.5L17.35 13.35L17.76 14.3L18.18 15.33L18.59 16.4L19 17.5V17.5H5Z",
    { ink: "soft", kind: "fill" }
  ),
  /* @__PURE__ */ path("M6.5 10L17.5 16.75", { ink: "accent", width: 1.75 }),
];

/** Time opened: a place, and what follows going on from it. */
export const insertTime: Glyph = [
  /* @__PURE__ */ path("M3 11.08V12.92M6 10.95V13.05", { ink: "soft" }),
  /* @__PURE__ */ path("M9 3.5V20.5", { ink: "accent", width: 1.75 }),
  /* @__PURE__ */ path("M12 12H20.5M17.5 9L20.5 12L17.5 15"),
];

/** A track's takes: its clip on top, the take lanes under it, the piece of each it plays. */
export const takes: Glyph = [
  /* @__PURE__ */ rect(2.5, 3.5, 19, 5, 1, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(2.5, 3.5, 19, 2, 1, { kind: "fill" }),
  /* @__PURE__ */ rect(2.5, 11.5, 19, 3, 1.5, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(2.5, 17, 19, 3, 1.5, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(2.5, 11.5, 7.5, 3, 1.5, { ink: "accent", kind: "fill" }),
  /* @__PURE__ */ rect(13, 17, 8.5, 3, 1.5, { ink: "accent", kind: "fill" }),
];

/** A lane added under the others. */
export const addLane: Glyph = [
  /* @__PURE__ */ path("M2.5 3.63H21.5M2.5 10.38H21.5"),
  /* @__PURE__ */ path("M2.5 17.13H12", {
    ink: "soft",
    kind: "dash",
    width: 1.25,
  }),
  /* @__PURE__ */ path("M18 13.88V20.38M14.75 17.13H21.25", { ink: "accent" }),
];

/** An automation lane added: its curve between two points, and the plus. */
export const addAutomation: Glyph = [
  /* @__PURE__ */ path("M4 13C8 13 10 5 14.5 5", { width: 1.75 }),
  /* @__PURE__ */ rect(0.75, 9.75, 6.5, 6.5, 2, { cut: true }),
  /* @__PURE__ */ rect(2, 11, 4, 4, 0, { kind: "fill" }),
  /* @__PURE__ */ rect(11.25, 1.75, 6.5, 6.5, 2, { cut: true }),
  /* @__PURE__ */ rect(12.5, 3, 4, 4, 0, { kind: "fill" }),
  /* @__PURE__ */ path("M18 13.75V20.25M14.75 17H21.25", { ink: "accent" }),
];

/** An audio track added: its sound, and the plus. */
export const addAudioTrack: Glyph = [
  /* @__PURE__ */ path(
    "M3 8V12M5.5 4.3V15.7M8 3.43V16.57M10.5 3.9V16.1M13 8.4V11.6"
  ),
  /* @__PURE__ */ path("M18 14.25V20.75M14.75 17.5H21.25", { ink: "accent" }),
];

/** A MIDI track added: its notes, and the plus. */
export const addMidiTrack: Glyph = [
  /* @__PURE__ */ rect(2, 12.5, 7, 3, 1.5, { kind: "fill" }),
  /* @__PURE__ */ rect(5.5, 7.5, 7, 3, 1.5, { kind: "fill" }),
  /* @__PURE__ */ rect(9.5, 2.5, 7, 3, 1.5, { kind: "fill" }),
  /* @__PURE__ */ path("M18 14.25V20.75M14.75 17.5H21.25", { ink: "accent" }),
];

/** A take copied down onto its track. */
export const copyToTrack: Glyph = [
  /* @__PURE__ */ rect(4, 3, 16, 3, 1.5, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ path("M12 8.5V15.5M9 12.5L12 15.5L15 12.5", {
    ink: "accent",
  }),
  /* @__PURE__ */ rect(4, 18, 16, 3, 1.5, { kind: "fill" }),
];

/** Triplets: three notes beamed, and the bracket under them. */
export const triplets: Glyph = [
  /* @__PURE__ */ rect(6.25, 3.25, 13, 2, 0, { kind: "fill" }),
  /* @__PURE__ */ path("M6.2 3.63V13.63M12.7 3.63V13.63M19.2 3.63V13.63"),
  /* @__PURE__ */ path(
    "M4.45 15.13a1.85 1.4 -20 1 0 3.5 -1a1.85 1.4 -20 1 0 -3.5 1zM 10.95 15.13a1.85 1.4 -20 1 0 3.5 -1a1.85 1.4 -20 1 0 -3.5 1zM 17.45 15.13a1.85 1.4 -20 1 0 3.5 -1a1.85 1.4 -20 1 0 -3.5 1 z",
    { kind: "fill" }
  ),
  /* @__PURE__ */ path("M3.7 18.13V20.38H19.7V18.13", { ink: "accent" }),
];

/** A finer grid: its lines, and the lines put between them. */
export const finerGrid: Glyph = [
  /* @__PURE__ */ path("M2.75 2.75H21.25M2.75 21.25H21.25", {
    ink: "soft",
    width: 1.25,
  }),
  /* @__PURE__ */ path("M4 5V19M12 5V19M20 5V19", { kind: "bar" }),
  /* @__PURE__ */ path("M8 5V19M16 5V19", { ink: "accent", kind: "bar" }),
];

/** A wider grid: its lines, and the lines taken from between them. */
export const widerGrid: Glyph = [
  /* @__PURE__ */ path("M2.75 2.75H21.25M2.75 21.25H21.25", {
    ink: "soft",
    width: 1.25,
  }),
  /* @__PURE__ */ path("M4 5V19M12 5V19M20 5V19", { kind: "bar" }),
  /* @__PURE__ */ path("M8 5V19M16 5V19", { ink: "accent", kind: "dash" }),
];

/** Every track fitted into the height: the tracks, and the height they fill. */
export const fit: Glyph = [
  /* @__PURE__ */ path("M2.75 3H21.25M2.75 21H21.25"),
  /* @__PURE__ */ rect(4, 6, 10, 3, 1.5, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(4, 10.5, 10, 3, 1.5, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(4, 15, 10, 3, 1.5, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ path(
    "M19 5.25V18.75M16.5 7.75L19 5.25L21.5 7.75M16.5 16.25L19 18.75L21.5 16.25",
    { ink: "accent" }
  ),
];

/** Simplify: a line of many points made one curve between two, the curve lit. */
export const simplify: Glyph = [
  /* @__PURE__ */ path(
    "M4 17.5L6.5 12.5L8.5 16.5L11 9.5L13 13.5L15.5 5.5L17.5 9.5L20 6.5",
    { ink: "soft", width: 1.25 }
  ),
  /* @__PURE__ */ path("M4 17.5C10 17.5 13 6.5 20 6.5", {
    ink: "accent",
    width: 1.75,
  }),
  /* @__PURE__ */ rect(0.75, 14.25, 6.5, 6.5, 2, { cut: true }),
  /* @__PURE__ */ rect(2, 15.5, 4, 4, 0, { kind: "fill" }),
  /* @__PURE__ */ rect(16.75, 3.25, 6.5, 6.5, 2, { cut: true }),
  /* @__PURE__ */ rect(18, 4.5, 4, 4, 0, { kind: "fill" }),
];

/** Folded rows: the rows that hold notes kept, the others closed up on them. */
export const fold: Glyph = [
  /* @__PURE__ */ rect(2.5, 10.75, 5.5, 2.5, 1.25, { kind: "fill" }),
  /* @__PURE__ */ rect(9.5, 10.75, 5, 2.5, 1.25, { kind: "fill" }),
  /* @__PURE__ */ rect(16, 10.75, 5.5, 2.5, 1.25, { kind: "fill" }),
  /* @__PURE__ */ path("M12 2.5V8M9 5L12 8L15 5M12 21.5V16M9 19L12 16L15 19", {
    ink: "accent",
  }),
];

/** Select: a marquee drawn round notes, the ones it takes lit. */
export const select: Glyph = [
  /* @__PURE__ */ rect(8.25, 3.25, 12.75, 12.5, 1, { kind: "dash" }),
  /* @__PURE__ */ rect(10.75, 5.75, 7.5, 2.5, 1.25, {
    ink: "accent",
    kind: "fill",
  }),
  /* @__PURE__ */ rect(12.75, 10.75, 6, 2.5, 1.25, {
    ink: "accent",
    kind: "fill",
  }),
  /* @__PURE__ */ rect(2.5, 18.75, 6.75, 2.5, 1.25, { kind: "fill" }),
];

/** Done, or chosen. */
export const check: Glyph = [
  /* @__PURE__ */ path("M4.5 12.5L9.5 17.5L19.5 6.5", { width: 1.75 }),
];

/** Cut: scissors. */
export const scissors: Glyph = [
  /* @__PURE__ */ circle(6.5, 17.5, 3),
  /* @__PURE__ */ circle(17.5, 17.5, 3),
  /* @__PURE__ */ path("M8.5 15.25L18.5 3.5M15.5 15.25L5.5 3.5", {
    ink: "accent",
  }),
];

/** Copy: a page, and its copy over it. */
export const copy: Glyph = [
  /* @__PURE__ */ rect(2.75, 2.75, 12.5, 12.5, 2, { ink: "soft" }),
  /* @__PURE__ */ rect(8.75, 8.75, 12.5, 12.5, 2, { cut: true }),
  /* @__PURE__ */ rect(8.75, 8.75, 12.5, 12.5, 2, { ink: "accent" }),
];

/** Paste: a clipboard, and what it holds. */
export const clipboard: Glyph = [
  /* @__PURE__ */ rect(4.25, 4.5, 15.5, 16.75, 2),
  /* @__PURE__ */ rect(8.5, 2.75, 7, 3.75, 1, { cut: true }),
  /* @__PURE__ */ rect(8.5, 2.75, 7, 3.75, 1),
  /* @__PURE__ */ path("M8.25 11H15.75M8.25 15H12.75", { ink: "accent" }),
];

/** Duplicate: a clip, and its copy right after it. */
export const duplicate: Glyph = [
  /* @__PURE__ */ path(
    "M4 6.5H9.5A1.25 1.25 0 0 1 10.75 7.75V16.25A1.25 1.25 0 0 1 9.5 17.5H4A1.25 1.25 0 0 1 2.75 16.25V7.75A1.25 1.25 0 0 1 4 6.5ZM2.75 9.25H10.75",
    { ink: "soft" }
  ),
  /* @__PURE__ */ path(
    "M14.5 6.5H20A1.25 1.25 0 0 1 21.25 7.75V16.25A1.25 1.25 0 0 1 20 17.5H14.5A1.25 1.25 0 0 1 13.25 16.25V7.75A1.25 1.25 0 0 1 14.5 6.5ZM13.25 9.25H21.25",
    { ink: "accent" }
  ),
];

/** Delete: a bin. */
export const trash: Glyph = [
  /* @__PURE__ */ path("M3.5 6H20.5M9.5 6V3.5H14.5V6", { ink: "accent" }),
  /* @__PURE__ */ path("M6 6L7 20.5H17L18 6"),
  /* @__PURE__ */ path("M10 10V16.5M14 10V16.5", { ink: "soft", width: 1.25 }),
];

/** A colour: a drop, round under its point, and the light on it. */
export const droplet: Glyph = [
  /* @__PURE__ */ path("M12 2.75L17.41 10.9A6.5 6.5 0 1 1 6.59 10.9Z"),
  /* @__PURE__ */ path("M10.31 18.13A4 4 0 0 1 8.14 15.54", { ink: "accent" }),
];

/** Draw, or rename: a pencil. */
export const pencil: Glyph = [
  /* @__PURE__ */ path("M6 14.5L16 4.5L19.5 8L9.5 18 Z"),
  /* @__PURE__ */ path("M14 6.5L17.5 10", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path("M6 14.5L9.5 18L4.5 19.5 Z", { ink: "accent" }),
];

/** Locked: the padlock shut. */
export const lock: Glyph = [
  /* @__PURE__ */ path("M8 10.5V7.5a4 4 0 0 1 8 0v3", { ink: "accent" }),
  /* @__PURE__ */ rect(4.75, 10.5, 14.5, 10, 2),
  /* @__PURE__ */ path("M12 15.5h0", { width: 2.5 }),
];

/** Unlocked: the padlock open. */
export const lockOpen: Glyph = [
  /* @__PURE__ */ path("M8 10.5V7.5a4 4 0 0 1 7.75-1.4", { ink: "accent" }),
  /* @__PURE__ */ rect(4.75, 10.5, 14.5, 10, 2),
  /* @__PURE__ */ path("M12 15.5h0", { width: 2.5 }),
];

/** Linked: two links of a chain, held together, such as values that keep their proportions. */
export const link: Glyph = [
  /* @__PURE__ */ path("M10 8.25H7.25a3.75 3.75 0 0 0 0 7.5H10"),
  /* @__PURE__ */ path("M14 8.25h2.75a3.75 3.75 0 0 1 0 7.5H14"),
  /* @__PURE__ */ path("M8.5 12h7", { ink: "accent" }),
];

/** On and off. */
export const power: Glyph = [
  /* @__PURE__ */ path("M12 3.25V11", { ink: "accent", width: 1.75 }),
  /* @__PURE__ */ path("M17.14 6.87A8 8 0 1 1 6.86 6.87"),
];

/** Time: a clock. */
export const clock: Glyph = [
  /* @__PURE__ */ circle(12, 12, 9),
  /* @__PURE__ */ path("M12 4.5V5.75M19.5 12H18.25M12 19.5V18.25M4.5 12H5.75", {
    ink: "soft",
    width: 1.25,
  }),
  /* @__PURE__ */ path("M12 7.5V12L15.25 14", { ink: "accent", width: 1.75 }),
];

/** Add. */
export const plus: Glyph = [
  /* @__PURE__ */ path("M12 5V19M5 12H19", { width: 1.75 }),
];

/** Take away, or hide. */
export const minus: Glyph = [/* @__PURE__ */ path("M5 12H19", { width: 1.75 })];

/** More: what else can be done. */
export const ellipsis: Glyph = [
  /* @__PURE__ */ path("M5.5 12h0M12 12h0M18.5 12h0", { width: 3.5 }),
];

/** Up. */
export const arrowUp: Glyph = [
  /* @__PURE__ */ path("M12 19.5V4.5M6 10.5L12 4.5L18 10.5", { width: 1.75 }),
];

/** Down. */
export const arrowDown: Glyph = [
  /* @__PURE__ */ path("M12 4.5V19.5M6 13.5L12 19.5L18 13.5", { width: 1.75 }),
];

/** Left, or back. */
export const arrowLeft: Glyph = [
  /* @__PURE__ */ path("M19.5 12H4.5M10.5 6L4.5 12L10.5 18", { width: 1.75 }),
];

/** Right, or on. */
export const arrowRight: Glyph = [
  /* @__PURE__ */ path("M4.5 12H19.5M13.5 6L19.5 12L13.5 18", { width: 1.75 }),
];

/** Played backwards: a hit dying away the other way, and the way back. */
export const reverse: Glyph = [
  /* @__PURE__ */ path("M20.25 6.89H3.75M6.75 3.89L3.75 6.89L6.75 9.89", {
    ink: "accent",
  }),
  /* @__PURE__ */ path(
    "M3.75 16.39V17.39M6.42 16.36V17.43M9.08 16.09V17.7M11.75 15.82V17.96M14.42 15.4V18.38M17.08 14.82V18.96M19.75 13.68V20.11"
  ),
];

/** A row folded or unfolded. */
export const chevronRight: Glyph = [
  /* @__PURE__ */ path("M9 5.5L15.5 12L9 18.5", { width: 1.75 }),
];

/** A chevron to the left: back, or what folds away that way. */
export const chevronLeft: Glyph = [
  /* @__PURE__ */ path("M15 5.5L8.5 12L15 18.5", { width: 1.75 }),
];

/** A chevron up: what opens above, or less. */
export const chevronUp: Glyph = [
  /* @__PURE__ */ path("M5.5 15L12 8.5L18.5 15", { width: 1.75 }),
];

/** A chevron down: what opens below, a menu or a row. */
export const chevronDown: Glyph = [
  /* @__PURE__ */ path("M5.5 9L12 15.5L18.5 9", { width: 1.75 }),
];

/** A value picked from a list: up and down. */
export const chevronsUpDown: Glyph = [
  /* @__PURE__ */ path("M8 9.25L12 5.25L16 9.25M8 14.75L12 18.75L16 14.75", {
    width: 1.75,
  }),
];

/** Given back to what it was: the way round, backwards. */
export const rotateCcw: Glyph = [
  /* @__PURE__ */ path("M4.75 8.5A8 8 0 1 1 4 13", { width: 1.75 }),
  /* @__PURE__ */ path("M4 3.75V8.5H8.75", { ink: "accent" }),
];

/** A locator: a flag set at a place in time, on its ruler. */
export const locator: Glyph = [
  /* @__PURE__ */ path("M2.5 20.5H21.5", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path("M8 3.5V20.5"),
  /* @__PURE__ */ path("M8 3.5H17.5L15 7.25L17.5 11H8Z", {
    ink: "accent",
    kind: "fill",
  }),
];

/** A time signature: four beats to the bar, each a quarter note. */
export const timeSignature: Glyph = [
  /* @__PURE__ */ path("M13 10.5V2.5L9 8H15", { ink: "accent" }),
  /* @__PURE__ */ path("M13 21.5V13.5L9 19H15"),
];

/** Before and after: the sound as it was, the sound as it is, and the line you hear them across. */
export const compare: Glyph = [
  /* @__PURE__ */ path("M3.5 8V16M6.25 5.5V18.5M9 7V17", { ink: "soft" }),
  /* @__PURE__ */ path("M15 7V17M17.75 5V19M20.5 8V16"),
  /* @__PURE__ */ path("M12 3V21", { ink: "accent" }),
  /* @__PURE__ */ circle(12, 12, 3, { cut: true }),
  /* @__PURE__ */ path("M12 12h0", { ink: "accent", width: 3.5 }),
];

/** A rack added: its units, and the plus. */
export const addRack: Glyph = [
  /* @__PURE__ */ rect(2.5, 2.5, 18.5, 5, 1, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ circle(4.75, 5, 1, { cut: true }),
  /* @__PURE__ */ circle(18.75, 5, 1, { cut: true }),
  /* @__PURE__ */ rect(2.5, 9, 12.5, 5, 1, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ circle(4.75, 11.5, 1, { cut: true }),
  /* @__PURE__ */ circle(12.75, 11.5, 1, { cut: true }),
  /* @__PURE__ */ path("M7.88 5H12.88M7.38 11.5H9.88"),
  /* @__PURE__ */ path("M17.63 14.25V20.75M14.38 17.5H20.88", {
    ink: "accent",
  }),
];

/** A sound processed: its peaks, and the spark of what is done to it. */
export const process: Glyph = [
  /* @__PURE__ */ path(
    "M2.63 8.38V16.38M5.63 5.38V19.38M8.63 3.88V20.88M11.63 6.38V18.38M14.63 8.88V15.88"
  ),
  /* @__PURE__ */ path(
    "M18.63 2.38C19.07 4.22 20.27 5.42 22.13 5.88C20.27 6.33 19.07 7.51 18.63 9.38C18.18 7.51 16.98 6.33 15.13 5.88C16.98 5.42 18.18 4.22 18.63 2.38 Z",
    { ink: "accent", kind: "fill" }
  ),
];

/** Zoom in: the lens, and the plus. */
export const zoomIn: Glyph = [
  /* @__PURE__ */ circle(10.5, 10.5, 6.75),
  /* @__PURE__ */ path("M15.27 15.27L20.75 20.75"),
  /* @__PURE__ */ path("M10.5 7.5V13.5M7.5 10.5H13.5", { ink: "accent" }),
];

/** Zoom out: the lens, and the minus. */
export const zoomOut: Glyph = [
  /* @__PURE__ */ circle(10.5, 10.5, 6.75),
  /* @__PURE__ */ path("M15.27 15.27L20.75 20.75"),
  /* @__PURE__ */ path("M7.5 10.5H13.5", { ink: "accent" }),
];

/** A sound brought in: its file, and the arrow into it. */
export const importAudio: Glyph = [
  /* @__PURE__ */ path(
    "M2.75 2.75H10.25L13.75 6.25V21.25H2.75ZM10.25 2.75V6.25H13.75"
  ),
  /* @__PURE__ */ path("M5.5 11V16M8.25 9.5V17.5M11 10.5V16.5", {
    ink: "soft",
  }),
  /* @__PURE__ */ path("M21.5 12H15.75M18.75 9L15.75 12L18.75 15", {
    ink: "accent",
  }),
];

/** A sound sent out: its file, and the arrow out of it. */
export const exportAudio: Glyph = [
  /* @__PURE__ */ path(
    "M2.75 2.75H10.25L13.75 6.25V21.25H2.75ZM10.25 2.75V6.25H13.75"
  ),
  /* @__PURE__ */ path("M5.5 11V16M8.25 9.5V17.5M11 10.5V16.5", {
    ink: "soft",
  }),
  /* @__PURE__ */ path("M15.75 12H21.5M18.5 9L21.5 12L18.5 15", {
    ink: "accent",
  }),
];

/** A new project: a page, and what is added to it. */
export const filePlus: Glyph = [
  /* @__PURE__ */ path(
    "M5.75 2.75H13.25L18.25 7.75V21.25H5.75ZM13.25 2.75V7.75H18.25"
  ),
  /* @__PURE__ */ path("M12 11.25V17.25M9 14.25H15", { ink: "accent" }),
];

/** A project opened: a folder, and its flap lifted. */
export const folderOpen: Glyph = [
  /* @__PURE__ */ path(
    "M2.75 18.75V5.25A1.5 1.5 0 0 1 4.25 3.75H9.25L11.25 6.25H18.25A1.5 1.5 0 0 1 19.75 7.75V9.75"
  ),
  /* @__PURE__ */ path(
    "M2.75 18.75L5.25 11.25A1.5 1.5 0 0 1 6.67 10.25H20.5A1 1 0 0 1 21.45 11.57L19.09 18.73A1.5 1.5 0 0 1 17.67 19.75H3.75A1 1 0 0 1 2.75 18.75Z",
    { ink: "accent" }
  ),
];

/** Save: a disk, its label and its shutter. */
export const save: Glyph = [
  /* @__PURE__ */ path(
    "M3.25 4.75A1.5 1.5 0 0 1 4.75 3.25H16.5L20.75 7.5V19.25A1.5 1.5 0 0 1 19.25 20.75H4.75A1.5 1.5 0 0 1 3.25 19.25Z"
  ),
  /* @__PURE__ */ path("M7.75 3.25V7.75H14.75V3.25", { ink: "soft" }),
  /* @__PURE__ */ path("M7.25 20.75V14.25H16.75V20.75", { ink: "accent" }),
];

/** Save as: the disk, written again under another name. */
export const saveAs: Glyph = [
  /* @__PURE__ */ path(
    "M12 20.5H4.25A1.5 1.5 0 0 1 2.75 19V4.5A1.5 1.5 0 0 1 4.25 3H16L20.25 7.25V11.25"
  ),
  /* @__PURE__ */ path("M7.25 3V7.5H14.25V3", { ink: "soft" }),
  /* @__PURE__ */ path("M6.75 20.5V14H11", { ink: "soft" }),
  /* @__PURE__ */ path("M14.25 21V19L19.25 14L21.25 16L16.25 21Z", {
    ink: "accent",
  }),
];

/** Taken in: an arrow down into the tray it lands in. */
export const download: Glyph = [
  /* @__PURE__ */ path(
    "M3.75 15.25V19.25A1.5 1.5 0 0 0 5.25 20.75H18.75A1.5 1.5 0 0 0 20.25 19.25V15.25"
  ),
  /* @__PURE__ */ path("M12 3.25V14.25M7.75 10L12 14.25L16.25 10", {
    ink: "accent",
  }),
];

/** Sent out: an arrow up out of the tray it leaves. */
export const upload: Glyph = [
  /* @__PURE__ */ path(
    "M3.75 15.25V19.25A1.5 1.5 0 0 0 5.25 20.75H18.75A1.5 1.5 0 0 0 20.25 19.25V15.25"
  ),
  /* @__PURE__ */ path("M12 14.25V3.25M7.75 7.5L12 3.25L16.25 7.5", {
    ink: "accent",
  }),
];

/** Settings: three sliders, each thumb set somewhere along its line. */
export const slidersHorizontal: Glyph = [
  /* @__PURE__ */ path("M3.5 6H20.5M3.5 12H20.5M3.5 18H20.5", { ink: "soft" }),
  /* @__PURE__ */ circle(15, 6, 3.75, { cut: true }),
  /* @__PURE__ */ circle(15, 6, 2.5, { kind: "fill" }),
  /* @__PURE__ */ circle(8, 12, 3.75, { cut: true }),
  /* @__PURE__ */ circle(8, 12, 2.5, { ink: "accent", kind: "fill" }),
  /* @__PURE__ */ circle(13, 18, 3.75, { cut: true }),
  /* @__PURE__ */ circle(13, 18, 2.5, { kind: "fill" }),
];

/** Undo: back the way the last edit came. */
export const undo: Glyph = [
  /* @__PURE__ */ path("M8.5 4.75L4.25 9L8.5 13.25", { ink: "accent" }),
  /* @__PURE__ */ path("M4.25 9H14.25A5.25 5.25 0 0 1 14.25 19.5H8.75"),
];

/** Redo: the edit undone, made again. */
export const redo: Glyph = [
  /* @__PURE__ */ path("M15.5 4.75L19.75 9L15.5 13.25", { ink: "accent" }),
  /* @__PURE__ */ path("M19.75 9H9.75A5.25 5.25 0 0 0 9.75 19.5H15.25"),
];

/** The keys: a keyboard, its rows of keys and its space bar. */
export const keyboard: Glyph = [
  /* @__PURE__ */ rect(2.75, 5.75, 18.5, 12.5, 2),
  /* @__PURE__ */ path(
    "M6.5 9.5h0M10 9.5h0M14 9.5h0M17.5 9.5h0M6.5 12.5h0M10 12.5h0M14 12.5h0M17.5 12.5h0",
    { ink: "soft", width: 2.5 }
  ),
  /* @__PURE__ */ path("M8.5 15.25H15.5", { ink: "accent" }),
];

/** A side panel: the window, its sidebar set apart. */
export const panelLeft: Glyph = [
  /* @__PURE__ */ rect(2.75, 3.75, 18.5, 16.5, 2),
  /* @__PURE__ */ path("M5.25 7.5H6.75M5.25 10.5H6.75M5.25 13.5H6.75", {
    ink: "soft",
  }),
  /* @__PURE__ */ path("M9.25 3.75V20.25", { ink: "accent" }),
];

/** Close: what is open, shut. */
export const x: Glyph = [
  /* @__PURE__ */ path("M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5", { width: 1.75 }),
];

/** Search: a lens, and its handle. */
export const search: Glyph = [
  /* @__PURE__ */ circle(10, 10, 6.25, { ink: "accent" }),
  /* @__PURE__ */ path("M14.75 14.75L20 20", { width: 1.75 }),
];

/** Crop: two corners that keep what is between them. */
export const crop: Glyph = [
  /* @__PURE__ */ path("M6.75 2.75V17.25H21.25"),
  /* @__PURE__ */ path("M2.75 6.75H17.25V21.25", { ink: "accent" }),
];

/** Code: its angle brackets, and the slash between them. */
export const code: Glyph = [
  /* @__PURE__ */ path("M8.5 6.5L3 12L8.5 17.5M15.5 6.5L21 12L15.5 17.5"),
  /* @__PURE__ */ path("M13.75 4.5L10.25 19.5", { ink: "accent" }),
];

/** Larger: the four corners pushed out to the edges. */
export const maximize: Glyph = [
  /* @__PURE__ */ path(
    "M3.75 9V3.75H9M15 3.75H20.25V9M20.25 15V20.25H15M9 20.25H3.75V15",
    { ink: "accent" }
  ),
];

/** Smaller: the four corners brought in. */
export const minimize: Glyph = [
  /* @__PURE__ */ path(
    "M9 3.75V9H3.75M15 3.75V9H20.25M20.25 15H15V20.25M3.75 15H9V20.25",
    { ink: "accent" }
  ),
];

/** A menu: its rows, the one picked lit. */
export const menu: Glyph = [
  /* @__PURE__ */ path("M4 6.5H20M4 17.5H20"),
  /* @__PURE__ */ path("M4 12H20", { ink: "accent" }),
];

/** Pinned: a pin pushed in, holding its place. */
export const pin: Glyph = [
  /* @__PURE__ */ path(
    "M8.75 3.25H15.25M9.75 3.25V9.25L6.75 13.25V15H17.25V13.25L14.25 9.25V3.25"
  ),
  /* @__PURE__ */ path("M12 15V21", { ink: "accent" }),
];

/** Information: a circle, and the letter i in it. */
export const info: Glyph = [
  /* @__PURE__ */ circle(12, 12, 9),
  /* @__PURE__ */ path("M12 11V16.75", { ink: "accent", width: 1.75 }),
  /* @__PURE__ */ path("M12 7.75h0", { ink: "accent", width: 2.5 }),
];

/** A warning: its sign, and the mark that says beware. */
export const triangleAlert: Glyph = [
  /* @__PURE__ */ path(
    "M3.66 18.05L10.67 4.76A1.5 1.5 0 0 1 13.33 4.76L20.34 18.05A1.5 1.5 0 0 1 19.01 20.25L4.99 20.25A1.5 1.5 0 0 1 3.66 18.05Z"
  ),
  /* @__PURE__ */ path("M12 9V13.25", { ink: "accent", width: 1.75 }),
  /* @__PURE__ */ path("M12 16.5h0", { ink: "accent", width: 2.5 }),
];

/** Light: the sun, and its rays. */
export const sun: Glyph = [
  /* @__PURE__ */ circle(12, 12, 4, { ink: "accent" }),
  /* @__PURE__ */ path(
    "M12 5L12 2.75M16.95 7.05L18.54 5.46M19 12L21.25 12M16.95 16.95L18.54 18.54M12 19L12 21.25M7.05 16.95L5.46 18.54M5 12L2.75 12M7.05 7.05L5.46 5.46"
  ),
];

/** Dark: the moon, a crescent. */
export const moon: Glyph = [
  /* @__PURE__ */ path("M11.88 3A9 9 0 1 0 21 12.12A6.5 6.5 0 0 1 11.88 3Z", {
    ink: "accent",
  }),
];

/** Somewhere else: an arrow out of its frame. */
export const externalLink: Glyph = [
  /* @__PURE__ */ path(
    "M10.75 3.75H5.25A1.5 1.5 0 0 0 3.75 5.25V18.75A1.5 1.5 0 0 0 5.25 20.25H18.75A1.5 1.5 0 0 0 20.25 18.75V13.25"
  ),
  /* @__PURE__ */ path("M11 13L20.25 3.75M14 3.75H20.25V10", { ink: "accent" }),
];

/** Enter: the key's arrow, down and back to the start of the line. */
export const cornerDownLeft: Glyph = [
  /* @__PURE__ */ path("M19.5 5V12A2.5 2.5 0 0 1 17 14.5H4.5"),
  /* @__PURE__ */ path("M8.75 10.25L4.5 14.5L8.75 18.75", {
    ink: "accent",
    width: 1.75,
  }),
];

/** A book, open: its two pages either side of the spine. */
export const bookOpen: Glyph = [
  /* @__PURE__ */ path(
    "M12 6C10 4.6 7 4 2.75 4.25V18C7 17.75 10 18.35 12 19.75M12 6C14 4.6 17 4 21.25 4.25V18C17 17.75 14 18.35 12 19.75"
  ),
  /* @__PURE__ */ path("M12 6V19.75", { ink: "accent" }),
];

/** A feed: where it is sent from, and its waves going out. */
export const rss: Glyph = [
  /* @__PURE__ */ path("M5.75 18.25h0", { ink: "accent", width: 3.5 }),
  /* @__PURE__ */ path(
    "M5.75 11.25A7 7 0 0 1 12.75 18.25M5.75 4.75A13.5 13.5 0 0 1 19.25 18.25"
  ),
];

/** A file: a page, its corner folded, its lines. */
export const fileText: Glyph = [
  /* @__PURE__ */ path(
    "M5.75 2.75H13.25L18.25 7.75V21.25H5.75ZM13.25 2.75V7.75H18.25"
  ),
  /* @__PURE__ */ path("M8.75 12.75H15.25M8.75 16.25H13.25", { ink: "accent" }),
];

/** A parcel: its box, its lid, and the tape across it. */
const packageGlyph: Glyph = [
  /* @__PURE__ */ path("M12 2.75L20.25 7.25V16.75L12 21.25L3.75 16.75V7.25Z"),
  /* @__PURE__ */ path("M3.75 7.25L12 11.75L20.25 7.25M12 11.75V21.25"),
  /* @__PURE__ */ path("M7.88 5L16.13 9.5", { ink: "accent" }),
];

export { packageGlyph as package };

/** A component: four pieces set together, the one in use lit. */
export const component: Glyph = [
  /* @__PURE__ */ path(
    "M18 8.75L21.25 12L18 15.25L14.75 12ZM12 14.75L15.25 18L12 21.25L8.75 18ZM6 8.75L9.25 12L6 15.25L2.75 12Z"
  ),
  /* @__PURE__ */ path("M12 2.75L15.25 6L12 9.25L8.75 6Z", { ink: "accent" }),
];

/** A processor: its chip, its die, and the pins round it. */
export const cpu: Glyph = [
  /* @__PURE__ */ rect(6.25, 6.25, 11.5, 11.5, 2),
  /* @__PURE__ */ rect(10, 10, 4, 4, 1, { ink: "accent" }),
  /* @__PURE__ */ path(
    "M9.5 3.25V6.25M14.5 3.25V6.25M9.5 17.75V20.75M14.5 17.75V20.75M3.25 9.5H6.25M3.25 14.5H6.25M17.75 9.5H20.75M17.75 14.5H20.75"
  ),
];

/** An experiment: a flask, and how full it is. */
export const flaskConical: Glyph = [
  /* @__PURE__ */ path("M8.75 3H15.25"),
  /* @__PURE__ */ path(
    "M10 3L10 8.86A1.5 1.5 0 0 1 9.81 9.59L4.77 18.51A1.5 1.5 0 0 0 6.07 20.75L17.93 20.75A1.5 1.5 0 0 0 19.23 18.51L14.19 9.59A1.5 1.5 0 0 1 14 8.86L14 3"
  ),
  /* @__PURE__ */ path("M6.9 14.75H17.1", { ink: "accent" }),
];

/** A track soloed: its sound alone, the lanes of the others silent. */
export const solo: Glyph = [
  /* @__PURE__ */ path("M2.5 5H21.5M2.5 19H21.5", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path(
    "M4.5 9.5V14.5M7.5 8V16M10.5 7V17M13.5 8.5V15.5M16.5 7.5V16.5M19.5 10V14",
    { ink: "accent" }
  ),
];

/** A track armed to record: its record button, lit. */
export const arm: Glyph = [
  /* @__PURE__ */ circle(12, 12, 7.5),
  /* @__PURE__ */ circle(12, 12, 3.75, { ink: "record", kind: "fill" }),
];

/** Input monitoring: what comes in, heard as it comes. */
export const monitor: Glyph = [
  /* @__PURE__ */ path("M12.25 9H15.5V15H12.25ZM 15.5 9L20.5 4.5V19.5L15.5 15"),
  /* @__PURE__ */ path("M3.5 12H10M7.5 9.5L10 12L7.5 14.5", { ink: "accent" }),
];

/** Pan: a sound placed between left and right, here a little right of the middle. */
export const pan: Glyph = [
  /* @__PURE__ */ path("M5.64 19.93A9 9 0 1 1 18.36 19.93", { ink: "soft" }),
  /* @__PURE__ */ path("M12 4.07V6.57"),
  /* @__PURE__ */ path("M12 4.57A9 9 0 0 1 18.89 7.78", {
    ink: "accent",
    width: 1.75,
  }),
  /* @__PURE__ */ circle(12, 13.5, 5),
  /* @__PURE__ */ path("M12 13.57L15.83 10.36"),
];

/** A send: a track's signal, and the share of it sent off to a bus. */
export const send: Glyph = [
  /* @__PURE__ */ path("M2.5 18H21.5"),
  /* @__PURE__ */ path("M8 18C8 12.5 12 9 17.5 9M14.5 6L17.5 9L14.5 12", {
    ink: "accent",
  }),
];

/** A bus: the tracks sent into it, summed, and its one way out. */
export const bus: Glyph = [
  /* @__PURE__ */ path("M5.5 3.5V10M12 3.5V10M18.5 3.5V10M12 14V20.5"),
  /* @__PURE__ */ rect(2.5, 10.25, 19, 3.5, 1.75, {
    ink: "accent",
    kind: "fill",
  }),
];

/** A group: its track on top, and the tracks gathered under it. */
export const group: Glyph = [
  /* @__PURE__ */ rect(2.5, 4.25, 19, 3.5, 1.75, {
    ink: "accent",
    kind: "fill",
  }),
  /* @__PURE__ */ path("M4.25 7.63V18.13H7M4.25 12.63H7", {
    ink: "soft",
    width: 1.25,
  }),
  /* @__PURE__ */ rect(7.5, 11, 14, 3.5, 1.75, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(7.5, 16.5, 14, 3.5, 1.75, { ink: "soft", kind: "fill" }),
];

/** The master: every track summed, and out to the speakers. */
export const master: Glyph = [
  /* @__PURE__ */ path("M3.44 5L10.94 12M3.44 12H10.94M3.44 19L10.94 12", {
    ink: "soft",
    width: 1.25,
  }),
  /* @__PURE__ */ path(
    "M12.19 9H15.44V15H12.19ZM 15.44 9L20.44 4.5V19.5L15.44 15",
    { ink: "accent" }
  ),
];

/** Phase inverted: the polarity sign. */
export const phase: Glyph = [
  /* @__PURE__ */ circle(12, 12, 6.5),
  /* @__PURE__ */ path("M5.5 18.5L18.5 5.5", { ink: "accent" }),
];

/** Stereo width: the image pushed out to its edges. */
export const width: Glyph = [
  /* @__PURE__ */ path("M3.5 6V18M20.5 6V18"),
  /* @__PURE__ */ path(
    "M10 12H6.5M8.75 9.5L6.25 12L8.75 14.5M14 12H17.5M15.25 9.5L17.75 12L15.25 14.5",
    { ink: "accent" }
  ),
];

/** A utility: its gain on a fader, and its pan on a knob. */
export const utility: Glyph = [
  /* @__PURE__ */ path("M6 3V21", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ rect(2.75, 11.25, 6.5, 3.5, 1, {
    ink: "accent",
    kind: "fill",
  }),
  /* @__PURE__ */ circle(16, 12, 5),
  /* @__PURE__ */ path("M16 12L13.5 7.67"),
];

/** Mid and side: the two channels, what they share in the middle, lit, and what sets them apart on each side. */
export const midSide: Glyph = [
  /* @__PURE__ */ circle(9.25, 12, 5.5),
  /* @__PURE__ */ circle(14.75, 12, 5.5),
  /* @__PURE__ */ path(
    "M12 7.24A5.5 5.5 0 0 1 12 16.76A5.5 5.5 0 0 1 12 7.24Z",
    { ink: "accent", kind: "fill" }
  ),
];

/** Freeze: a track rendered and held, as a snowflake. */
export const freeze: Glyph = [
  /* @__PURE__ */ path(
    "M12 3L12 21M19.79 7.5L4.21 16.5M19.79 16.5L4.21 7.5M10.23 4.48L12 6.25L13.77 4.48M17.63 6.71L16.98 9.13L19.39 9.77M19.39 14.23L16.98 14.88L17.63 17.29M13.77 19.52L12 17.75L10.23 19.52M6.37 17.29L7.02 14.88L4.61 14.23M4.61 9.77L7.02 9.13L6.37 6.71",
    { ink: "accent" }
  ),
];

/** A bounce: a track's sound printed into a clip. */
export const bounce: Glyph = [
  /* @__PURE__ */ path("M3 7.5V16.5M5.5 4V20M8 6.5V17.5", { ink: "soft" }),
  /* @__PURE__ */ path("M10 12H14M12.5 10L14.5 12L12.5 14", { ink: "accent" }),
  /* @__PURE__ */ rect(16, 4.5, 6, 15, 1, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(16, 4.5, 6, 2, 1, { kind: "fill" }),
];

/** Velocity: how hard each note was played, one of them being set. */
export const velocity: Glyph = [
  /* @__PURE__ */ path("M2.5 19.5H21.5", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path("M4.5 19.5V9.5M14.5 19.5V12.5M19.5 19.5V8.5"),
  /* @__PURE__ */ path("M4.5 9.5h0M14.5 12.5h0M19.5 8.5h0", { width: 3.5 }),
  /* @__PURE__ */ path("M9.5 19.5V5.5", { ink: "accent" }),
  /* @__PURE__ */ path("M9.5 5.5h0", { ink: "accent", width: 3.5 }),
];

/** Quantize: notes set on the grid, the one just snapped lit. */
export const quantize: Glyph = [
  /* @__PURE__ */ path("M4.5 3V21M12 3V21M19.5 3V21", {
    ink: "soft",
    width: 1.25,
  }),
  /* @__PURE__ */ rect(4.5, 5.25, 6, 2.5, 1.25, { kind: "fill" }),
  /* @__PURE__ */ rect(4.5, 16.25, 4.5, 2.5, 1.25, { kind: "fill" }),
  /* @__PURE__ */ rect(12, 10.75, 6.5, 2.5, 1.25, {
    ink: "accent",
    kind: "fill",
  }),
];

/** Legato: notes held each until the next, under the slur that joins them. */
export const legato: Glyph = [
  /* @__PURE__ */ rect(2.5, 17.5, 6.5, 2.5, 1.25, { kind: "fill" }),
  /* @__PURE__ */ rect(9, 14, 6.5, 2.5, 1.25, { kind: "fill" }),
  /* @__PURE__ */ rect(15.5, 10.5, 6, 2.5, 1.25, { kind: "fill" }),
  /* @__PURE__ */ path("M3 12.2C6 5.2 15.5 2.7 21 6.7", { ink: "accent" }),
];

/** Inverted: notes turned upside down about a line, the turned ones lit. */
export const invert: Glyph = [
  /* @__PURE__ */ path("M2.5 12H21.5", {
    ink: "soft",
    kind: "dash",
    width: 1.25,
  }),
  /* @__PURE__ */ rect(3, 7.25, 7, 2.5, 1.25, { kind: "fill" }),
  /* @__PURE__ */ rect(14, 3.25, 7, 2.5, 1.25, { kind: "fill" }),
  /* @__PURE__ */ rect(3, 14.25, 7, 2.5, 1.25, { ink: "accent", kind: "fill" }),
  /* @__PURE__ */ rect(14, 18.25, 7, 2.5, 1.25, {
    ink: "accent",
    kind: "fill",
  }),
];

/** Chance: the die a note's playing is left to, its middle pip lit. */
export const chance: Glyph = [
  /* @__PURE__ */ rect(3.75, 3.75, 16.5, 16.5, 2),
  /* @__PURE__ */ path("M8.5 8.5h0M15.5 15.5h0", { width: 3.5 }),
  /* @__PURE__ */ path("M12 12h0", { ink: "accent", width: 3.5 }),
];

/** A chord: its notes stacked on a staff, on one stem. */
export const chord: Glyph = [
  /* @__PURE__ */ path(
    "M2.5 7.41H21.5M2.5 11.41H21.5M2.5 15.41H21.5M2.5 19.41H21.5",
    { ink: "soft", width: 1.25 }
  ),
  /* @__PURE__ */ path(
    "M7.4 20.29C7.12 18.53 10.6 16.85 12.32 18.01C13.6 19.01 10.32 22.09 7.4 20.29ZM 7.4 16.29C7.12 14.53 10.6 12.85 12.32 14.01C13.6 15.01 10.32 18.09 7.4 16.29ZM 7.4 12.29C7.12 10.53 10.6 8.85 12.32 10.01C13.6 11.01 10.32 14.09 7.4 12.29 Z",
    { ink: "accent", kind: "fill" }
  ),
  /* @__PURE__ */ path("M12.5 18.91V3.91"),
];

/** A scale: its notes climbing the staff, one after the other. */
export const scale: Glyph = [
  /* @__PURE__ */ path("M2.44 9.46H21.44M2.44 13.46H21.44M2.44 17.46H21.44", {
    ink: "soft",
    width: 1.25,
  }),
  /* @__PURE__ */ path(
    "M2 20.28C1.74 18.64 5 17.06 6.61 18.15C7.82 19.09 4.74 21.97 2 20.28ZM 7 18.28C6.74 16.64 10 15.06 11.62 16.15C12.82 17.09 9.74 19.97 7 18.28ZM 12 16.28C11.74 14.64 15 13.06 16.62 14.15C17.82 15.09 14.74 17.97 12 16.28ZM 17 14.28C16.74 12.64 20 11.06 21.62 12.15C22.82 13.09 19.74 15.97 17 14.28 Z",
    { ink: "accent", kind: "fill" }
  ),
  /* @__PURE__ */ path(
    "M6.44 18.96V9.96M11.44 16.96V7.96M16.44 14.96V5.96M21.44 12.96V3.96"
  ),
];

/** An arpeggiator: a chord played one note after the other, up and back down, the top one lit. */
export const arpeggiator: Glyph = [
  /* @__PURE__ */ rect(2, 15.5, 7, 3, 1.5, { kind: "fill" }),
  /* @__PURE__ */ rect(6.5, 10.5, 7, 3, 1.5, { kind: "fill" }),
  /* @__PURE__ */ rect(15, 10.5, 7, 3, 1.5, { kind: "fill" }),
  /* @__PURE__ */ rect(11, 5.5, 7, 3, 1.5, { ink: "accent", kind: "fill" }),
];

/** Pitch bend: its wheel, pushed up, and the note it bends. */
export const pitchBend: Glyph = [
  /* @__PURE__ */ rect(2.5, 5, 5.5, 14, 2),
  /* @__PURE__ */ path("M5.19 7.5V16.5", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path("M3.69 9H6.69", { ink: "accent" }),
  /* @__PURE__ */ path("M13.69 16.5H21.44", {
    ink: "soft",
    kind: "dash",
    width: 1.25,
  }),
  /* @__PURE__ */ path("M10.19 16.5H13.69C16.69 16.5 17.19 8 21.44 8", {
    width: 1.75,
  }),
];

/** The modulation wheel: its wheel, and the note it makes shake. */
export const modWheel: Glyph = [
  /* @__PURE__ */ rect(2.75, 5, 5.5, 14, 2),
  /* @__PURE__ */ path("M5.5 7.5V16.5", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path("M4 15H7", { ink: "accent" }),
  /* @__PURE__ */ path(
    "M11.5 12L11.75 11.96L12 11.84L12.25 11.69L12.5 11.55L12.75 11.49L13 11.54L13.25 11.74L13.5 12.05L13.75 12.45L14 12.85L14.25 13.18L14.5 13.34L14.75 13.29L15 12.99L15.25 12.47L15.5 11.79L15.75 11.06L16 10.39L16.25 9.93L16.5 9.77L16.75 9.98L17 10.55L17.25 11.42L17.5 12.47L17.75 13.53L18 14.42L18.25 14.98L18.5 15.08L18.75 14.68L19 13.81L19.25 12.58L19.5 11.17L19.75 9.8L20 8.71L20.25 8.1L20.5 8.09L20.75 8.72L21 9.92L21.25 11.53L21.5 13.3"
  ),
];

/** The sustain pedal: its base, its pivot, and its plate pressed down. */
export const sustain: Glyph = [
  /* @__PURE__ */ rect(3, 15, 18, 3, 1, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ path("M5.25 12.75L19.25 6L20.25 8.25L6.25 15 Z", {
    ink: "accent",
    kind: "fill",
  }),
  /* @__PURE__ */ circle(5.75, 14, 1.75, { kind: "fill" }),
];

/** A sampler: a sound, played from the keys under it. */
export const sampler: Glyph = [
  /* @__PURE__ */ path(
    "M5 5.25V8.25M8.5 3.75V9.75M12 2.75V10.75M15.5 4.25V9.25M19 5.25V8.25",
    { ink: "accent" }
  ),
  /* @__PURE__ */ path(
    "M2.5 14h3v8h-3zM 6.5 14h3v8h-3zM 10.5 14h3v8h-3zM 14.5 14h3v8h-3zM 18.5 14h3v8h-3 z",
    { ink: "soft", kind: "fill" }
  ),
  /* @__PURE__ */ path(
    "M4.8 14h2.4v4.75h-2.4zM 8.8 14h2.4v4.75h-2.4zM 16.8 14h2.4v4.75h-2.4 z",
    { kind: "fill" }
  ),
];

/** A drum machine: its pads, one struck. */
export const drumMachine: Glyph = [
  /* @__PURE__ */ rect(2.75, 4.5, 18.5, 15, 2),
  /* @__PURE__ */ path("M6 8H18", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ rect(5.5, 11, 3.5, 3, 1, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(10.25, 11, 3.5, 3, 1, { ink: "accent", kind: "fill" }),
  /* @__PURE__ */ rect(15, 11, 3.5, 3, 1, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(5.5, 15, 3.5, 2.5, 1, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(10.25, 15, 3.5, 2.5, 1, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(15, 15, 3.5, 2.5, 1, { ink: "soft", kind: "fill" }),
];

/** A mono synth: one note at a time, each gliding into the next. */
export const monoSynth: Glyph = [
  /* @__PURE__ */ rect(2.5, 16.25, 7, 2.5, 1.25, { kind: "fill" }),
  /* @__PURE__ */ rect(14.5, 5.25, 7, 2.5, 1.25, { kind: "fill" }),
  /* @__PURE__ */ path("M8.25 17.5C12 17.5 12 6.5 15.75 6.5", {
    ink: "accent",
    width: 1.75,
  }),
];

/** An electric piano: its keys, and the bell its tines ring, dying away. */
export const electricPiano: Glyph = [
  /* @__PURE__ */ path(
    "M2.5 8L2.66 6.91L2.82 5.93L2.98 5.11L3.13 4.46L3.29 4L3.45 3.72L3.61 3.64L3.77 3.73L3.92 3.99L4.08 4.38L4.24 4.89L4.4 5.48L4.56 6.13L4.72 6.81L4.88 7.49L5.03 8.13L5.19 8.73L5.35 9.25L5.51 9.69L5.67 10.03L5.83 10.26L5.98 10.39L6.14 10.42L6.3 10.35L6.46 10.19L6.62 9.96L6.78 9.66L6.93 9.32L7.09 8.96L7.25 8.58L7.41 8.21L7.57 7.85L7.72 7.53L7.88 7.25L8.04 7.02L8.2 6.84L8.36 6.72L8.52 6.66L8.68 6.66L8.83 6.71L8.99 6.81L9.15 6.95L9.31 7.12L9.47 7.31L9.63 7.51L9.78 7.72L9.94 7.93L10.1 8.12L10.26 8.3L10.42 8.45L10.57 8.57L10.73 8.66L10.89 8.72L11.05 8.74L11.21 8.74L11.37 8.71L11.53 8.65L11.68 8.57L11.84 8.47L12 8.36L12.16 8.25L12.32 8.13L12.47 8.02L12.63 7.91L12.79 7.82L12.95 7.74L13.11 7.67L13.27 7.63L13.43 7.6L13.58 7.59L13.74 7.59L13.9 7.61L14.06 7.65L14.22 7.7L14.38 7.75L14.53 7.81L14.69 7.88L14.85 7.94L15.01 8L15.17 8.06L15.32 8.11L15.48 8.15L15.64 8.19L15.8 8.21L15.96 8.23L16.12 8.23L16.27 8.22L16.43 8.21L16.59 8.19L16.75 8.16L16.91 8.13L17.07 8.1L17.23 8.06L17.38 8.03L17.54 7.99L17.7 7.96L17.86 7.93L18.02 7.91L18.18 7.89L18.33 7.88L18.49 7.87L18.65 7.87L18.81 7.88L18.97 7.89L19.13 7.9L19.28 7.91L19.44 7.93L19.6 7.95L19.76 7.97L19.92 7.99L20.07 8.01L20.23 8.03L20.39 8.04L20.55 8.05L20.71 8.06L20.87 8.07L21.02 8.07L21.18 8.07L21.34 8.07L21.5 8.06",
    { ink: "accent", width: 1.75 }
  ),
  /* @__PURE__ */ path(
    "M2.5 16h3v5.5h-3zM6.5 16h3v5.5h-3zM10.5 16h3v5.5h-3zM14.5 16h3v5.5h-3zM18.5 16h3v5.5h-3z",
    { ink: "soft", kind: "fill" }
  ),
  /* @__PURE__ */ path(
    "M4.8 16h2.4v3.25h-2.4zM8.8 16h2.4v3.25h-2.4zM16.8 16h2.4v3.25h-2.4z",
    { kind: "fill" }
  ),
];

/** An organ: its two keyboards, one above the other, a key played. */
export const organ: Glyph = [
  /* @__PURE__ */ path(
    "M2.5 4.25h3v6h-3zM6.5 4.25h3v6h-3zM10.5 4.25h3v6h-3zM14.5 4.25h3v6h-3zM18.5 4.25h3v6h-3z",
    { ink: "soft", kind: "fill" }
  ),
  /* @__PURE__ */ path(
    "M4.8 4.25h2.4v3.5h-2.4zM8.8 4.25h2.4v3.5h-2.4zM16.8 4.25h2.4v3.5h-2.4z",
    { kind: "fill" }
  ),
  /* @__PURE__ */ path(
    "M2.5 13.75h3v6h-3zM6.5 13.75h3v6h-3zM14.5 13.75h3v6h-3zM18.5 13.75h3v6h-3z",
    { ink: "soft", kind: "fill" }
  ),
  /* @__PURE__ */ path("M10.5 13.75h3v6h-3z", { ink: "accent", kind: "fill" }),
  /* @__PURE__ */ path(
    "M4.8 13.75h2.4v3.5h-2.4zM8.8 13.75h2.4v3.5h-2.4zM16.8 13.75h2.4v3.5h-2.4z",
    { kind: "fill" }
  ),
];

/** A string machine: its strings, and the bow drawn across them, its stick over its hair. */
export const stringMachine: Glyph = [
  /* @__PURE__ */ path("M7 3V21M10.5 3V21M14 3V21M17.5 3V21", {
    ink: "soft",
    width: 1.25,
  }),
  /* @__PURE__ */ path("M4 15.75Q12 10.5 20.5 5.75"),
  /* @__PURE__ */ path("M4.5 19L20.5 5.75", { ink: "accent", width: 1.75 }),
  /* @__PURE__ */ rect(2.75, 15.5, 3, 4, 1, { kind: "fill" }),
];

/** A guitar: its body, its sound hole, lit, its bridge, its neck and its head. */
export const guitar: Glyph = [
  /* @__PURE__ */ path(
    "M14.21 14.35A5 5 0 1 1 9.65 9.79A3.75 3.75 0 1 1 14.21 14.35 Z"
  ),
  /* @__PURE__ */ path("M6.57 15.31L8.69 17.43"),
  /* @__PURE__ */ path("M15.94 8.06L18.42 5.58", { width: 1.75 }),
  /* @__PURE__ */ path("M18.77 5.23h0", { width: 3.5 }),
  /* @__PURE__ */ circle(10.75, 13.25, 1.75, { ink: "accent", kind: "fill" }),
];

/** An FM synth: one oscillator bending the pitch of another, which sounds. */
export const fmSynth: Glyph = [
  /* @__PURE__ */ path(
    "M2.5 7.5a5 5 0 1 0 10 0a5 5 0 1 0 -10 0zM5 7.5L5.25 7.04L5.5 6.62L5.75 6.29L6 6.07L6.25 6L6.5 6.07L6.75 6.29L7 6.62L7.25 7.04L7.5 7.5L7.75 7.96L8 8.38L8.25 8.71L8.5 8.93L8.75 9L9 8.93L9.25 8.71L9.5 8.38L9.75 7.96L10 7.5M11 11L13 13"
  ),
  /* @__PURE__ */ path(
    "M11.5 16.5a5 5 0 1 0 10 0a5 5 0 1 0 -10 0zM14 16.5L14.25 16.04L14.5 15.62L14.75 15.29L15 15.07L15.25 15L15.5 15.07L15.75 15.29L16 15.62L16.25 16.04L16.5 16.5L16.75 16.96L17 17.38L17.25 17.71L17.5 17.93L17.75 18L18 17.93L18.25 17.71L18.5 17.38L18.75 16.96L19 16.5",
    { ink: "accent" }
  ),
];

/** A wave shaper: the curve that bends what comes in into what goes out, the straight line it bends dashed. */
export const waveShaper: Glyph = [
  /* @__PURE__ */ path("M2.13 12H21.87M12 2.13V21.87", {
    ink: "soft",
    width: 1.25,
  }),
  /* @__PURE__ */ path("M3.12 20.88L20.88 3.12", {
    ink: "soft",
    kind: "dash",
    width: 1.25,
  }),
  /* @__PURE__ */ path(
    "M2.13 20.88L2.38 20.86L2.62 20.84L2.87 20.82L3.12 20.79L3.36 20.76L3.61 20.73L3.86 20.7L4.1 20.65L4.35 20.61L4.6 20.55L4.84 20.49L5.09 20.43L5.34 20.35L5.58 20.27L5.83 20.17L6.08 20.07L6.32 19.96L6.57 19.83L6.82 19.69L7.07 19.53L7.31 19.35L7.56 19.17L7.81 18.95L8.05 18.72L8.3 18.46L8.55 18.19L8.79 17.89L9.04 17.57L9.29 17.22L9.53 16.85L9.78 16.45L10.03 16.03L10.27 15.58L10.52 15.12L10.77 14.64L11.01 14.12L11.26 13.61L11.51 13.08L11.75 12.54L12 12L12.25 11.46L12.49 10.92L12.74 10.39L12.99 9.88L13.23 9.36L13.48 8.88L13.73 8.42L13.97 7.97L14.22 7.55L14.47 7.15L14.71 6.78L14.96 6.43L15.21 6.11L15.45 5.81L15.7 5.54L15.95 5.28L16.19 5.05L16.44 4.83L16.69 4.65L16.94 4.47L17.18 4.31L17.43 4.17L17.68 4.04L17.92 3.93L18.17 3.83L18.42 3.73L18.66 3.65L18.91 3.57L19.16 3.51L19.4 3.45L19.65 3.39L19.9 3.35L20.14 3.3L20.39 3.27L20.64 3.24L20.88 3.21L21.13 3.18L21.38 3.16L21.62 3.14L21.87 3.12",
    { ink: "accent", width: 1.75 }
  ),
];

/** A microphone: its capsule, lit, and its stand. */
export const mic: Glyph = [
  /* @__PURE__ */ rect(8.25, 2.75, 7.5, 11.75, 3.75, { ink: "accent" }),
  /* @__PURE__ */ path("M10.5 7H13.5M10.5 10H13.5", {
    ink: "soft",
    width: 1.25,
  }),
  /* @__PURE__ */ path(
    "M4.5 11A7.5 7.5 0 0 0 19.5 11M12 18.5V21.25M8 21.25H16"
  ),
];

/** A microphone on: its capsule and its stand, and the live dot. */
export const micOn: Glyph = [
  /* @__PURE__ */ rect(7.25, 2.75, 7.5, 11.75, 3.75),
  /* @__PURE__ */ path("M9.5 7H12.5M9.5 10H12.5", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path(
    "M3.5 11A7.5 7.5 0 0 0 18.5 11M11 18.5V21.25M7 21.25H15"
  ),
  /* @__PURE__ */ circle(20, 4, 1.75, { ink: "record", kind: "fill" }),
];

/** A microphone off: its capsule and its stand, struck through. */
export const micOff: Glyph = [
  /* @__PURE__ */ rect(8.25, 2.75, 7.5, 11.75, 3.75),
  /* @__PURE__ */ path("M10.5 7H13.5M10.5 10H13.5", {
    ink: "soft",
    width: 1.25,
  }),
  /* @__PURE__ */ path(
    "M4.5 11A7.5 7.5 0 0 0 19.5 11M12 18.5V21.25M8 21.25H16"
  ),
  /* @__PURE__ */ path("M2.76 4.74L18.76 20.74L21.24 18.26L5.24 2.26Z", {
    cut: true,
  }),
  /* @__PURE__ */ path("M4 3.5L20 19.5", { ink: "accent", width: 1.75 }),
];

/** A monitor: its cabinet, its tweeter and its woofer. */
export const speaker: Glyph = [
  /* @__PURE__ */ rect(6, 3, 12, 18, 2),
  /* @__PURE__ */ circle(12, 7.5, 1.25, { kind: "fill" }),
  /* @__PURE__ */ circle(12, 14.5, 3.5, { ink: "accent", kind: "fill" }),
];

/** Headphones: the band, and the two cups. */
export const headphones: Glyph = [
  /* @__PURE__ */ path("M4 15V12a8 8 0 0 1 16 0v3"),
  /* @__PURE__ */ rect(2.75, 13, 4.5, 8, 2, { ink: "accent", kind: "fill" }),
  /* @__PURE__ */ rect(16.75, 13, 4.5, 8, 2, { ink: "accent", kind: "fill" }),
];

/** A MIDI socket: its five pins round it, and its notch. */
export const midi: Glyph = [
  /* @__PURE__ */ circle(12, 12, 9),
  /* @__PURE__ */ path(
    "M6.5 13h0M8.11 9.11h0M12 7.5h0M15.89 9.11h0M17.5 13h0",
    { ink: "accent", width: 2.5 }
  ),
  /* @__PURE__ */ rect(10.5, 2.75, 3, 2, 0, { kind: "fill" }),
];

/** Stereo: a pair of speakers, left and right, and the sound they send. */
export const stereo: Glyph = [
  /* @__PURE__ */ rect(6.25, 7, 5.5, 10, 1),
  /* @__PURE__ */ circle(9, 12, 1.5, { kind: "fill" }),
  /* @__PURE__ */ rect(12.25, 7, 5.5, 10, 1),
  /* @__PURE__ */ circle(15, 12, 1.5, { kind: "fill" }),
  /* @__PURE__ */ path(
    "M18.96 7.12A8.5 8.5 0 0 1 18.96 16.88M5.04 16.88A8.5 8.5 0 0 1 5.04 7.12",
    { ink: "accent" }
  ),
];

/** Mono: one speaker, the same sound sent both ways. */
export const mono: Glyph = [
  /* @__PURE__ */ rect(8.75, 6.5, 6.5, 11, 1),
  /* @__PURE__ */ circle(12, 12, 2, { kind: "fill" }),
  /* @__PURE__ */ path(
    "M18.96 7.12A8.5 8.5 0 0 1 18.96 16.88M5.04 16.88A8.5 8.5 0 0 1 5.04 7.12",
    { ink: "accent" }
  ),
];

/** A cassette: its two reels, and the tape between them. */
export const cassetteTape: Glyph = [
  /* @__PURE__ */ rect(2.75, 5, 18.5, 14, 2),
  /* @__PURE__ */ path(
    "M6.5 10.5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0zM13.5 10.5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0z",
    { ink: "accent" }
  ),
  /* @__PURE__ */ path("M8.5 12.5H15.5", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path("M7 19L8.5 15.5H15.5L17 19", {
    ink: "soft",
    width: 1.25,
  }),
];

/** A record: the light on its grooves, its label, the hole through it. */
export const vinylRecord: Glyph = [
  /* @__PURE__ */ circle(12, 12, 9),
  /* @__PURE__ */ path(
    "M14.14 6.13A6.25 6.25 0 0 1 17.87 14.14M9.86 17.87A6.25 6.25 0 0 1 6.13 9.86",
    { ink: "soft", width: 1.25 }
  ),
  /* @__PURE__ */ circle(12, 12, 2.75, { ink: "accent", kind: "fill" }),
  /* @__PURE__ */ circle(12, 12, 0.75, { cut: true }),
];

/** A jack plug: its cable, its body, its tip. */
export const jack: Glyph = [
  /* @__PURE__ */ path("M4.2 19.8L8.44 15.56", { ink: "soft" }),
  /* @__PURE__ */ path("M6.32 13.44L11.98 7.78L16.22 12.02L10.56 17.68 Z", {
    kind: "fill",
  }),
  /* @__PURE__ */ path("M13.3 9.11L18.96 3.45L20.55 5.04L14.89 10.7 Z", {
    ink: "accent",
    kind: "fill",
  }),
  /* @__PURE__ */ path("M15.51 6.36L16.04 5.83L18.17 7.96L17.64 8.49 Z", {
    cut: true,
  }),
];

/** A patchbay: its two rows of sockets, and the cable patched from one to the other. */
export const patchbay: Glyph = [
  /* @__PURE__ */ path(
    "M4.5 7a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0zM12.5 7a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0zM16.5 7a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0zM4.5 17a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0zM8.5 17a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0zM16.5 17a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0z"
  ),
  /* @__PURE__ */ path("M10 7C10 13 14 11 14 17", {
    ink: "accent",
    width: 1.75,
  }),
  /* @__PURE__ */ path("M10 7h0M14 17h0", { ink: "accent", width: 3.5 }),
];

/** Nodes connected into a graph, the one sounding lit. */
export const audioGraph: Glyph = [
  /* @__PURE__ */ path("M5 12L12 5.5M5 12L12 18.5M12 5.5L19 12M12 18.5L19 12"),
  /* @__PURE__ */ circle(5, 12, 2.25, { cut: true }),
  /* @__PURE__ */ circle(5, 12, 2.25),
  /* @__PURE__ */ circle(12, 5.5, 2.25, { cut: true }),
  /* @__PURE__ */ circle(12, 5.5, 2.25),
  /* @__PURE__ */ circle(12, 18.5, 2.25, { cut: true }),
  /* @__PURE__ */ circle(12, 18.5, 2.25),
  /* @__PURE__ */ circle(19, 12, 2.5, { ink: "accent", kind: "fill" }),
];

/** An amplifier: its handle, its knobs, its lamp lit, and the grille over its speaker. */
export const amp: Glyph = [
  /* @__PURE__ */ path("M9.5 5.75V4.25H14.5V5.75"),
  /* @__PURE__ */ rect(2.75, 5.75, 18.5, 14, 2),
  /* @__PURE__ */ path("M6.5 8.75h0M9.5 8.75h0", { width: 2.5 }),
  /* @__PURE__ */ path("M17.5 8.75h0", { ink: "accent", width: 2.5 }),
  /* @__PURE__ */ path("M5.5 12.75H18.5M5.5 15.25H18.5M5.5 17.75H18.5", {
    ink: "soft",
    width: 1.25,
  }),
];

/** A source placed between two speakers. */
export const spatial: Glyph = [
  /* @__PURE__ */ rect(2.75, 4, 5.5, 7, 1),
  /* @__PURE__ */ circle(5.5, 7.5, 1.25, { kind: "fill" }),
  /* @__PURE__ */ rect(15.75, 4, 5.5, 7, 1),
  /* @__PURE__ */ circle(18.5, 7.5, 1.25, { kind: "fill" }),
  /* @__PURE__ */ path("M7 12.5L10 15.5M17 12.5L14 15.5", {
    ink: "soft",
    width: 1.25,
  }),
  /* @__PURE__ */ circle(12, 17.5, 3),
  /* @__PURE__ */ circle(12, 7.5, 1.75, { ink: "accent", kind: "fill" }),
];

/** A rack: three units stacked, their ears screwed, the display of the middle one lit. */
export const rack: Glyph = [
  /* @__PURE__ */ rect(2.75, 3, 18.5, 5, 1, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ circle(5, 5.5, 1, { cut: true }),
  /* @__PURE__ */ circle(19, 5.5, 1, { cut: true }),
  /* @__PURE__ */ rect(2.75, 9.5, 18.5, 5, 1, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ circle(5, 12, 1, { cut: true }),
  /* @__PURE__ */ circle(19, 12, 1, { cut: true }),
  /* @__PURE__ */ rect(2.75, 16, 18.5, 5, 1, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ circle(5, 18.5, 1, { cut: true }),
  /* @__PURE__ */ circle(19, 18.5, 1, { cut: true }),
  /* @__PURE__ */ path("M8.25 5.5H13.25M8.25 18.5H13.25"),
  /* @__PURE__ */ path("M8.25 12H15.75", { ink: "accent" }),
];

/** A compressor's curve, what comes in against what goes out: one to one up to the threshold, flatter over it, the line it would have gone on dashed. */
export const compressor: Glyph = [
  /* @__PURE__ */ path("M2.13 2.01V21.74H21.87", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path("M13.97 9.9L21.87 2.01", {
    ink: "soft",
    kind: "dash",
    width: 1.25,
  }),
  /* @__PURE__ */ path(
    "M2.13 21.74L2.62 21.25L3.12 20.76L3.61 20.26L4.1 19.77L4.6 19.28L5.09 18.78L5.58 18.29L6.08 17.8L6.57 17.3L7.07 16.81L7.56 16.32L8.05 15.82L8.55 15.33L9.04 14.84L9.53 14.34L10.03 13.85L10.52 13.36L11.01 12.86L11.51 12.37L12 11.88L12.49 11.4L12.99 10.98L13.48 10.6L13.97 10.28L14.47 9.99L14.96 9.74L15.45 9.56L15.95 9.41L16.44 9.29L16.94 9.16L17.43 9.04L17.92 8.91L18.42 8.8L18.91 8.67L19.4 8.55L19.9 8.42L20.39 8.3L20.88 8.17L21.38 8.06L21.87 7.93",
    { width: 1.75 }
  ),
  /* @__PURE__ */ circle(13.97, 10.28, 3, { cut: true }),
  /* @__PURE__ */ path("M13.97 10.28h0", { ink: "accent", width: 3.5 }),
];

/** An echo: the same hit, quieter each time it comes back. */
export const delay: Glyph = [
  /* @__PURE__ */ path("M4.5 4V20", { ink: "accent" }),
  /* @__PURE__ */ path("M9.5 5.75V18.25M14.5 7.5V16.5M19.5 9V15"),
];

/** A room's answer to a clap: the sound straight, its first reflections, the tail dying away. */
export const reverb: Glyph = [
  /* @__PURE__ */ path("M3.25 3.5V20.5", { ink: "accent" }),
  /* @__PURE__ */ path(
    "M6.25 6.5V17.5M8.75 7.5V16.5M11.25 8.6V15.4M13.15 9.77V14.23M15.05 10.54V13.46M16.95 11.04V12.96M18.85 11.37V12.63M20.75 11.59V12.41"
  ),
];

/** A wave driven until it clips: its crests cut off flat, and what was cut, lifted off it. */
export const distortion: Glyph = [
  /* @__PURE__ */ path(
    "M3.55 6.57L3.55 6.57L4 5.61L4.43 4.75L4.87 3.98L5.31 3.33L5.75 2.81L6.19 2.44L6.63 2.21L7.07 2.13L7.5 2.21L7.94 2.44L8.38 2.81L8.82 3.33L9.26 3.98L9.7 4.75L10.13 5.61L10.58 6.57ZM 13.42 17.43L13.42 17.43L13.87 18.39L14.3 19.25L14.74 20.02L15.18 20.67L15.62 21.19L16.06 21.56L16.5 21.79L16.94 21.87L17.37 21.79L17.81 21.56L18.25 21.19L18.69 20.67L19.13 20.02L19.57 19.25L20 18.39L20.45 17.43 Z",
    { ink: "accent", kind: "fill" }
  ),
  /* @__PURE__ */ path(
    "M2.13 12L2.38 11.38L2.62 10.77L2.87 10.15L3.12 9.56L3.36 8.98L3.61 8.55L3.86 8.55L4.1 8.55L4.35 8.55L4.6 8.55L4.84 8.55L5.09 8.55L5.34 8.55L5.58 8.55L5.83 8.55L6.08 8.55L6.32 8.55L6.57 8.55L6.82 8.55L7.07 8.55L7.31 8.55L7.56 8.55L7.81 8.55L8.05 8.55L8.3 8.55L8.55 8.55L8.79 8.55L9.04 8.55L9.29 8.55L9.53 8.55L9.78 8.55L10.03 8.55L10.27 8.55L10.52 8.55L10.77 8.98L11.01 9.56L11.26 10.15L11.51 10.77L11.75 11.38L12 12L12.25 12.62L12.49 13.23L12.74 13.85L12.99 14.44L13.23 15.02L13.48 15.45L13.73 15.45L13.97 15.45L14.22 15.45L14.47 15.45L14.71 15.45L14.96 15.45L15.21 15.45L15.45 15.45L15.7 15.45L15.95 15.45L16.19 15.45L16.44 15.45L16.69 15.45L16.94 15.45L17.18 15.45L17.43 15.45L17.68 15.45L17.92 15.45L18.17 15.45L18.42 15.45L18.66 15.45L18.91 15.45L19.16 15.45L19.4 15.45L19.65 15.45L19.9 15.45L20.14 15.45L20.39 15.45L20.64 15.02L20.88 14.44L21.13 13.85L21.38 13.23L21.62 12.62L21.87 12",
    { width: 1.75 }
  ),
];

/** A limiter: a sound's peaks held under its ceiling, above and below. */
export const limiter: Glyph = [
  /* @__PURE__ */ path(
    "M4 9.5V14.5M7.25 7.5V16.5M10.5 9V15M13.75 7.5V16.5M17 7.5V16.5M20.25 10V14"
  ),
  /* @__PURE__ */ path("M2.5 6.25H21.5M2.5 17.75H21.5", { ink: "accent" }),
];

/** A gate's curve: shut under its threshold, one to one over it, the line it would have gone on dashed. */
export const gate: Glyph = [
  /* @__PURE__ */ path("M2.13 2.13V21.87H21.87", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path("M2.13 21.87L10.03 13.97", {
    ink: "soft",
    kind: "dash",
    width: 1.25,
  }),
  /* @__PURE__ */ path(
    "M2.13 21.87L2.46 21.87L2.79 21.87L3.12 21.87L3.44 21.87L3.78 21.87L4.1 21.87L4.43 21.87L4.77 21.87L5.09 21.87L5.42 21.87L5.75 21.87L6.08 21.87L6.4 21.87L6.74 21.87L7.07 21.87L7.39 21.87L7.73 21.87L8.05 21.87L8.38 20.56L8.71 19.23L9.04 17.92L9.36 16.61L9.7 15.29L10.03 13.97L10.35 13.65L10.69 13.31L11.01 12.99L11.34 12.66L11.67 12.33L12 12L12.33 11.67L12.66 11.34L12.99 11.01L13.31 10.69L13.65 10.35L13.97 10.03L14.3 9.7L14.64 9.36L14.96 9.04L15.29 8.71L15.62 8.38L15.95 8.05L16.27 7.73L16.61 7.39L16.94 7.07L17.26 6.74L17.6 6.4L17.92 6.08L18.25 5.75L18.58 5.42L18.91 5.09L19.23 4.77L19.57 4.43L19.9 4.1L20.22 3.78L20.56 3.44L20.88 3.12L21.21 2.79L21.54 2.46L21.87 2.13",
    { width: 1.75 }
  ),
  /* @__PURE__ */ circle(10.03, 13.97, 3, { cut: true }),
  /* @__PURE__ */ path("M10.03 13.97h0", { ink: "accent", width: 3.5 }),
];

/** A de-esser: the response flat, cut where a voice's s hisses, and the cut being made. */
export const deEsser: Glyph = [
  /* @__PURE__ */ path("M2.13 7.81H21.87", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path(
    "M2.13 7.81L2.54 7.81L2.95 7.81L3.36 7.81L3.78 7.81L4.18 7.81L4.6 7.81L5.01 7.81L5.42 7.81L5.83 7.81L6.25 7.81L6.65 7.81L7.07 7.81L7.48 7.81L7.88 7.81L8.3 7.81L8.71 7.81L9.12 7.81L9.53 7.81L9.95 7.81L10.35 7.81L10.77 7.81L11.18 7.81L11.59 7.81L12 7.81L12.41 7.81L12.82 7.81L13.23 7.81L13.65 7.81L14.05 7.81L14.47 7.81L14.88 7.81L15.29 7.83L15.7 7.88L16.12 8.04L16.52 8.47L16.94 9.4L17.35 10.93L17.75 12.88L18.17 14.56L18.58 15.22L18.99 14.49L19.4 12.77L19.82 10.84L20.22 9.33L20.64 8.44L21.05 8.03L21.46 7.87L21.87 7.82",
    { width: 1.75 }
  ),
  /* @__PURE__ */ circle(18.57, 15.22, 3, { cut: true }),
  /* @__PURE__ */ path("M18.57 15.22h0", { ink: "accent", width: 3.5 }),
];

/** A chorus: the same wave, played again a little out of step, twice. */
export const chorus: Glyph = [
  /* @__PURE__ */ path(
    "M2.13 8.9L2.46 8.13L2.79 7.47L3.12 6.92L3.44 6.49L3.78 6.22L4.1 6.09L4.43 6.11L4.77 6.29L5.09 6.61L5.42 7.08L5.75 7.68L6.08 8.38L6.4 9.18L6.74 10.05L7.07 10.97L7.39 11.92L7.73 12.87L8.05 13.8L8.38 14.67L8.71 15.49L9.04 16.21L9.36 16.83L9.7 17.31L10.03 17.67L10.35 17.87L10.69 17.92L11.01 17.81L11.34 17.57L11.67 17.17L12 16.64L12.33 15.99L12.66 15.24L12.99 14.4L13.31 13.5L13.65 12.56L13.97 11.61L14.3 10.67L14.64 9.76L14.96 8.9L15.29 8.13L15.62 7.47L15.95 6.92L16.27 6.49L16.61 6.22L16.94 6.09L17.26 6.11L17.6 6.29L17.92 6.61L18.25 7.08L18.58 7.68L18.91 8.38L19.23 9.18L19.57 10.05L19.9 10.97L20.22 11.92L20.56 12.87L20.88 13.8L21.21 14.67L21.54 15.49L21.87 16.21M2.13 15.1L2.46 14.24L2.79 13.33L3.12 12.39L3.44 11.44L3.78 10.5L4.1 9.6L4.43 8.76L4.77 8.01L5.09 7.36L5.42 6.83L5.75 6.43L6.08 6.19L6.4 6.08L6.74 6.13L7.07 6.33L7.39 6.69L7.73 7.17L8.05 7.79L8.38 8.51L8.71 9.33L9.04 10.2L9.36 11.13L9.7 12.08L10.03 13.03L10.35 13.95L10.69 14.82L11.01 15.62L11.34 16.32L11.67 16.92L12 17.39L12.33 17.71L12.66 17.89L12.99 17.91L13.31 17.78L13.65 17.51L13.97 17.08L14.3 16.53L14.64 15.87L14.96 15.1L15.29 14.24L15.62 13.33L15.95 12.39L16.27 11.44L16.61 10.5L16.94 9.6L17.26 8.76L17.6 8.01L17.92 7.36L18.25 6.83L18.58 6.43L18.91 6.19L19.23 6.08L19.57 6.13L19.9 6.33L20.22 6.69L20.56 7.17L20.88 7.79L21.21 8.51L21.54 9.33L21.87 10.2",
    { ink: "soft", width: 1.25 }
  ),
  /* @__PURE__ */ path(
    "M2.13 12L2.46 11.05L2.79 10.12L3.12 9.25L3.44 8.45L3.78 7.73L4.1 7.12L4.43 6.65L4.77 6.31L5.09 6.12L5.42 6.08L5.75 6.2L6.08 6.46L6.4 6.87L6.74 7.41L7.07 8.07L7.39 8.83L7.73 9.68L8.05 10.58L8.38 11.53L8.71 12.47L9.04 13.42L9.36 14.32L9.7 15.17L10.03 15.93L10.35 16.59L10.69 17.13L11.01 17.54L11.34 17.8L11.67 17.92L12 17.88L12.33 17.69L12.66 17.35L12.99 16.88L13.31 16.27L13.65 15.55L13.97 14.75L14.3 13.88L14.64 12.95L14.96 12L15.29 11.05L15.62 10.12L15.95 9.25L16.27 8.45L16.61 7.73L16.94 7.12L17.26 6.65L17.6 6.31L17.92 6.12L18.25 6.08L18.58 6.2L18.91 6.46L19.23 6.87L19.57 7.41L19.9 8.07L20.22 8.83L20.56 9.68L20.88 10.58L21.21 11.53L21.54 12.47L21.87 13.42",
    { ink: "accent", width: 1.75 }
  ),
];

/** A flanger: a comb of notches across the sound, close and regular. */
export const flanger: Glyph = [
  /* @__PURE__ */ path("M2 6H22", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path(
    "M2 6L2.13 6.01L2.25 6.06L2.38 6.13L2.5 6.22L2.63 6.35L2.75 6.51L2.88 6.69L3 6.91L3.13 7.15L3.25 7.43L3.38 7.74L3.5 8.09L3.63 8.47L3.75 8.89L3.88 9.35L4 9.86L4.13 10.43L4.25 11.06L4.38 11.77L4.5 12.59L4.63 13.57L4.75 14.87L4.88 18L5 14.87L5.13 13.57L5.25 12.59L5.38 11.77L5.5 11.06L5.63 10.43L5.75 9.86L5.88 9.35L6 8.89L6.13 8.47L6.25 8.09L6.38 7.74L6.5 7.43L6.63 7.15L6.75 6.91L6.88 6.69L7 6.51L7.13 6.35L7.25 6.22L7.38 6.13L7.5 6.06L7.63 6.01L7.75 6L7.88 6.01L8 6.06L8.13 6.13L8.25 6.22L8.38 6.35L8.5 6.51L8.63 6.69L8.75 6.91L8.88 7.15L9 7.43L9.13 7.74L9.25 8.09L9.38 8.47L9.5 8.89L9.63 9.35L9.75 9.86L9.88 10.43L10 11.06L10.13 11.77L10.25 12.59L10.38 13.57L10.5 14.87L10.63 18L10.75 14.87L10.88 13.57L11 12.59L11.13 11.77L11.25 11.06L11.38 10.43L11.5 9.86L11.63 9.35L11.75 8.89L11.88 8.47L12 8.09L12.13 7.74L12.25 7.43L12.38 7.15L12.5 6.91L12.63 6.69L12.75 6.51L12.88 6.35L13 6.22L13.13 6.13L13.25 6.06L13.38 6.01L13.5 6L13.63 6.01L13.75 6.06L13.88 6.13L14 6.22L14.13 6.35L14.25 6.51L14.38 6.69L14.5 6.91L14.63 7.15L14.75 7.43L14.88 7.74L15 8.09L15.13 8.47L15.25 8.89L15.38 9.35L15.5 9.86L15.63 10.43L15.75 11.06L15.88 11.77L16 12.59L16.13 13.57L16.25 14.87L16.38 18L16.5 14.87L16.63 13.57L16.75 12.59L16.88 11.77L17 11.06L17.13 10.43L17.25 9.86L17.38 9.35L17.5 8.89L17.63 8.47L17.75 8.09L17.88 7.74L18 7.43L18.13 7.15L18.25 6.91L18.38 6.69L18.5 6.51L18.63 6.35L18.75 6.22L18.88 6.13L19 6.06L19.13 6.01L19.25 6L19.38 6.01L19.5 6.06L19.63 6.13L19.75 6.22L19.88 6.35L20 6.51L20.13 6.69L20.25 6.91L20.38 7.15L20.5 7.43L20.63 7.74L20.75 8.09L20.88 8.47L21 8.89L21.13 9.35L21.25 9.86L21.38 10.43L21.5 11.06L21.63 11.77L21.75 12.59L21.88 13.57L22 14.87",
    { ink: "accent" }
  ),
];

/** A phaser: two notches in the sound, wide and far apart. */
export const phaser: Glyph = [
  /* @__PURE__ */ path("M2.13 6.57H21.87", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path(
    "M2.13 6.57L2.3 6.57L2.46 6.57L2.62 6.57L2.79 6.57L2.95 6.57L3.12 6.57L3.28 6.57L3.44 6.57L3.61 6.57L3.78 6.57L3.94 6.57L4.1 6.57L4.27 6.57L4.43 6.57L4.6 6.58L4.77 6.6L4.92 6.63L5.09 6.67L5.26 6.74L5.42 6.85L5.58 7.01L5.75 7.24L5.91 7.55L6.08 7.98L6.25 8.52L6.4 9.2L6.57 10.01L6.74 10.95L6.9 11.98L7.07 13.08L7.23 14.18L7.39 15.22L7.56 16.12L7.73 16.82L7.88 17.27L8.05 17.42L8.22 17.27L8.38 16.82L8.55 16.12L8.71 15.22L8.87 14.18L9.04 13.08L9.21 11.98L9.36 10.95L9.53 10.01L9.7 9.2L9.86 8.52L10.03 7.98L10.19 7.55L10.35 7.24L10.52 7.01L10.69 6.85L10.85 6.74L11.01 6.67L11.18 6.63L11.34 6.6L11.51 6.58L11.67 6.57L11.83 6.57L12 6.57L12.17 6.57L12.33 6.57L12.49 6.58L12.66 6.6L12.82 6.63L12.99 6.67L13.15 6.74L13.31 6.85L13.48 7.01L13.65 7.24L13.81 7.55L13.97 7.98L14.14 8.52L14.3 9.2L14.47 10.01L14.64 10.95L14.79 11.98L14.96 13.08L15.13 14.18L15.29 15.22L15.45 16.12L15.62 16.82L15.78 17.27L15.95 17.42L16.12 17.27L16.27 16.82L16.44 16.12L16.61 15.22L16.77 14.18L16.94 13.08L17.1 11.98L17.26 10.95L17.43 10.01L17.6 9.2L17.75 8.52L17.92 7.98L18.09 7.55L18.25 7.24L18.42 7.01L18.58 6.85L18.74 6.74L18.91 6.67L19.08 6.63L19.23 6.6L19.4 6.58L19.57 6.57L19.73 6.57L19.9 6.57L20.06 6.57L20.22 6.57L20.39 6.57L20.56 6.57L20.72 6.57L20.88 6.57L21.05 6.57L21.21 6.57L21.38 6.57L21.54 6.57L21.7 6.57L21.87 6.57",
    { ink: "accent", width: 1.75 }
  ),
];

/** A tremolo: a sound whose level rises and falls, slowly, over and over. */
export const tremolo: Glyph = [
  /* @__PURE__ */ path(
    "M2.5 4.93L2.82 4.77L3.13 4.76L3.45 4.9L3.77 5.17L4.08 5.57L4.4 6.07L4.72 6.66L5.03 7.3L5.35 7.96L5.67 8.61L5.98 9.22L6.3 9.76L6.62 10.2L6.93 10.52L7.25 10.7L7.57 10.75L7.88 10.64L8.2 10.4L8.52 10.03L8.83 9.54L9.15 8.97L9.47 8.34L9.78 7.68L10.1 7.02L10.42 6.4L10.73 5.85L11.05 5.39L11.37 5.04L11.68 4.82L12 4.75L12.32 4.82L12.63 5.04L12.95 5.39L13.27 5.85L13.58 6.4L13.9 7.02L14.22 7.68L14.53 8.34L14.85 8.97L15.17 9.54L15.48 10.03L15.8 10.4L16.12 10.64L16.43 10.75L16.75 10.7L17.07 10.52L17.38 10.2L17.7 9.76L18.02 9.22L18.33 8.61L18.65 7.96L18.97 7.3L19.28 6.66L19.6 6.07L19.92 5.57L20.23 5.17L20.55 4.9L20.87 4.76L21.18 4.77L21.5 4.93M2.5 19.07L2.82 19.23L3.13 19.24L3.45 19.1L3.77 18.83L4.08 18.43L4.4 17.93L4.72 17.34L5.03 16.7L5.35 16.04L5.67 15.39L5.98 14.78L6.3 14.24L6.62 13.8L6.93 13.48L7.25 13.3L7.57 13.25L7.88 13.36L8.2 13.6L8.52 13.97L8.83 14.46L9.15 15.03L9.47 15.66L9.78 16.32L10.1 16.98L10.42 17.6L10.73 18.15L11.05 18.61L11.37 18.96L11.68 19.18L12 19.25L12.32 19.18L12.63 18.96L12.95 18.61L13.27 18.15L13.58 17.6L13.9 16.98L14.22 16.32L14.53 15.66L14.85 15.03L15.17 14.46L15.48 13.97L15.8 13.6L16.12 13.36L16.43 13.25L16.75 13.3L17.07 13.48L17.38 13.8L17.7 14.24L18.02 14.78L18.33 15.39L18.65 16.04L18.97 16.7L19.28 17.34L19.6 17.93L19.92 18.43L20.23 18.83L20.55 19.1L20.87 19.24L21.18 19.23L21.5 19.07",
    { ink: "soft", width: 1.25 }
  ),
  /* @__PURE__ */ path(
    "M3 6.25V17.75M5.25 8.75V15.25M7.5 11.25V12.75M9.75 8.75V15.25M12 6.25V17.75M14.25 8.75V15.25M16.5 11.25V12.75M18.75 8.75V15.25M21 6.25V17.75",
    { ink: "accent" }
  ),
];

/** A bitcrusher: the wave, held in steps, coarse in time and in level. */
export const bitcrusher: Glyph = [
  /* @__PURE__ */ path(
    "M2 12L2.33 11.27L2.67 10.54L3 9.84L3.33 9.15L3.67 8.5L4 7.89L4.33 7.32L4.67 6.8L5 6.34L5.33 5.94L5.67 5.61L6 5.34L6.33 5.15L6.67 5.04L7 5L7.33 5.04L7.67 5.15L8 5.34L8.33 5.61L8.67 5.94L9 6.34L9.33 6.8L9.67 7.32L10 7.89L10.33 8.5L10.67 9.15L11 9.84L11.33 10.54L11.67 11.27L12 12L12.33 12.73L12.67 13.46L13 14.16L13.33 14.85L13.67 15.5L14 16.11L14.33 16.68L14.67 17.2L15 17.66L15.33 18.06L15.67 18.39L16 18.66L16.33 18.85L16.67 18.96L17 19L17.33 18.96L17.67 18.85L18 18.66L18.33 18.39L18.67 18.06L19 17.66L19.33 17.2L19.67 16.68L20 16.11L20.33 15.5L20.67 14.85L21 14.16L21.33 13.46L21.67 12.73L22 12",
    { ink: "soft", width: 1.25 }
  ),
  /* @__PURE__ */ path(
    "M2 10H4.5L4.5 6H7L7 6H9.5L9.5 10H12L12 14H14.5L14.5 18H17L17 18H19.5L19.5 14H22",
    { ink: "accent" }
  ),
];

/** A vocoder: a voice, and the synth it gives its words to. */
export const vocoder: Glyph = [
  /* @__PURE__ */ rect(3.75, 5.25, 5, 9, 2.5),
  /* @__PURE__ */ path(
    "M2.5 11.5A3.75 3.75 0 0 0 10 11.5M6.25 15.25V18.75M3.75 18.75H8.75"
  ),
  /* @__PURE__ */ path(
    "M12.5 17.25L15.5 10.75V17.25L18.5 10.75V17.25L21.5 10.75V17.25",
    { ink: "accent" }
  ),
];

/** An LFO: a slow wave, and the value it gives now. */
export const lfo: Glyph = [
  /* @__PURE__ */ path("M2.13 12H21.87", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path(
    "M2.13 12L2.38 11.32L2.62 10.65L2.87 10L3.12 9.35L3.36 8.74L3.61 8.16L3.86 7.62L4.1 7.11L4.35 6.66L4.6 6.26L4.84 5.91L5.09 5.61L5.34 5.39L5.58 5.22L5.83 5.12L6.08 5.09L6.32 5.12L6.57 5.22L6.82 5.39L7.07 5.61L7.31 5.91L7.56 6.26L7.81 6.66L8.05 7.11L8.3 7.62L8.55 8.16L8.79 8.74L9.04 9.35L9.29 10L9.53 10.65L9.78 11.32L10.03 12L10.27 12.68L10.52 13.35L10.77 14L11.01 14.65L11.26 15.26L11.51 15.84L11.75 16.38L12 16.89L12.25 17.34L12.49 17.74L12.74 18.09L12.99 18.39L13.23 18.61L13.48 18.78L13.73 18.88L13.97 18.91L14.22 18.88L14.47 18.78L14.71 18.61L14.96 18.39L15.21 18.09L15.45 17.74L15.7 17.34L15.95 16.89L16.19 16.38L16.44 15.84L16.69 15.26L16.94 14.65L17.18 14L17.43 13.35L17.68 12.68L17.92 12L18.17 11.32L18.42 10.65L18.66 10L18.91 9.35L19.16 8.74L19.4 8.16L19.65 7.62L19.9 7.11L20.14 6.66L20.39 6.26L20.64 5.91L20.88 5.61L21.13 5.39L21.38 5.22L21.62 5.12L21.87 5.09",
    { width: 1.75 }
  ),
  /* @__PURE__ */ circle(8.05, 7.11, 3, { cut: true }),
  /* @__PURE__ */ path("M8.05 7.11h0", { ink: "accent", width: 3.5 }),
];

/** A sidechain: each hit of the key, and the sound ducking under it. */
export const sidechain: Glyph = [
  /* @__PURE__ */ path("M4.5 4V11M12 4V11M19.5 4V11", { ink: "accent" }),
  /* @__PURE__ */ path(
    "M2 15.52L2.17 15.48L2.33 15.44L2.5 15.41L2.67 15.38L2.83 15.35L3 15.33L3.17 15.3L3.33 15.28L3.5 15.26L3.67 15.24L3.83 15.22L4 15.21L4.17 15.19L4.33 15.18L4.5 20L4.67 19.64L4.83 19.3L5 18.98L5.17 18.69L5.33 18.42L5.5 18.17L5.67 17.94L5.83 17.73L6 17.53L6.17 17.34L6.33 17.17L6.5 17.01L6.67 16.87L6.83 16.73L7 16.6L7.17 16.49L7.33 16.38L7.5 16.28L7.67 16.19L7.83 16.1L8 16.02L8.17 15.94L8.33 15.88L8.5 15.81L8.67 15.75L8.83 15.7L9 15.65L9.17 15.6L9.33 15.56L9.5 15.52L9.67 15.48L9.83 15.44L10 15.41L10.17 15.38L10.33 15.35L10.5 15.33L10.67 15.3L10.83 15.28L11 15.26L11.17 15.24L11.33 15.22L11.5 15.21L11.67 15.19L11.83 15.18L12 20L12.17 19.64L12.33 19.3L12.5 18.98L12.67 18.69L12.83 18.42L13 18.17L13.17 17.94L13.33 17.73L13.5 17.53L13.67 17.34L13.83 17.17L14 17.01L14.17 16.87L14.33 16.73L14.5 16.6L14.67 16.49L14.83 16.38L15 16.28L15.17 16.19L15.33 16.1L15.5 16.02L15.67 15.94L15.83 15.88L16 15.81L16.17 15.75L16.33 15.7L16.5 15.65L16.67 15.6L16.83 15.56L17 15.52L17.17 15.48L17.33 15.44L17.5 15.41L17.67 15.38L17.83 15.35L18 15.33L18.17 15.3L18.33 15.28L18.5 15.26L18.67 15.24L18.83 15.22L19 15.21L19.17 15.19L19.33 15.18L19.5 20L19.67 19.64L19.83 19.3L20 18.98L20.17 18.69L20.33 18.42L20.5 18.17L20.67 17.94L20.83 17.73L21 17.53L21.17 17.34L21.33 17.17L21.5 17.01L21.67 16.87L21.83 16.73L22 16.6"
  ),
];

/** An expander's curve: steeper than one to one either side of the threshold, the line it would have gone on dashed. */
export const expander: Glyph = [
  /* @__PURE__ */ path("M2.13 2.13V21.87H21.87", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path("M2.13 21.87L21.87 2.13", {
    ink: "soft",
    kind: "dash",
    width: 1.25,
  }),
  /* @__PURE__ */ path(
    "M2.13 21.87L2.46 21.87L2.79 21.87L3.12 21.87L3.44 21.87L3.78 21.87L4.1 21.87L4.43 21.87L4.77 21.87L5.09 21.87L5.42 21.87L5.75 21.87L6.08 21.87L6.4 21.79L6.74 21.21L7.07 20.64L7.39 20.06L7.73 19.48L8.05 18.91L8.38 18.34L8.71 17.75L9.04 17.18L9.36 16.61L9.7 16.03L10.03 15.45L10.35 14.88L10.69 14.3L11.01 13.73L11.34 13.15L11.67 12.57L12 12L12.33 11.43L12.66 10.85L12.99 10.27L13.31 9.7L13.65 9.12L13.97 8.55L14.3 7.97L14.64 7.39L14.96 6.82L15.29 6.25L15.62 5.66L15.95 5.09L16.27 4.52L16.61 3.94L16.94 3.36L17.26 2.79L17.6 2.21L17.92 2.13L18.25 2.13L18.58 2.13L18.91 2.13L19.23 2.13L19.57 2.13L19.9 2.13L20.22 2.13L20.56 2.13L20.88 2.13L21.21 2.13L21.54 2.13L21.87 2.13",
    { width: 1.75 }
  ),
  /* @__PURE__ */ circle(12, 12, 3, { cut: true }),
  /* @__PURE__ */ path("M12 12h0", { ink: "accent", width: 3.5 }),
];

/** A compander's curve, drawn by its points: the quiet parts turned down, the loud ones held under, the line it would have gone on dashed. */
export const compander: Glyph = [
  /* @__PURE__ */ path("M2.13 2.2V21.55H21.49", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path("M2.13 21.55L21.49 2.2", {
    ink: "soft",
    kind: "dash",
    width: 1.25,
  }),
  /* @__PURE__ */ path("M2.13 21.55L8.59 18.97L16.97 6.72L21.49 4.78", {
    width: 1.75,
  }),
  /* @__PURE__ */ circle(8.59, 18.97, 2.5, { cut: true }),
  /* @__PURE__ */ circle(21.49, 4.78, 2.5, { cut: true }),
  /* @__PURE__ */ path("M8.59 18.97h0M21.49 4.78h0", { width: 2.5 }),
  /* @__PURE__ */ circle(16.97, 6.72, 3, { cut: true }),
  /* @__PURE__ */ path("M16.97 6.72h0", { ink: "accent", width: 3.5 }),
];

/** An unlimiter: a sound's ceiling, above and below, and the attacks it had flattened given back over it. */
export const unlimiter: Glyph = [
  /* @__PURE__ */ path("M2.5 6.75H21.5M2.5 17.25H21.5", {
    ink: "soft",
    kind: "dash",
    width: 1.25,
  }),
  /* @__PURE__ */ path("M7.25 8.5V15.5M10.5 9V15M17 8.25V15.75M20.25 10V14"),
  /* @__PURE__ */ path("M4 3.5V20.5M13.75 4V20", { ink: "accent" }),
];

/** A multiband compressor: the sound split in three bands, the middle one turned down under where it was. */
export const multiband: Glyph = [
  /* @__PURE__ */ path(
    "M2 5.79L2.12 5.62L2.24 5.43L2.36 5.24L2.48 5.04L2.6 4.85L2.72 4.66L2.84 4.49L2.96 4.34L3.08 4.21L3.2 4.1L3.32 4.03L3.44 4L3.56 3.99L3.68 4.03L3.8 4.1L3.92 4.2L4.04 4.34L4.16 4.51L4.28 4.71L4.4 4.93L4.52 5.17L4.64 5.43L4.76 5.69L4.88 5.96L4.99 6.23L5.11 6.49L5.23 6.74L5.35 6.97L5.47 7.17L5.59 7.35L5.71 7.5L5.83 7.62L5.95 7.7L6.07 7.74L6.19 7.75L6.31 7.71L6.43 7.66L6.55 7.57L6.67 7.45L6.79 7.29L6.91 7.13L7.03 6.95L7.15 6.76L7.27 6.56L7.39 6.36L7.51 6.17L7.63 6L7.75 5.84V20.02H2ZM 16.25 10.44L16.37 10.3L16.49 10.16L16.61 9.99L16.73 9.79L16.85 9.61L16.97 9.41L17.09 9.21L17.21 9.03L17.33 8.85L17.45 8.7L17.57 8.57L17.69 8.46L17.81 8.38L17.93 8.35L18.05 8.34L18.17 8.37L18.29 8.44L18.41 8.54L18.53 8.68L18.65 8.85L18.77 9.04L18.89 9.26L19.01 9.5L19.13 9.76L19.24 10.02L19.36 10.29L19.48 10.55L19.6 10.82L19.72 11.07L19.84 11.29L19.96 11.51L20.08 11.69L20.2 11.84L20.32 11.96L20.44 12.04L20.56 12.09L20.68 12.1L20.8 12.08L20.92 12.02L21.04 11.93L21.16 11.8L21.28 11.66L21.4 11.5L21.52 11.32L21.64 11.12L21.76 10.93L21.88 10.73L22 10.54V20.02H16.25 Z",
    { ink: "soft", kind: "fill" }
  ),
  /* @__PURE__ */ path(
    "M9.25 11.42L9.36 11.66L9.48 11.9L9.59 12.16L9.71 12.41L9.82 12.67L9.94 12.92L10.05 13.16L10.17 13.38L10.28 13.58L10.4 13.76L10.51 13.91L10.63 14.03L10.74 14.12L10.85 14.18L10.97 14.2L11.08 14.19L11.2 14.15L11.31 14.08L11.43 13.98L11.54 13.85L11.66 13.71L11.77 13.54L11.89 13.37L12 13.18L12.11 12.99L12.23 12.8L12.34 12.62L12.46 12.45L12.57 12.29L12.69 12.17L12.8 12.04L12.92 11.96L13.03 11.91L13.15 11.88L13.26 11.9L13.38 11.94L13.49 12.02L13.6 12.12L13.72 12.26L13.83 12.43L13.95 12.62L14.06 12.83L14.18 13.05L14.29 13.3L14.41 13.55L14.52 13.82L14.64 14.07L14.75 14.32V20.02H9.25 Z",
    { ink: "accent", kind: "fill" }
  ),
  /* @__PURE__ */ path(
    "M9.25 6.42L9.59 7.16L9.94 7.92L10.28 8.58L10.63 9.03L10.97 9.2L11.31 9.08L11.66 8.71L12 8.18L12.34 7.62L12.69 7.17L13.03 6.91L13.38 6.94L13.72 7.26L14.06 7.83L14.41 8.55L14.75 9.32",
    { ink: "soft", kind: "dash", width: 1.25 }
  ),
];

/** A transient shaper: a hit, its attack raised and what rings after it shortened, over the hit as it was. */
export const transient: Glyph = [
  /* @__PURE__ */ path(
    "M9 9.5L9.27 10.11L9.54 10.68L9.81 11.22L10.08 11.74L10.35 12.23L10.63 12.69L10.9 13.13L11.17 13.54L11.44 13.94L11.71 14.31L11.98 14.66L12.25 15L12.52 15.31L12.79 15.61L13.06 15.9L13.33 16.17L13.6 16.42L13.88 16.66L14.15 16.89L14.42 17.11L14.69 17.31L14.96 17.51L15.23 17.69L15.5 17.87L15.77 18.03L16.04 18.19L16.31 18.34L16.58 18.48L16.85 18.61L17.13 18.74L17.4 18.85L17.67 18.97L17.94 19.08L18.21 19.18L18.48 19.27L18.75 19.36L19.02 19.45L19.29 19.53L19.56 19.61L19.83 19.68L20.1 19.75L20.38 19.82L20.65 19.88L20.92 19.94L21.19 20L21.46 20.05L21.73 20.1L22 20.15V21H9Z",
    { ink: "soft", kind: "fill" }
  ),
  /* @__PURE__ */ path(
    "M2 21H9V3.5L9 3.5L9.22 4.95L9.43 6.28L9.65 7.51L9.87 8.63L10.08 9.65L10.3 10.6L10.52 11.46L10.73 12.25L10.95 12.98L11.17 13.64L11.38 14.25L11.6 14.81L11.82 15.33L12.03 15.8L12.25 16.23L12.47 16.63L12.68 16.99L12.9 17.32L13.12 17.63L13.33 17.91L13.55 18.16L13.77 18.4L13.98 18.62L14.2 18.81L14.42 19L14.63 19.16L14.85 19.31L15.07 19.45L15.28 19.58L15.5 19.7L15.72 19.81L15.93 19.91L16.15 20L16.37 20.08L16.58 20.16L16.8 20.23L17.02 20.29L17.23 20.35L17.45 20.4L17.67 20.45L17.88 20.5L18.1 20.54L18.32 20.58L18.53 20.61L18.75 20.65L18.97 20.68L19.18 20.7L19.4 20.73L19.62 20.75L19.83 20.77L20.05 20.79L20.27 20.81L20.48 20.82L20.7 20.84L20.92 20.85L21.13 20.86L21.35 20.87L21.57 20.89L21.78 20.89L22 20.9"
  ),
  /* @__PURE__ */ circle(9, 3.5, 3, { cut: true }),
  /* @__PURE__ */ path("M9 3.5h0", { ink: "accent", width: 3.5 }),
];

/** An exciter: a sound's partials, and the new ones made over its highs. */
export const exciter: Glyph = [
  /* @__PURE__ */ path("M3 19.5V4.5M6 19.5V10.27M9 19.5V12.55M12 19.5V13.82"),
  /* @__PURE__ */ path("M15 19.5V10.5M18 19.5V12M21 19.5V13.5", {
    ink: "accent",
  }),
];

/** A bass enhancer: a bass's harmonics added, and the fundamental the ear hears from them. */
export const bassEnhancer: Glyph = [
  /* @__PURE__ */ path("M4.06 20.13V3.13", {
    ink: "accent",
    kind: "dash",
    width: 1.75,
  }),
  /* @__PURE__ */ path(
    "M8.06 20.13V7.13M12.06 20.13V9.63M16.06 20.13V12.13M20.06 20.13V14.63"
  ),
];

/** An auto pan: the sound swung from one speaker to the other and back. */
export const autoPan: Glyph = [
  /* @__PURE__ */ path("M3 5V19M21 5V19"),
  /* @__PURE__ */ path(
    "M12 3L12.71 3.23L13.4 3.45L14.08 3.67L14.72 3.9L15.33 4.13L15.9 4.35L16.41 4.58L16.85 4.8L17.23 5.03L17.54 5.25L17.77 5.47L17.93 5.7L18 5.92L17.98 6.15L17.88 6.38L17.71 6.6L17.45 6.83L17.12 7.05L16.71 7.28L16.24 7.5L15.71 7.72L15.13 7.95L14.51 8.18L13.85 8.4L13.17 8.63L12.47 8.85L11.76 9.07L11.06 9.3L10.37 9.53L9.7 9.75L9.07 9.97L8.47 10.2L7.93 10.43L7.44 10.65L7.01 10.88L6.65 11.1L6.37 11.32L6.17 11.55L6.04 11.78L6 12L6.04 12.22L6.17 12.45L6.37 12.68L6.65 12.9L7.01 13.13L7.44 13.35L7.93 13.57L8.47 13.8L9.07 14.03L9.7 14.25L10.37 14.47L11.06 14.7L11.76 14.93L12.47 15.15L13.17 15.38L13.85 15.6L14.51 15.82L15.13 16.05L15.71 16.27L16.24 16.5L16.71 16.73L17.12 16.95L17.45 17.18L17.71 17.4L17.88 17.63L17.98 17.85L18 18.07L17.93 18.3L17.77 18.52L17.54 18.75L17.23 18.98L16.85 19.2L16.41 19.43L15.9 19.65L15.33 19.88L14.72 20.1L14.08 20.32L13.4 20.55L12.71 20.77L12 21",
    { ink: "accent", width: 1.75 }
  ),
];

/** A vibe: the lamp that throbs inside it, lit. */
export const vibe: Glyph = [
  /* @__PURE__ */ path(
    "M9.25 17.25V15.5C7.25 14.25 5.75 12.25 5.75 9.5a6.25 6.25 0 0 1 12.5 0c0 2.75-1.5 4.75-3.5 6V17.25ZM9.75 20.75H14.25"
  ),
  /* @__PURE__ */ path("M10.25 13V10.25a1.75 1.75 0 0 1 3.5 0V13", {
    ink: "accent",
    width: 1.75,
  }),
];

/** A wah: its resonant band, and the way it is swept up and down the sound. */
export const wah: Glyph = [
  /* @__PURE__ */ path(
    "M2.13 20.42L2.34 20.14L2.54 19.86L2.75 19.58L2.95 19.31L3.16 19.02L3.36 18.74L3.57 18.47L3.78 18.19L3.99 17.91L4.18 17.63L4.39 17.35L4.6 17.07L4.8 16.79L5.01 16.5L5.22 16.23L5.42 15.94L5.62 15.66L5.83 15.38L6.04 15.09L6.25 14.81L6.45 14.52L6.65 14.22L6.86 13.94L7.07 13.64L7.27 13.35L7.48 13.05L7.69 12.75L7.88 12.45L8.09 12.13L8.3 11.82L8.51 11.5L8.71 11.16L8.92 10.83L9.12 10.48L9.33 10.13L9.53 9.75L9.74 9.36L9.95 8.95L10.15 8.51L10.35 8.04L10.56 7.54L10.77 7L10.97 6.41L11.18 5.76L11.39 5.06L11.59 4.36L11.79 3.79L12 3.56L12.21 3.8L12.41 4.38L12.62 5.07L12.82 5.77L13.03 6.42L13.23 7.01L13.44 7.55L13.65 8.05L13.86 8.52L14.05 8.95L14.26 9.37L14.47 9.76L14.67 10.13L14.88 10.49L15.09 10.84L15.29 11.17L15.49 11.5L15.7 11.83L15.91 12.14L16.12 12.45L16.32 12.75L16.52 13.06L16.73 13.36L16.94 13.65L17.14 13.95L17.35 14.23L17.56 14.52L17.75 14.81L17.96 15.09L18.17 15.38L18.38 15.66L18.58 15.95L18.79 16.23L18.99 16.51L19.2 16.79L19.4 17.08L19.61 17.35L19.82 17.64L20.02 17.91L20.22 18.19L20.43 18.48L20.64 18.75L20.84 19.03L21.05 19.31L21.26 19.58L21.46 19.87L21.66 20.15L21.87 20.42",
    { width: 1.75 }
  ),
  /* @__PURE__ */ path(
    "M8.55 17.88H15.45M10.27 16.15L8.55 17.88L10.27 19.6M13.73 16.15L15.45 17.88L13.73 19.6",
    { ink: "accent" }
  ),
];

/** A rotary speaker: its horn turning, and the way it turns. */
export const rotary: Glyph = [
  /* @__PURE__ */ path(
    "M12 11.25L17.5 9V15L12 12.75ZM12 11.25L6.5 9V15L12 12.75Z",
    { ink: "accent", kind: "fill" }
  ),
  /* @__PURE__ */ path(
    "M15.8 3.84A9 9 0 0 1 15.8 20.16M15.8 20.16l-0.5 -3M15.8 20.16l3 -0.75M8.2 20.16A9 9 0 0 1 8.2 3.84M8.2 3.84l0.5 3M8.2 3.84l-3 0.75"
  ),
];

/** A stutter: a slice of the sound caught, then played again and again, quieter each time. */
export const stutter: Glyph = [
  /* @__PURE__ */ path("M8.75 3.5V20.5M15.75 3.5V20.5", {
    ink: "soft",
    width: 1.25,
  }),
  /* @__PURE__ */ path("M3 8.5V15.5M5 5V19M7 7.5V16.5", { ink: "accent" }),
  /* @__PURE__ */ path(
    "M10.25 9.38V14.63M12.25 6.75V17.25M14.25 8.63V15.38M17.25 10.25V13.75M19.25 8.5V15.5M21.25 9.75V14.25"
  ),
];

/** A sine. */
export const waveSine: Glyph = [
  /* @__PURE__ */ path("M2.13 12H21.87", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path(
    "M2.13 12L2.18 11.88L2.23 11.76L2.28 11.65L2.33 11.54L2.38 11.42L2.43 11.3L2.48 11.19L2.52 11.07L2.57 10.95L2.62 10.85L2.67 10.73L2.72 10.61L2.77 10.5L2.82 10.38L2.87 10.27L2.92 10.15L2.97 10.05L3.02 9.94L3.07 9.82L3.12 9.71L3.17 9.6L3.22 9.49L3.27 9.38L3.31 9.28L3.36 9.17L3.41 9.06L3.46 8.95L3.51 8.85L3.56 8.74L3.61 8.64L3.66 8.54L3.71 8.44L3.76 8.33L3.81 8.23L3.86 8.13L3.91 8.03L3.96 7.93L4.01 7.83L4.05 7.75L4.1 7.65L4.15 7.56L4.2 7.46L4.25 7.37L4.3 7.28L4.35 7.19L4.4 7.1L4.45 7.02L4.5 6.94L4.55 6.85L4.6 6.77L4.65 6.68L4.7 6.6L4.75 6.52L4.79 6.44L4.84 6.37L4.89 6.3L4.94 6.23L4.99 6.15L5.04 6.08L5.09 6.01L5.14 5.94L5.19 5.88L5.24 5.81L5.29 5.75L5.34 5.69L5.39 5.62L5.44 5.57L5.49 5.52L5.54 5.46L5.58 5.41L5.63 5.35L5.68 5.3L5.73 5.25L5.78 5.21L5.83 5.16L5.88 5.12L5.93 5.07L5.98 5.03L6.03 4.99L6.08 4.96L6.13 4.92L6.18 4.89L6.23 4.86L6.28 4.83L6.32 4.8L6.37 4.78L6.42 4.76L6.47 4.73L6.52 4.71L6.57 4.69L6.62 4.67L6.67 4.66L6.72 4.65L6.77 4.63L6.82 4.62L6.87 4.61L6.92 4.61L6.97 4.6L7.02 4.6L7.07 4.6L7.11 4.6L7.16 4.6L7.21 4.61L7.26 4.61L7.31 4.62L7.36 4.63L7.41 4.65L7.46 4.66L7.51 4.67L7.56 4.69L7.61 4.71L7.66 4.73L7.71 4.76L7.76 4.78L7.81 4.8L7.85 4.83L7.9 4.86L7.95 4.89L8 4.92L8.05 4.96L8.1 4.99L8.15 5.03L8.2 5.07L8.25 5.12L8.3 5.16L8.35 5.21L8.4 5.25L8.45 5.3L8.5 5.35L8.55 5.41L8.59 5.46L8.64 5.52L8.69 5.57L8.74 5.62L8.79 5.69L8.84 5.75L8.89 5.81L8.94 5.88L8.99 5.94L9.04 6.01L9.09 6.08L9.14 6.15L9.19 6.23L9.24 6.3L9.29 6.37L9.34 6.44L9.38 6.52L9.43 6.6L9.48 6.68L9.53 6.77L9.58 6.85L9.63 6.94L9.68 7.02L9.73 7.1L9.78 7.19L9.83 7.28L9.88 7.37L9.93 7.46L9.98 7.56L10.03 7.65L10.08 7.75L10.12 7.83L10.17 7.93L10.22 8.03L10.27 8.13L10.32 8.23L10.37 8.33L10.42 8.44L10.47 8.54L10.52 8.64L10.57 8.74L10.62 8.85L10.67 8.95L10.72 9.06L10.77 9.17L10.82 9.28L10.86 9.38L10.91 9.49L10.96 9.6L11.01 9.71L11.06 9.82L11.11 9.94L11.16 10.05L11.21 10.15L11.26 10.27L11.31 10.38L11.36 10.5L11.41 10.61L11.46 10.73L11.51 10.85L11.56 10.95L11.61 11.07L11.65 11.19L11.7 11.3L11.75 11.42L11.8 11.54L11.85 11.65L11.9 11.76L11.95 11.88L12 12L12.05 12.12L12.1 12.24L12.15 12.35L12.2 12.46L12.25 12.58L12.3 12.7L12.35 12.81L12.39 12.93L12.44 13.05L12.49 13.15L12.54 13.27L12.59 13.39L12.64 13.5L12.69 13.62L12.74 13.73L12.79 13.85L12.84 13.95L12.89 14.06L12.94 14.18L12.99 14.29L13.04 14.4L13.09 14.51L13.14 14.62L13.18 14.72L13.23 14.83L13.28 14.94L13.33 15.05L13.38 15.15L13.43 15.26L13.48 15.36L13.53 15.46L13.58 15.56L13.63 15.67L13.68 15.77L13.73 15.87L13.78 15.97L13.83 16.07L13.88 16.17L13.92 16.25L13.97 16.35L14.02 16.44L14.07 16.54L14.12 16.63L14.17 16.72L14.22 16.81L14.27 16.9L14.32 16.98L14.37 17.06L14.42 17.15L14.47 17.23L14.52 17.32L14.57 17.4L14.62 17.48L14.66 17.56L14.71 17.63L14.76 17.7L14.81 17.77L14.86 17.85L14.91 17.92L14.96 17.99L15.01 18.06L15.06 18.12L15.11 18.19L15.16 18.25L15.21 18.31L15.26 18.38L15.31 18.43L15.36 18.48L15.41 18.54L15.45 18.59L15.5 18.65L15.55 18.7L15.6 18.75L15.65 18.79L15.7 18.84L15.75 18.88L15.8 18.93L15.85 18.97L15.9 19.01L15.95 19.04L16 19.08L16.05 19.11L16.1 19.14L16.15 19.17L16.19 19.2L16.24 19.22L16.29 19.24L16.34 19.27L16.39 19.29L16.44 19.31L16.49 19.33L16.54 19.34L16.59 19.35L16.64 19.37L16.69 19.38L16.74 19.39L16.79 19.39L16.84 19.4L16.89 19.4L16.94 19.4L16.98 19.4L17.03 19.4L17.08 19.39L17.13 19.39L17.18 19.38L17.23 19.37L17.28 19.35L17.33 19.34L17.38 19.33L17.43 19.31L17.48 19.29L17.53 19.27L17.58 19.24L17.63 19.22L17.68 19.2L17.72 19.17L17.77 19.14L17.82 19.11L17.87 19.08L17.92 19.04L17.97 19.01L18.02 18.97L18.07 18.93L18.12 18.88L18.17 18.84L18.22 18.79L18.27 18.75L18.32 18.7L18.37 18.65L18.42 18.59L18.46 18.54L18.51 18.48L18.56 18.43L18.61 18.38L18.66 18.31L18.71 18.25L18.76 18.19L18.81 18.12L18.86 18.06L18.91 17.99L18.96 17.92L19.01 17.85L19.06 17.77L19.11 17.7L19.16 17.63L19.21 17.56L19.25 17.48L19.3 17.4L19.35 17.32L19.4 17.23L19.45 17.15L19.5 17.06L19.55 16.98L19.6 16.9L19.65 16.81L19.7 16.72L19.75 16.63L19.8 16.54L19.85 16.44L19.9 16.35L19.95 16.25L19.99 16.17L20.04 16.07L20.09 15.97L20.14 15.87L20.19 15.77L20.24 15.67L20.29 15.56L20.34 15.46L20.39 15.36L20.44 15.26L20.49 15.15L20.54 15.05L20.59 14.94L20.64 14.83L20.69 14.72L20.73 14.62L20.78 14.51L20.83 14.4L20.88 14.29L20.93 14.18L20.98 14.06L21.03 13.95L21.08 13.85L21.13 13.73L21.18 13.62L21.23 13.5L21.28 13.39L21.33 13.27L21.38 13.15L21.43 13.05L21.48 12.93L21.52 12.81L21.57 12.7L21.62 12.58L21.67 12.46L21.72 12.35L21.77 12.24L21.82 12.12L21.87 12",
    { ink: "accent", width: 1.75 }
  ),
];

/** A square. */
export const waveSquare: Glyph = [
  /* @__PURE__ */ path("M2.13 12H21.87", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path(
    "M2.13 4.6L2.18 4.6L2.23 4.6L2.28 4.6L2.33 4.6L2.38 4.6L2.43 4.6L2.48 4.6L2.52 4.6L2.57 4.6L2.62 4.6L2.67 4.6L2.72 4.6L2.77 4.6L2.82 4.6L2.87 4.6L2.92 4.6L2.97 4.6L3.02 4.6L3.07 4.6L3.12 4.6L3.17 4.6L3.22 4.6L3.27 4.6L3.31 4.6L3.36 4.6L3.41 4.6L3.46 4.6L3.51 4.6L3.56 4.6L3.61 4.6L3.66 4.6L3.71 4.6L3.76 4.6L3.81 4.6L3.86 4.6L3.91 4.6L3.96 4.6L4.01 4.6L4.05 4.6L4.1 4.6L4.15 4.6L4.2 4.6L4.25 4.6L4.3 4.6L4.35 4.6L4.4 4.6L4.45 4.6L4.5 4.6L4.55 4.6L4.6 4.6L4.65 4.6L4.7 4.6L4.75 4.6L4.79 4.6L4.84 4.6L4.89 4.6L4.94 4.6L4.99 4.6L5.04 4.6L5.09 4.6L5.14 4.6L5.19 4.6L5.24 4.6L5.29 4.6L5.34 4.6L5.39 4.6L5.44 4.6L5.49 4.6L5.54 4.6L5.58 4.6L5.63 4.6L5.68 4.6L5.73 4.6L5.78 4.6L5.83 4.6L5.88 4.6L5.93 4.6L5.98 4.6L6.03 4.6L6.08 4.6L6.13 4.6L6.18 4.6L6.23 4.6L6.28 4.6L6.32 4.6L6.37 4.6L6.42 4.6L6.47 4.6L6.52 4.6L6.57 4.6L6.62 4.6L6.67 4.6L6.72 4.6L6.77 4.6L6.82 4.6L6.87 4.6L6.92 4.6L6.97 4.6L7.02 4.6L7.07 4.6L7.11 4.6L7.16 4.6L7.21 4.6L7.26 4.6L7.31 4.6L7.36 4.6L7.41 4.6L7.46 4.6L7.51 4.6L7.56 4.6L7.61 4.6L7.66 4.6L7.71 4.6L7.76 4.6L7.81 4.6L7.85 4.6L7.9 4.6L7.95 4.6L8 4.6L8.05 4.6L8.1 4.6L8.15 4.6L8.2 4.6L8.25 4.6L8.3 4.6L8.35 4.6L8.4 4.6L8.45 4.6L8.5 4.6L8.55 4.6L8.59 4.6L8.64 4.6L8.69 4.6L8.74 4.6L8.79 4.6L8.84 4.6L8.89 4.6L8.94 4.6L8.99 4.6L9.04 4.6L9.09 4.6L9.14 4.6L9.19 4.6L9.24 4.6L9.29 4.6L9.34 4.6L9.38 4.6L9.43 4.6L9.48 4.6L9.53 4.6L9.58 4.6L9.63 4.6L9.68 4.6L9.73 4.6L9.78 4.6L9.83 4.6L9.88 4.6L9.93 4.6L9.98 4.6L10.03 4.6L10.08 4.6L10.12 4.6L10.17 4.6L10.22 4.6L10.27 4.6L10.32 4.6L10.37 4.6L10.42 4.6L10.47 4.6L10.52 4.6L10.57 4.6L10.62 4.6L10.67 4.6L10.72 4.6L10.77 4.6L10.82 4.6L10.86 4.6L10.91 4.6L10.96 4.6L11.01 4.6L11.06 4.6L11.11 4.6L11.16 4.6L11.21 4.6L11.26 4.6L11.31 4.6L11.36 4.6L11.41 4.6L11.46 4.6L11.51 4.6L11.56 4.6L11.61 4.6L11.65 4.6L11.7 4.6L11.75 4.6L11.8 4.6L11.85 4.6L11.9 4.6L11.95 4.6L12 19.4L12.05 19.4L12.1 19.4L12.15 19.4L12.2 19.4L12.25 19.4L12.3 19.4L12.35 19.4L12.39 19.4L12.44 19.4L12.49 19.4L12.54 19.4L12.59 19.4L12.64 19.4L12.69 19.4L12.74 19.4L12.79 19.4L12.84 19.4L12.89 19.4L12.94 19.4L12.99 19.4L13.04 19.4L13.09 19.4L13.14 19.4L13.18 19.4L13.23 19.4L13.28 19.4L13.33 19.4L13.38 19.4L13.43 19.4L13.48 19.4L13.53 19.4L13.58 19.4L13.63 19.4L13.68 19.4L13.73 19.4L13.78 19.4L13.83 19.4L13.88 19.4L13.92 19.4L13.97 19.4L14.02 19.4L14.07 19.4L14.12 19.4L14.17 19.4L14.22 19.4L14.27 19.4L14.32 19.4L14.37 19.4L14.42 19.4L14.47 19.4L14.52 19.4L14.57 19.4L14.62 19.4L14.66 19.4L14.71 19.4L14.76 19.4L14.81 19.4L14.86 19.4L14.91 19.4L14.96 19.4L15.01 19.4L15.06 19.4L15.11 19.4L15.16 19.4L15.21 19.4L15.26 19.4L15.31 19.4L15.36 19.4L15.41 19.4L15.45 19.4L15.5 19.4L15.55 19.4L15.6 19.4L15.65 19.4L15.7 19.4L15.75 19.4L15.8 19.4L15.85 19.4L15.9 19.4L15.95 19.4L16 19.4L16.05 19.4L16.1 19.4L16.15 19.4L16.19 19.4L16.24 19.4L16.29 19.4L16.34 19.4L16.39 19.4L16.44 19.4L16.49 19.4L16.54 19.4L16.59 19.4L16.64 19.4L16.69 19.4L16.74 19.4L16.79 19.4L16.84 19.4L16.89 19.4L16.94 19.4L16.98 19.4L17.03 19.4L17.08 19.4L17.13 19.4L17.18 19.4L17.23 19.4L17.28 19.4L17.33 19.4L17.38 19.4L17.43 19.4L17.48 19.4L17.53 19.4L17.58 19.4L17.63 19.4L17.68 19.4L17.72 19.4L17.77 19.4L17.82 19.4L17.87 19.4L17.92 19.4L17.97 19.4L18.02 19.4L18.07 19.4L18.12 19.4L18.17 19.4L18.22 19.4L18.27 19.4L18.32 19.4L18.37 19.4L18.42 19.4L18.46 19.4L18.51 19.4L18.56 19.4L18.61 19.4L18.66 19.4L18.71 19.4L18.76 19.4L18.81 19.4L18.86 19.4L18.91 19.4L18.96 19.4L19.01 19.4L19.06 19.4L19.11 19.4L19.16 19.4L19.21 19.4L19.25 19.4L19.3 19.4L19.35 19.4L19.4 19.4L19.45 19.4L19.5 19.4L19.55 19.4L19.6 19.4L19.65 19.4L19.7 19.4L19.75 19.4L19.8 19.4L19.85 19.4L19.9 19.4L19.95 19.4L19.99 19.4L20.04 19.4L20.09 19.4L20.14 19.4L20.19 19.4L20.24 19.4L20.29 19.4L20.34 19.4L20.39 19.4L20.44 19.4L20.49 19.4L20.54 19.4L20.59 19.4L20.64 19.4L20.69 19.4L20.73 19.4L20.78 19.4L20.83 19.4L20.88 19.4L20.93 19.4L20.98 19.4L21.03 19.4L21.08 19.4L21.13 19.4L21.18 19.4L21.23 19.4L21.28 19.4L21.33 19.4L21.38 19.4L21.43 19.4L21.48 19.4L21.52 19.4L21.57 19.4L21.62 19.4L21.67 19.4L21.72 19.4L21.77 19.4L21.82 19.4L21.87 19.4",
    { ink: "accent", width: 1.75 }
  ),
];

/** A sawtooth. */
export const waveSawtooth: Glyph = [
  /* @__PURE__ */ path("M2.13 11.98H21.87", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path(
    "M2.13 11.98L2.18 11.94L2.23 11.91L2.28 11.87L2.33 11.83L2.38 11.79L2.43 11.76L2.48 11.72L2.52 11.68L2.57 11.64L2.62 11.61L2.67 11.58L2.72 11.54L2.77 11.5L2.82 11.46L2.87 11.43L2.92 11.39L2.97 11.35L3.02 11.31L3.07 11.28L3.12 11.24L3.17 11.2L3.22 11.17L3.27 11.13L3.31 11.09L3.36 11.05L3.41 11.02L3.46 10.98L3.51 10.94L3.56 10.9L3.61 10.87L3.66 10.84L3.71 10.8L3.76 10.76L3.81 10.72L3.86 10.69L3.91 10.65L3.96 10.61L4.01 10.57L4.05 10.54L4.1 10.5L4.15 10.46L4.2 10.43L4.25 10.39L4.3 10.35L4.35 10.31L4.4 10.28L4.45 10.24L4.5 10.2L4.55 10.16L4.6 10.13L4.65 10.09L4.7 10.06L4.75 10.02L4.79 9.98L4.84 9.95L4.89 9.91L4.94 9.87L4.99 9.83L5.04 9.8L5.09 9.76L5.14 9.72L5.19 9.69L5.24 9.65L5.29 9.61L5.34 9.57L5.39 9.54L5.44 9.5L5.49 9.46L5.54 9.42L5.58 9.39L5.63 9.35L5.68 9.32L5.73 9.28L5.78 9.24L5.83 9.21L5.88 9.17L5.93 9.13L5.98 9.09L6.03 9.06L6.08 9.02L6.13 8.98L6.18 8.95L6.23 8.91L6.28 8.87L6.32 8.83L6.37 8.8L6.42 8.76L6.47 8.72L6.52 8.68L6.57 8.65L6.62 8.61L6.67 8.57L6.72 8.54L6.77 8.5L6.82 8.47L6.87 8.43L6.92 8.39L6.97 8.35L7.02 8.32L7.07 8.28L7.11 8.24L7.16 8.21L7.21 8.17L7.26 8.13L7.31 8.09L7.36 8.06L7.41 8.02L7.46 7.98L7.51 7.94L7.56 7.91L7.61 7.87L7.66 7.83L7.71 7.8L7.76 7.76L7.81 7.73L7.85 7.69L7.9 7.65L7.95 7.61L8 7.58L8.05 7.54L8.1 7.5L8.15 7.46L8.2 7.43L8.25 7.39L8.3 7.35L8.35 7.31L8.4 7.28L8.45 7.24L8.5 7.2L8.55 7.17L8.59 7.13L8.64 7.09L8.69 7.05L8.74 7.03L8.79 6.99L8.84 6.95L8.89 6.91L8.94 6.87L8.99 6.84L9.04 6.8L9.09 6.76L9.14 6.73L9.19 6.69L9.24 6.65L9.29 6.61L9.34 6.57L9.38 6.54L9.43 6.5L9.48 6.46L9.53 6.43L9.58 6.39L9.63 6.35L9.68 6.31L9.73 6.29L9.78 6.25L9.83 6.21L9.88 6.17L9.93 6.13L9.98 6.1L10.03 6.06L10.08 6.02L10.12 5.99L10.17 5.95L10.22 5.91L10.27 5.87L10.32 5.83L10.37 5.8L10.42 5.76L10.47 5.72L10.52 5.69L10.57 5.65L10.62 5.61L10.67 5.57L10.72 5.54L10.77 5.51L10.82 5.47L10.86 5.43L10.91 5.4L10.96 5.36L11.01 5.32L11.06 5.28L11.11 5.25L11.16 5.21L11.21 5.17L11.26 5.13L11.31 5.09L11.36 5.06L11.41 5.02L11.46 4.98L11.51 4.95L11.56 4.91L11.61 4.87L11.65 4.83L11.7 4.8L11.75 4.77L11.8 4.73L11.85 4.69L11.9 4.66L11.95 4.62L12 19.38L12.05 19.34L12.1 19.31L12.15 19.27L12.2 19.23L12.25 19.19L12.3 19.16L12.35 19.13L12.39 19.09L12.44 19.05L12.49 19.02L12.54 18.98L12.59 18.94L12.64 18.9L12.69 18.87L12.74 18.83L12.79 18.79L12.84 18.75L12.89 18.71L12.94 18.68L12.99 18.64L13.04 18.6L13.09 18.57L13.14 18.53L13.18 18.49L13.23 18.45L13.28 18.42L13.33 18.39L13.38 18.35L13.43 18.31L13.48 18.28L13.53 18.24L13.58 18.2L13.63 18.16L13.68 18.13L13.73 18.09L13.78 18.05L13.83 18.01L13.88 17.97L13.92 17.94L13.97 17.9L14.02 17.86L14.07 17.83L14.12 17.79L14.17 17.75L14.22 17.71L14.27 17.67L14.32 17.65L14.37 17.61L14.42 17.57L14.47 17.54L14.52 17.5L14.57 17.46L14.62 17.42L14.66 17.39L14.71 17.35L14.76 17.31L14.81 17.27L14.86 17.23L14.91 17.2L14.96 17.16L15.01 17.12L15.06 17.09L15.11 17.05L15.16 17.01L15.21 16.97L15.26 16.93L15.31 16.91L15.36 16.87L15.41 16.83L15.45 16.8L15.5 16.76L15.55 16.72L15.6 16.68L15.65 16.65L15.7 16.61L15.75 16.57L15.8 16.53L15.85 16.49L15.9 16.46L15.95 16.42L16 16.38L16.05 16.34L16.1 16.31L16.15 16.27L16.19 16.23L16.24 16.19L16.29 16.16L16.34 16.13L16.39 16.09L16.44 16.06L16.49 16.02L16.54 15.98L16.59 15.94L16.64 15.9L16.69 15.87L16.74 15.83L16.79 15.79L16.84 15.76L16.89 15.72L16.94 15.68L16.98 15.64L17.03 15.6L17.08 15.57L17.13 15.53L17.18 15.49L17.23 15.46L17.28 15.42L17.33 15.39L17.38 15.35L17.43 15.32L17.48 15.28L17.53 15.24L17.58 15.2L17.63 15.17L17.68 15.13L17.72 15.09L17.77 15.05L17.82 15.02L17.87 14.98L17.92 14.94L17.97 14.9L18.02 14.86L18.07 14.83L18.12 14.79L18.17 14.75L18.22 14.71L18.27 14.68L18.32 14.64L18.37 14.61L18.42 14.58L18.46 14.54L18.51 14.5L18.56 14.46L18.61 14.43L18.66 14.39L18.71 14.35L18.76 14.31L18.81 14.27L18.86 14.24L18.91 14.2L18.96 14.16L19.01 14.12L19.06 14.09L19.11 14.05L19.16 14.01L19.21 13.98L19.25 13.94L19.3 13.9L19.35 13.87L19.4 13.84L19.45 13.8L19.5 13.76L19.55 13.72L19.6 13.68L19.65 13.65L19.7 13.61L19.75 13.57L19.8 13.54L19.85 13.5L19.9 13.46L19.95 13.42L19.99 13.38L20.04 13.35L20.09 13.31L20.14 13.27L20.19 13.23L20.24 13.2L20.29 13.16L20.34 13.12L20.39 13.1L20.44 13.06L20.49 13.02L20.54 12.98L20.59 12.95L20.64 12.91L20.69 12.87L20.73 12.83L20.78 12.8L20.83 12.76L20.88 12.72L20.93 12.68L20.98 12.64L21.03 12.61L21.08 12.57L21.13 12.53L21.18 12.49L21.23 12.46L21.28 12.42L21.33 12.38L21.38 12.36L21.43 12.32L21.48 12.28L21.52 12.24L21.57 12.2L21.62 12.17L21.67 12.13L21.72 12.09L21.77 12.06L21.82 12.02L21.87 11.98",
    { ink: "accent", width: 1.75 }
  ),
];

/** A triangle. */
export const waveTriangle: Glyph = [
  /* @__PURE__ */ path("M2.13 12H21.87", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path(
    "M2.13 12L2.18 11.93L2.23 11.85L2.28 11.78L2.33 11.7L2.38 11.63L2.43 11.56L2.48 11.48L2.52 11.41L2.57 11.33L2.62 11.26L2.67 11.19L2.72 11.11L2.77 11.04L2.82 10.96L2.87 10.89L2.92 10.82L2.97 10.74L3.02 10.67L3.07 10.59L3.12 10.52L3.17 10.45L3.22 10.37L3.27 10.3L3.31 10.22L3.36 10.15L3.41 10.08L3.46 10L3.51 9.93L3.56 9.85L3.61 9.78L3.66 9.71L3.71 9.63L3.76 9.56L3.81 9.48L3.86 9.41L3.91 9.34L3.96 9.26L4.01 9.19L4.05 9.11L4.1 9.04L4.15 8.97L4.2 8.89L4.25 8.81L4.3 8.74L4.35 8.67L4.4 8.59L4.45 8.53L4.5 8.45L4.55 8.37L4.6 8.3L4.65 8.23L4.7 8.15L4.75 8.08L4.79 8L4.84 7.93L4.89 7.85L4.94 7.79L4.99 7.71L5.04 7.63L5.09 7.56L5.14 7.48L5.19 7.41L5.24 7.33L5.29 7.26L5.34 7.19L5.39 7.11L5.44 7.05L5.49 6.97L5.54 6.89L5.58 6.82L5.63 6.75L5.68 6.67L5.73 6.59L5.78 6.52L5.83 6.45L5.88 6.37L5.93 6.31L5.98 6.23L6.03 6.15L6.08 6.08L6.13 6.01L6.18 5.93L6.23 5.85L6.28 5.78L6.32 5.71L6.37 5.63L6.42 5.56L6.47 5.49L6.52 5.42L6.57 5.34L6.62 5.27L6.67 5.19L6.72 5.11L6.77 5.04L6.82 4.97L6.87 4.89L6.92 4.82L6.97 4.75L7.02 4.68L7.07 4.6L7.11 4.68L7.16 4.75L7.21 4.82L7.26 4.89L7.31 4.97L7.36 5.04L7.41 5.11L7.46 5.19L7.51 5.27L7.56 5.34L7.61 5.41L7.66 5.49L7.71 5.56L7.76 5.63L7.81 5.7L7.85 5.78L7.9 5.85L7.95 5.93L8 6L8.05 6.08L8.1 6.16L8.15 6.23L8.2 6.3L8.25 6.37L8.3 6.45L8.35 6.52L8.4 6.6L8.45 6.67L8.5 6.74L8.55 6.82L8.59 6.9L8.64 6.97L8.69 7.05L8.74 7.11L8.79 7.19L8.84 7.26L8.89 7.33L8.94 7.41L8.99 7.48L9.04 7.56L9.09 7.64L9.14 7.71L9.19 7.79L9.24 7.85L9.29 7.93L9.34 8L9.38 8.08L9.43 8.15L9.48 8.22L9.53 8.3L9.58 8.38L9.63 8.45L9.68 8.52L9.73 8.59L9.78 8.67L9.83 8.74L9.88 8.81L9.93 8.89L9.98 8.96L10.03 9.04L10.08 9.12L10.12 9.19L10.17 9.27L10.22 9.34L10.27 9.41L10.32 9.48L10.37 9.55L10.42 9.63L10.47 9.71L10.52 9.78L10.57 9.86L10.62 9.93L10.67 10L10.72 10.08L10.77 10.15L10.82 10.22L10.86 10.3L10.91 10.37L10.96 10.44L11.01 10.52L11.06 10.6L11.11 10.67L11.16 10.75L11.21 10.82L11.26 10.89L11.31 10.96L11.36 11.03L11.41 11.11L11.46 11.18L11.51 11.26L11.56 11.34L11.61 11.41L11.65 11.49L11.7 11.56L11.75 11.63L11.8 11.7L11.85 11.78L11.9 11.85L11.95 11.92L12 12L12.05 12.08L12.1 12.15L12.15 12.23L12.2 12.3L12.25 12.37L12.3 12.44L12.35 12.51L12.39 12.59L12.44 12.66L12.49 12.74L12.54 12.82L12.59 12.89L12.64 12.96L12.69 13.04L12.74 13.12L12.79 13.18L12.84 13.25L12.89 13.33L12.94 13.4L12.99 13.48L13.04 13.55L13.09 13.63L13.14 13.7L13.18 13.78L13.23 13.86L13.28 13.92L13.33 14L13.38 14.07L13.43 14.15L13.48 14.22L13.53 14.29L13.58 14.37L13.63 14.45L13.68 14.52L13.73 14.6L13.78 14.66L13.83 14.74L13.88 14.81L13.92 14.88L13.97 14.96L14.02 15.04L14.07 15.11L14.12 15.19L14.17 15.26L14.22 15.34L14.27 15.41L14.32 15.47L14.37 15.55L14.42 15.62L14.47 15.7L14.52 15.78L14.57 15.85L14.62 15.93L14.66 16L14.71 16.08L14.76 16.15L14.81 16.21L14.86 16.29L14.91 16.36L14.96 16.44L15.01 16.52L15.06 16.59L15.11 16.67L15.16 16.74L15.21 16.82L15.26 16.89L15.31 16.95L15.36 17.03L15.41 17.11L15.45 17.18L15.5 17.25L15.55 17.33L15.6 17.41L15.65 17.48L15.7 17.56L15.75 17.63L15.8 17.69L15.85 17.77L15.9 17.85L15.95 17.92L16 17.99L16.05 18.07L16.1 18.14L16.15 18.22L16.19 18.3L16.24 18.37L16.29 18.44L16.34 18.51L16.39 18.58L16.44 18.66L16.49 18.74L16.54 18.81L16.59 18.88L16.64 18.96L16.69 19.04L16.74 19.11L16.79 19.19L16.84 19.25L16.89 19.32L16.94 19.4L16.98 19.32L17.03 19.25L17.08 19.19L17.13 19.11L17.18 19.04L17.23 18.96L17.28 18.88L17.33 18.81L17.38 18.74L17.43 18.66L17.48 18.58L17.53 18.51L17.58 18.44L17.63 18.37L17.68 18.3L17.72 18.22L17.77 18.14L17.82 18.07L17.87 17.99L17.92 17.92L17.97 17.85L18.02 17.77L18.07 17.7L18.12 17.63L18.17 17.56L18.22 17.48L18.27 17.4L18.32 17.33L18.37 17.25L18.42 17.18L18.46 17.11L18.51 17.03L18.56 16.96L18.61 16.89L18.66 16.82L18.71 16.74L18.76 16.67L18.81 16.59L18.86 16.52L18.91 16.44L18.96 16.36L19.01 16.29L19.06 16.22L19.11 16.15L19.16 16.08L19.21 16L19.25 15.92L19.3 15.85L19.35 15.78L19.4 15.7L19.45 15.62L19.5 15.55L19.55 15.48L19.6 15.41L19.65 15.34L19.7 15.26L19.75 15.18L19.8 15.11L19.85 15.04L19.9 14.96L19.95 14.88L19.99 14.81L20.04 14.74L20.09 14.66L20.14 14.6L20.19 14.52L20.24 14.44L20.29 14.37L20.34 14.29L20.39 14.22L20.44 14.15L20.49 14.07L20.54 14L20.59 13.92L20.64 13.86L20.69 13.78L20.73 13.7L20.78 13.63L20.83 13.55L20.88 13.48L20.93 13.4L20.98 13.33L21.03 13.26L21.08 13.18L21.13 13.12L21.18 13.04L21.23 12.96L21.28 12.89L21.33 12.82L21.38 12.74L21.43 12.66L21.48 12.59L21.52 12.52L21.57 12.44L21.62 12.37L21.67 12.3L21.72 12.22L21.77 12.15L21.82 12.08L21.87 12",
    { ink: "accent", width: 1.75 }
  ),
];

/** A low-pass: flat, then falling away past its cutoff, set. */
export const lowpass: Glyph = [
  /* @__PURE__ */ path(
    "M2.13 4.57L2.44 4.57L2.75 4.57L3.06 4.57L3.36 4.57L3.67 4.57L3.99 4.57L4.29 4.57L4.6 4.57L4.9 4.57L5.22 4.57L5.53 4.57L5.83 4.57L6.14 4.57L6.45 4.57L6.76 4.57L7.07 4.57L7.37 4.57L7.69 4.57L7.99 4.57L8.3 4.57L8.6 4.58L8.92 4.59L9.23 4.6L9.53 4.63L9.84 4.66L10.15 4.72L10.46 4.8L10.77 4.92L11.07 5.09L11.39 5.32L11.69 5.64L12 6.06L12.31 6.57L12.62 7.17L12.93 7.86L13.23 8.62L13.54 9.43L13.86 10.28L14.16 11.15L14.47 12.04L14.77 12.94L15.09 13.85L15.4 14.77L15.7 15.69L16.01 16.61L16.32 17.53L16.63 18.45L16.94 19.37L17.24 19.37L17.56 19.37L17.86 19.37L18.17 19.37L18.47 19.37L18.79 19.37L19.1 19.37L19.4 19.37L19.71 19.37L20.02 19.37L20.33 19.37L20.64 19.37L20.94 19.37L21.26 19.37L21.56 19.37L21.87 19.37",
    { width: 1.75 }
  ),
  /* @__PURE__ */ circle(12, 6.06, 3, { cut: true }),
  /* @__PURE__ */ path("M12 6.06h0", { ink: "accent", width: 3.5 }),
];

/** A high-pass: rising to flat from its cutoff, set. */
export const highpass: Glyph = [
  /* @__PURE__ */ path(
    "M2.13 19.37L2.44 19.37L2.75 19.37L3.06 19.37L3.36 19.37L3.67 19.37L3.99 19.37L4.29 19.37L4.6 19.37L4.9 19.37L5.22 19.37L5.53 19.37L5.83 19.37L6.14 19.37L6.45 19.37L6.76 19.37L7.07 19.37L7.37 18.44L7.69 17.51L7.99 16.6L8.3 15.68L8.6 14.76L8.92 13.84L9.23 12.93L9.53 12.03L9.84 11.14L10.15 10.27L10.46 9.42L10.77 8.61L11.07 7.85L11.39 7.16L11.69 6.56L12 6.05L12.31 5.63L12.62 5.32L12.93 5.08L13.23 4.91L13.54 4.8L13.86 4.72L14.16 4.66L14.47 4.63L14.77 4.6L15.09 4.59L15.4 4.58L15.7 4.57L16.01 4.57L16.32 4.57L16.63 4.57L16.94 4.57L17.24 4.57L17.56 4.57L17.86 4.57L18.17 4.57L18.47 4.57L18.79 4.57L19.1 4.57L19.4 4.57L19.71 4.57L20.02 4.57L20.33 4.57L20.64 4.57L20.94 4.57L21.26 4.57L21.56 4.57L21.87 4.57",
    { width: 1.75 }
  ),
  /* @__PURE__ */ circle(12, 6.06, 3, { cut: true }),
  /* @__PURE__ */ path("M12 6.06h0", { ink: "accent", width: 3.5 }),
];

/** A band-pass: the band about its centre, set, let through. */
export const bandpass: Glyph = [
  /* @__PURE__ */ path(
    "M2.13 20.21L2.44 19.74L2.75 19.28L3.06 18.81L3.36 18.35L3.67 17.89L3.99 17.42L4.29 16.95L4.6 16.48L4.9 16.02L5.22 15.56L5.53 15.08L5.83 14.62L6.14 14.15L6.45 13.67L6.76 13.2L7.07 12.71L7.37 12.23L7.69 11.74L7.99 11.24L8.3 10.74L8.6 10.23L8.92 9.7L9.23 9.17L9.53 8.62L9.84 8.05L10.15 7.46L10.46 6.86L10.77 6.25L11.07 5.66L11.39 5.13L11.69 4.76L12 4.62L12.31 4.76L12.62 5.14L12.93 5.67L13.23 6.26L13.54 6.87L13.86 7.47L14.16 8.06L14.47 8.63L14.77 9.18L15.09 9.71L15.4 10.24L15.7 10.75L16.01 11.25L16.32 11.75L16.63 12.24L16.94 12.72L17.24 13.2L17.56 13.67L17.86 14.15L18.17 14.62L18.47 15.09L18.79 15.56L19.1 16.03L19.4 16.49L19.71 16.96L20.02 17.42L20.33 17.89L20.64 18.35L20.94 18.81L21.26 19.28L21.56 19.74L21.87 20.21",
    { width: 1.75 }
  ),
  /* @__PURE__ */ circle(12, 4.62, 3, { cut: true }),
  /* @__PURE__ */ path("M12 4.62h0", { ink: "accent", width: 3.5 }),
];

/** A notch: one narrow band taken out at its centre, set. */
export const notch: Glyph = [
  /* @__PURE__ */ path(
    "M2.13 4.02L2.44 4.02L2.75 4.03L3.06 4.03L3.36 4.04L3.67 4.04L3.99 4.05L4.29 4.06L4.6 4.07L4.9 4.08L5.22 4.1L5.53 4.12L5.83 4.15L6.14 4.19L6.45 4.23L6.76 4.28L7.07 4.34L7.37 4.42L7.69 4.51L7.99 4.63L8.3 4.78L8.6 4.97L8.92 5.19L9.23 5.46L9.53 5.8L9.84 6.21L10.15 6.73L10.46 7.4L10.77 8.25L11.07 9.41L11.39 11.1L11.69 14.05L12 19.8L12.31 13.99L12.62 11.07L12.93 9.39L13.23 8.24L13.54 7.39L13.86 6.73L14.16 6.21L14.47 5.8L14.77 5.45L15.09 5.19L15.4 4.96L15.7 4.78L16.01 4.63L16.32 4.51L16.63 4.42L16.94 4.34L17.24 4.28L17.56 4.23L17.86 4.19L18.17 4.15L18.47 4.12L18.79 4.1L19.1 4.08L19.4 4.07L19.71 4.06L20.02 4.05L20.33 4.04L20.64 4.04L20.94 4.03L21.26 4.03L21.56 4.02L21.87 4.02",
    { width: 1.75 }
  ),
  /* @__PURE__ */ circle(12, 19.06, 3, { cut: true }),
  /* @__PURE__ */ path("M12 19.06h0", { ink: "accent", width: 3.5 }),
];

/** A low shelf: the lows raised, about the frequency set. */
export const lowshelf: Glyph = [
  /* @__PURE__ */ path("M2.13 15.75H21.87", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path(
    "M2.13 8.35L2.44 8.35L2.75 8.35L3.06 8.35L3.36 8.35L3.67 8.35L3.99 8.35L4.29 8.35L4.6 8.35L4.9 8.35L5.22 8.35L5.53 8.35L5.83 8.35L6.14 8.35L6.45 8.35L6.76 8.36L7.07 8.36L7.37 8.36L7.69 8.37L7.99 8.38L8.3 8.4L8.6 8.43L8.92 8.47L9.23 8.53L9.53 8.62L9.84 8.76L10.15 8.96L10.46 9.24L10.77 9.61L11.07 10.08L11.39 10.68L11.69 11.34L12 12.05L12.31 12.77L12.62 13.43L12.93 14.01L13.23 14.5L13.54 14.87L13.86 15.14L14.16 15.34L14.47 15.47L14.77 15.57L15.09 15.63L15.4 15.67L15.7 15.7L16.01 15.72L16.32 15.73L16.63 15.74L16.94 15.74L17.24 15.74L17.56 15.75L17.86 15.75L18.17 15.75L18.47 15.75L18.79 15.75L19.1 15.75L19.4 15.75L19.71 15.75L20.02 15.75L20.33 15.75L20.64 15.75L20.94 15.75L21.26 15.75L21.56 15.75L21.87 15.75",
    { width: 1.75 }
  ),
  /* @__PURE__ */ circle(12, 12.05, 3, { cut: true }),
  /* @__PURE__ */ path("M12 12.05h0", { ink: "accent", width: 3.5 }),
];

/** A high shelf: the highs raised, about the frequency set. */
export const highshelf: Glyph = [
  /* @__PURE__ */ path("M2.13 15.75H21.87", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path(
    "M2.13 15.75L2.44 15.75L2.75 15.75L3.06 15.75L3.36 15.75L3.67 15.75L3.99 15.75L4.29 15.75L4.6 15.75L4.9 15.75L5.22 15.75L5.53 15.75L5.83 15.75L6.14 15.75L6.45 15.75L6.76 15.74L7.07 15.74L7.37 15.74L7.69 15.73L7.99 15.72L8.3 15.7L8.6 15.67L8.92 15.63L9.23 15.57L9.53 15.47L9.84 15.34L10.15 15.14L10.46 14.86L10.77 14.49L11.07 14.01L11.39 13.42L11.69 12.76L12 12.05L12.31 11.33L12.62 10.67L12.93 10.08L13.23 9.6L13.54 9.23L13.86 8.96L14.16 8.76L14.47 8.62L14.77 8.53L15.09 8.47L15.4 8.43L15.7 8.4L16.01 8.38L16.32 8.37L16.63 8.36L16.94 8.36L17.24 8.36L17.56 8.35L17.86 8.35L18.17 8.35L18.47 8.35L18.79 8.35L19.1 8.35L19.4 8.35L19.71 8.35L20.02 8.35L20.33 8.35L20.64 8.35L20.94 8.35L21.26 8.35L21.56 8.35L21.87 8.35",
    { width: 1.75 }
  ),
  /* @__PURE__ */ circle(12, 12.05, 3, { cut: true }),
  /* @__PURE__ */ path("M12 12.05h0", { ink: "accent", width: 3.5 }),
];

/** A bell: one band raised about its centre, set. */
export const peaking: Glyph = [
  /* @__PURE__ */ path("M2.13 16.19H21.87", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path(
    "M2.13 16.18L2.44 16.18L2.75 16.18L3.06 16.18L3.36 16.17L3.67 16.17L3.99 16.17L4.29 16.16L4.6 16.15L4.9 16.14L5.22 16.13L5.53 16.12L5.83 16.1L6.14 16.08L6.45 16.06L6.76 16.02L7.07 15.99L7.37 15.94L7.69 15.87L7.99 15.79L8.3 15.69L8.6 15.56L8.92 15.39L9.23 15.18L9.53 14.91L9.84 14.55L10.15 14.09L10.46 13.49L10.77 12.71L11.07 11.71L11.39 10.52L11.69 9.33L12 8.79L12.31 9.35L12.62 10.53L12.93 11.72L13.23 12.72L13.54 13.5L13.86 14.1L14.16 14.55L14.47 14.91L14.77 15.19L15.09 15.39L15.4 15.56L15.7 15.69L16.01 15.79L16.32 15.87L16.63 15.94L16.94 15.99L17.24 16.02L17.56 16.06L17.86 16.08L18.17 16.1L18.47 16.12L18.79 16.13L19.1 16.14L19.4 16.15L19.71 16.16L20.02 16.17L20.33 16.17L20.64 16.17L20.94 16.18L21.26 16.18L21.56 16.18L21.87 16.18",
    { width: 1.75 }
  ),
  /* @__PURE__ */ circle(12, 8.79, 3, { cut: true }),
  /* @__PURE__ */ path("M12 8.79h0", { ink: "accent", width: 3.5 }),
];

/** A channel EQ: its knobs for the lows, the mids and the highs, the mids being turned. */
export const channelEq: Glyph = [
  /* @__PURE__ */ path(
    "M2 12a3.17 3.17 0 1 0 6.34 0a3.17 3.17 0 1 0 -6.34 0zM 5.17 12L3.13 9.57M15.66 12a3.17 3.17 0 1 0 6.34 0a3.17 3.17 0 1 0 -6.34 0zM 18.83 12L19.38 8.88"
  ),
  /* @__PURE__ */ path(
    "M8.83 12a3.17 3.17 0 1 0 6.34 0a3.17 3.17 0 1 0 -6.34 0zM 12 12L14.43 9.96",
    { ink: "accent" }
  ),
];

/** A graphic EQ: a slider for each band, set to a curve, one being moved. */
export const graphicEq: Glyph = [
  /* @__PURE__ */ path("M4 3V21M8 3V21M12 3V21M16 3V21M20 3V21", {
    ink: "soft",
    width: 1.25,
  }),
  /* @__PURE__ */ path("M4 7h0M8 12h0M16 12.5h0M20 7.5h0", { width: 3.5 }),
  /* @__PURE__ */ circle(12, 15, 3, { cut: true }),
  /* @__PURE__ */ path("M12 15h0", { ink: "accent", width: 3.5 }),
];

/** A tilt EQ: the response tilted about its pivot, set, the lows taken down as the highs go up. */
export const tiltEq: Glyph = [
  /* @__PURE__ */ path(
    "M2.13 20.86L2.34 20.74L2.54 20.63L2.75 20.5L2.95 20.37L3.16 20.24L3.36 20.11L3.57 19.97L3.78 19.84L3.99 19.7L4.18 19.55L4.39 19.4L4.6 19.25L4.8 19.11L5.01 18.95L5.22 18.79L5.42 18.63L5.62 18.46L5.83 18.3L6.04 18.13L6.25 17.95L6.45 17.77L6.65 17.6L6.86 17.41L7.07 17.23L7.27 17.03L7.48 16.85L7.69 16.65L7.88 16.45L8.09 16.24L8.3 16.05L8.51 15.84L8.71 15.62L8.92 15.42L9.12 15.2L9.33 14.98L9.53 14.76L9.74 14.54L9.95 14.31L10.15 14.08L10.35 13.86L10.56 13.63L10.77 13.4L10.97 13.16L11.18 12.94L11.39 12.7L11.59 12.46L11.79 12.24L12 12H2.13ZM 12 12L12.21 11.76L12.41 11.53L12.62 11.29L12.82 11.06L13.03 10.83L13.23 10.6L13.44 10.36L13.65 10.13L13.86 9.91L14.05 9.68L14.26 9.45L14.47 9.24L14.67 9.02L14.88 8.8L15.09 8.58L15.29 8.37L15.49 8.16L15.7 7.95L15.91 7.75L16.12 7.55L16.32 7.35L16.52 7.15L16.73 6.96L16.94 6.77L17.14 6.58L17.35 6.4L17.56 6.22L17.75 6.04L17.96 5.87L18.17 5.69L18.38 5.54L18.58 5.37L18.79 5.2L18.99 5.04L19.2 4.89L19.4 4.74L19.61 4.59L19.82 4.44L20.02 4.3L20.22 4.16L20.43 4.03L20.64 3.89L20.84 3.76L21.05 3.63L21.26 3.5L21.46 3.37L21.66 3.26L21.87 3.14V12H12 Z",
    { ink: "soft", kind: "fill" }
  ),
  /* @__PURE__ */ path(
    "M2.13 20.86L2.34 20.74L2.54 20.63L2.75 20.5L2.95 20.37L3.16 20.24L3.36 20.11L3.57 19.97L3.78 19.84L3.99 19.7L4.18 19.55L4.39 19.4L4.6 19.25L4.8 19.11L5.01 18.95L5.22 18.79L5.42 18.63L5.62 18.46L5.83 18.3L6.04 18.13L6.25 17.95L6.45 17.77L6.65 17.6L6.86 17.41L7.07 17.23L7.27 17.03L7.48 16.85L7.69 16.65L7.88 16.45L8.09 16.24L8.3 16.05L8.51 15.84L8.71 15.62L8.92 15.42L9.12 15.2L9.33 14.98L9.53 14.76L9.74 14.54L9.95 14.31L10.15 14.08L10.35 13.86L10.56 13.63L10.77 13.4L10.97 13.16L11.18 12.94L11.39 12.7L11.59 12.46L11.79 12.24L12 12L12.21 11.76L12.41 11.53L12.62 11.29L12.82 11.06L13.03 10.83L13.23 10.6L13.44 10.36L13.65 10.13L13.86 9.91L14.05 9.68L14.26 9.45L14.47 9.24L14.67 9.02L14.88 8.8L15.09 8.58L15.29 8.37L15.49 8.16L15.7 7.95L15.91 7.75L16.12 7.55L16.32 7.35L16.52 7.15L16.73 6.96L16.94 6.77L17.14 6.58L17.35 6.4L17.56 6.22L17.75 6.04L17.96 5.87L18.17 5.69L18.38 5.54L18.58 5.37L18.79 5.2L18.99 5.04L19.2 4.89L19.4 4.74L19.61 4.59L19.82 4.44L20.02 4.3L20.22 4.16L20.43 4.03L20.64 3.89L20.84 3.76L21.05 3.63L21.26 3.5L21.46 3.37L21.66 3.26L21.87 3.14",
    { width: 1.75 }
  ),
  /* @__PURE__ */ circle(12, 12, 3, { cut: true }),
  /* @__PURE__ */ path("M12 12h0", { ink: "accent", width: 3.5 }),
];

/** A tuning fork: the reference every sound is set against. */
export const tuningFork: Glyph = [
  /* @__PURE__ */ path("M8 3V10.5a4 4 0 0 0 8 0V3"),
  /* @__PURE__ */ rect(11, 14.5, 2.25, 7, 0, { kind: "fill" }),
  /* @__PURE__ */ path("M4.5 4V8M19.5 4V8", { ink: "accent" }),
];

/** Shapes: the pieces a part is built of. */
export const shapes: Glyph = [
  /* @__PURE__ */ circle(7.5, 7.5, 4.75, { ink: "accent" }),
  /* @__PURE__ */ rect(11.75, 11.75, 9.5, 9.5, 2),
];

/** Code: its braces, and the lines between them. */
export const braces: Glyph = [
  /* @__PURE__ */ path(
    "M8 3.5a2 2 0 0 0-2 2v4a2.5 2.5 0 0 1-2.25 2.5A2.5 2.5 0 0 1 6 14.5v4a2 2 0 0 0 2 2M16 3.5a2 2 0 0 1 2 2v4a2.5 2.5 0 0 0 2.25 2.5A2.5 2.5 0 0 0 18 14.5v4a2 2 0 0 1-2 2"
  ),
  /* @__PURE__ */ path("M10.25 9.5H13.75M10.25 14.5H12.25", { ink: "accent" }),
];

/** Four tiles: a catalog, one picked. */
export const layoutGrid: Glyph = [
  /* @__PURE__ */ rect(4, 4, 6, 6, 1),
  /* @__PURE__ */ rect(14, 4, 6, 6, 1),
  /* @__PURE__ */ rect(4, 14, 6, 6, 1),
  /* @__PURE__ */ rect(14, 14, 6, 6, 1, { ink: "accent" }),
];

/** An eighth note. */
export const note: Glyph = [
  /* @__PURE__ */ path("M12.88 18.18V4.18C12.88 6.68 17.38 7.68 17.38 11.68"),
  /* @__PURE__ */ path(
    "M5.88 18.18a3.6 2.7 -20 1 0 7.2 -1a3.6 2.7 -20 1 0 -7.2 1 z",
    { ink: "accent", kind: "fill" }
  ),
];

/** An effect put in a signal's way: a pedal on the line, its lamp lit. */
export const insert: Glyph = [
  /* @__PURE__ */ path("M2 12H7M17 12H22", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ rect(7, 4, 10, 16, 2),
  /* @__PURE__ */ path("M12 7.25h0", { ink: "accent", width: 2.5 }),
  /* @__PURE__ */ rect(8.75, 10.5, 6.5, 7.75, 1, { ink: "soft", kind: "fill" }),
];

/** A crate of records, one pulled up. */
export const crate: Glyph = [
  /* @__PURE__ */ rect(5.5, 6.5, 2.25, 6, 0, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(9, 8, 2.25, 4.5, 0, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(16.5, 5.5, 2.25, 7, 0, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(12.75, 3, 2.25, 9.5, 0, { ink: "accent", kind: "fill" }),
  /* @__PURE__ */ path("M3 11.25H21V20.25H3 Z", { cut: true }),
  /* @__PURE__ */ path("M3 11.25H21V20.25H3 Z"),
];

/** A dial: the part a knob is dressed on, its body and its pointer. */
export const dial: Glyph = [
  /* @__PURE__ */ circle(12, 12, 8.5, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ path("M12 12L6.54 5.49", { ink: "accent", width: 1.75 }),
  /* @__PURE__ */ circle(12, 12, 1.25, { kind: "fill" }),
];

/** Light and dark: a disc, and the half of it shaded. */
export const contrast: Glyph = [
  /* @__PURE__ */ circle(12, 12, 8.5),
  /* @__PURE__ */ path("M12 6.5A5.5 5.5 0 0 1 12 17.5Z", { ink: "accent" }),
];

/** An agent: a spark, and a small one it gave off. */
export const sparkles: Glyph = [
  /* @__PURE__ */ path(
    "M10 2.88C10.97 6.84 13.53 9.4 17.5 10.38C13.53 11.35 10.97 13.9 10 17.88C9.03 13.9 6.47 11.35 2.5 10.38C6.47 9.4 9.03 6.84 10 2.88 Z",
    { kind: "fill" }
  ),
  /* @__PURE__ */ path(
    "M18.25 14.63C18.67 16.34 19.78 17.45 21.5 17.88C19.78 18.3 18.67 19.41 18.25 21.13C17.83 19.41 16.72 18.3 15 17.88C16.72 17.45 17.83 16.34 18.25 14.63 Z",
    { ink: "accent", kind: "fill" }
  ),
];

/** A bot: its head, its eyes, its antenna. */
export const bot: Glyph = [
  /* @__PURE__ */ rect(3.75, 8.25, 16.5, 12.5, 2),
  /* @__PURE__ */ path("M9 14.38h0M15 14.38h0", { ink: "accent", width: 2.5 }),
  /* @__PURE__ */ path("M12 8.13V5.63"),
  /* @__PURE__ */ path("M12 3.88h0", { width: 2.5 }),
];

/** A film, and the sound taken out of it. */
export const extractAudio: Glyph = [
  /* @__PURE__ */ rect(2.75, 4.75, 10.5, 14.5, 1, { ink: "soft" }),
  /* @__PURE__ */ path("M5.5 4.75V19.25M10.5 4.75V19.25", {
    ink: "soft",
    width: 1.25,
  }),
  /* @__PURE__ */ path("M16 10.38V13.62M18.5 8.4V15.6M21 10.11V13.89", {
    ink: "accent",
    width: 1.75,
  }),
];

/** A film whose sound is swapped for another. */
export const videoAudio: Glyph = [
  /* @__PURE__ */ rect(2.75, 4.75, 10.5, 14.5, 1, { ink: "soft" }),
  /* @__PURE__ */ path("M5.5 4.75V19.25M10.5 4.75V19.25", {
    ink: "soft",
    width: 1.25,
  }),
  /* @__PURE__ */ path("M15.5 9H21.25L19.25 7M21.25 15H15.5L17.5 17", {
    ink: "accent",
  }),
];

/** A sound turned from one format into another and back. */
export const convert: Glyph = [
  /* @__PURE__ */ path("M5.07 8A8 8 0 0 1 17.14 5.87M19 3.5V7.75H14.75"),
  /* @__PURE__ */ path("M18.93 16A8 8 0 0 1 6.86 18.13M5 20.5V16.25H9.25"),
  /* @__PURE__ */ path("M9.5 11.32V12.68M12 9.55V14.45M14.5 11.4V12.6", {
    ink: "accent",
  }),
];

/** A sound raised to the level it is to stand at: its bounds, and its loudest peak touching them. */
export const normalize: Glyph = [
  /* @__PURE__ */ path("M2.75 3.25H21.25M2.75 20.75H21.25", {
    ink: "soft",
    kind: "dash",
    width: 1.25,
  }),
  /* @__PURE__ */ path(
    "M4 10.08V13.92M7.2 5.23V18.77M10.4 8.25V15.75M13.6 8.27V15.73M16.8 7.53V16.47M20 10.31V13.69"
  ),
  /* @__PURE__ */ path("M16 3.75V20.25", { ink: "accent" }),
];

/** A key: its sharp, and a note in it. */
export const musicalKey: Glyph = [
  /* @__PURE__ */ path(
    "M5 5.25V19.75M9.5 4.25V18.75M2.5 10.25L12 8M2.5 16.25L12 14"
  ),
  /* @__PURE__ */ path("M19.5 17.75V5.25L21.5 6.75"),
  /* @__PURE__ */ path(
    "M14.5 17.75a2.6 2.1 -20 1 0 5.2 -0.8a2.6 2.1 -20 1 0 -5.2 0.8 z",
    { ink: "accent", kind: "fill" }
  ),
];

/** A sound's hits, and its beats marked over them. */
export const bpm: Glyph = [
  /* @__PURE__ */ path(
    "M3 14.2V16.66M6 10.67V20.19M9 13.51V17.35M12 11.87V18.99M15 13.16V17.7M18 12.43V18.43M21 14.05V16.81",
    { ink: "soft" }
  ),
  /* @__PURE__ */ path("M3 3.93V6.93M9 3.93V6.93M15 3.93V6.93M21 3.93V6.93", {
    ink: "accent",
    width: 1.75,
  }),
];

/** A song with its voice taken out: the sides kept, the middle faded. */
export const vocalRemover: Glyph = [
  /* @__PURE__ */ path(
    "M4 6V9.5M4 14.5V18M8 3.5V7.5M8 16.5V20.5M12 4.5V8.5M12 15.5V19.5M16 3V7M16 17V21M20 6V9.5M20 14.5V18",
    { ink: "accent", kind: "bar" }
  ),
  /* @__PURE__ */ path(
    "M4 9.5V14.5M8 7.5V16.5M12 8.5V15.5M16 7V17M20 9.5V14.5",
    { ink: "soft", kind: "bar" }
  ),
];

/** A sound higher and faster: its wave, and the ways it goes. */
export const pitchTempo: Glyph = [
  /* @__PURE__ */ path(
    "M2.81 12L2.99 11.34L3.18 10.7L3.36 10.08L3.54 9.52L3.73 9.02L3.91 8.61L4.09 8.29L4.28 8.09L4.46 8L4.64 8.04L4.83 8.2L5.01 8.49L5.19 8.9L5.38 9.41L5.56 10.02L5.74 10.7L5.93 11.43L6.11 12.18L6.29 12.94L6.48 13.67L6.66 14.34L6.84 14.93L7.03 15.41L7.21 15.75L7.39 15.95L7.58 15.99L7.76 15.87L7.94 15.58L8.13 15.13L8.31 14.54L8.49 13.83L8.68 13.03L8.86 12.18L9.04 11.31L9.23 10.46L9.41 9.69L9.59 9.02L9.78 8.5L9.96 8.15L10.14 8L10.33 8.07L10.51 8.35L10.69 8.84L10.88 9.51L11.06 10.33L11.24 11.26L11.43 12.24L11.61 13.22L11.79 14.13L11.98 14.91L12.16 15.51L12.34 15.88L12.53 16L12.71 15.84L12.89 15.41L13.08 14.73L13.26 13.85L13.44 12.82L13.63 11.71L13.81 10.62",
    { width: 1.75 }
  ),
  /* @__PURE__ */ path(
    "M18.81 10V3.5M16.31 6L18.81 3.5L21.31 6M18.81 14V20.5M16.31 18L18.81 20.5L21.31 18",
    { ink: "accent" }
  ),
];

/** A tuner: the two ways a note can be off, and the middle where it is in tune, lit. */
export const tuner: Glyph = [
  /* @__PURE__ */ path(
    "M2.75 7.75L9 12L2.75 16.25ZM21.25 7.75L15 12L21.25 16.25Z"
  ),
  /* @__PURE__ */ path("M12 12h0", { ink: "accent", width: 3.5 }),
];

/** A spectrogram: time across, frequency up, a voice's harmonics in it. */
export const spectrogram: Glyph = [
  /* @__PURE__ */ path(
    "M4 20.96V3.96M8 20.96V3.96M12 20.96V3.96M16 20.96V3.96M20 20.96V3.96",
    { ink: "soft", width: 1.25 }
  ),
  /* @__PURE__ */ path(
    "M4 18.71V16.21M4 13.21V10.71M4 7.71V5.21M8 18.08V15.58M8 11.95V9.45M8 5.82V3.32M12 18.03V15.53M12 11.85V9.35M12 5.66V3.16M16 18.6V16.1M16 13V10.5M16 7.39V4.89M20 19.28V16.78M20 14.35V11.85M20 9.41V6.91",
    { ink: "accent" }
  ),
];

/** A room measured: a speaker sounding in it, and the microphone hearing it. */
export const roomMeasure: Glyph = [
  /* @__PURE__ */ rect(2.75, 2.75, 18.5, 18.5, 2, { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path("M5.5 10H7.5L10 7.75V16.25L7.5 14H5.5Z", {
    kind: "fill",
  }),
  /* @__PURE__ */ path(
    "M12.49 9.91A3.25 3.25 0 0 1 12.49 14.09M14.6 8.14A6 6 0 0 1 14.6 15.86"
  ),
  /* @__PURE__ */ path("M18.5 12h0", { ink: "accent", width: 2.5 }),
];

/** A sound turned into notes. */
export const audioToMidi: Glyph = [
  /* @__PURE__ */ path(
    "M2.75 9.74V14.26M4.83 8.31V15.69M6.92 8.9V15.1M9 10.38V13.62",
    { ink: "soft" }
  ),
  /* @__PURE__ */ path("M10 12H14M12.5 10L14.5 12L12.5 14", { ink: "accent" }),
  /* @__PURE__ */ rect(16, 17.75, 6, 2.5, 1.25, { kind: "fill" }),
  /* @__PURE__ */ rect(16, 3.75, 4, 2.5, 1.25, { kind: "fill" }),
  /* @__PURE__ */ rect(17.5, 10.75, 4.5, 2.5, 1.25, { kind: "fill" }),
];

/** Notes turned into a sound. */
export const midiToAudio: Glyph = [
  /* @__PURE__ */ rect(2.25, 3.75, 4.5, 2.5, 1.25, {
    ink: "soft",
    kind: "fill",
  }),
  /* @__PURE__ */ rect(3.75, 10.75, 4.5, 2.5, 1.25, {
    ink: "soft",
    kind: "fill",
  }),
  /* @__PURE__ */ rect(2.25, 17.75, 3.5, 2.5, 1.25, {
    ink: "soft",
    kind: "fill",
  }),
  /* @__PURE__ */ path("M9.63 12H13.63M12.13 10L14.13 12L12.13 14", {
    ink: "accent",
  }),
  /* @__PURE__ */ path("M16.13 8V16M18.63 5.5V18.5M21.13 7.5V16.5"),
];

/** A sound with its silence taken out: the two parts drawn together. */
export const desilence: Glyph = [
  /* @__PURE__ */ path(
    "M2.75 10.39V13.61M5.5 7.99V16.01M8.25 10.6V13.4M15.75 10.5V13.5M18.5 7.8V16.2M21.25 10.47V13.53"
  ),
  /* @__PURE__ */ path("M10 9L12 12L10 15M14 9L12 12L14 15", { ink: "accent" }),
];

/** A sound's slow drift taken out: what it wandered on, and the sound on its line. */
export const dewow: Glyph = [
  /* @__PURE__ */ path(
    "M2 12L2.42 12.52L2.83 13.03L3.25 13.52L3.67 13.99L4.08 14.42L4.5 14.82L4.92 15.16L5.33 15.45L5.75 15.69L6.17 15.86L6.58 15.96L7 16L7.42 15.97L7.83 15.87L8.25 15.71L8.67 15.49L9.08 15.2L9.5 14.86L9.92 14.48L10.33 14.05L10.75 13.58L11.17 13.09L11.58 12.59L12 12.07L12.42 11.55L12.83 11.03L13.25 10.54L13.67 10.07L14.08 9.63L14.5 9.23L14.92 8.88L15.33 8.58L15.75 8.34L16.17 8.16L16.58 8.05L17 8L17.42 8.02L17.83 8.11L18.25 8.26L18.67 8.48L19.08 8.76L19.5 9.09L19.92 9.47L20.33 9.9L20.75 10.36L21.17 10.84L21.58 11.35L22 11.87",
    { ink: "soft", width: 1.25 }
  ),
  /* @__PURE__ */ path(
    "M3 10.92V13.08M5.57 9.51V14.49M8.14 9.41V14.59M10.71 10.02V13.98M13.29 9.52V14.48M15.86 10.24V13.76M18.43 8.41V15.59M21 10.8V13.2",
    { ink: "accent" }
  ),
];

/** Latency: a click sent, the same heard later, and the time between. */
export const latency: Glyph = [
  /* @__PURE__ */ rect(4, 8.5, 2, 12, 0, { ink: "soft", kind: "fill" }),
  /* @__PURE__ */ rect(16, 8.5, 2, 12, 0, { kind: "fill" }),
  /* @__PURE__ */ path("M5 3.44V6.44M5 4.94H17M17 3.44V6.44", {
    ink: "accent",
  }),
  /* @__PURE__ */ path("M2.75 20.69H21.25", { ink: "soft", width: 1.25 }),
];

/** A sound checked for what was lost: the copy's wave over the first, the same, and nothing missing. */
export const losslessCheck: Glyph = [
  /* @__PURE__ */ path(
    "M2.01 14.54L2.29 13.86L2.56 13.18L2.84 12.56L3.13 11.99L3.41 11.5L3.69 11.11L3.96 10.81L4.24 10.63L4.52 10.57L4.8 10.63L5.08 10.81L5.36 11.1L5.64 11.49L5.92 11.98L6.2 12.55L6.48 13.17L6.75 13.84L7.03 14.53L7.31 15.22L7.6 15.89L7.88 16.52L8.15 17.08L8.43 17.57L8.71 17.98L8.99 18.27L9.27 18.45L9.54 18.51L9.83 18.45L10.11 18.28L10.39 17.99L10.67 17.6L10.94 17.11L11.22 16.55L11.5 15.92L11.78 15.26L12.07 14.56L12.34 13.88L12.62 13.2L12.9 12.58L13.18 12.01L13.46 11.51L13.73 11.12L14.01 10.82L14.3 10.64L14.58 10.57L14.86 10.63L15.13 10.8L15.41 11.09",
    { ink: "soft", width: 1.25 }
  ),
  /* @__PURE__ */ path(
    "M2.01 9.58L2.29 8.89L2.56 8.22L2.84 7.59L3.13 7.02L3.41 6.54L3.69 6.14L3.96 5.84L4.24 5.66L4.52 5.6L4.8 5.66L5.08 5.84L5.36 6.13L5.64 6.53L5.92 7.01L6.2 7.58L6.48 8.21L6.75 8.87L7.03 9.57L7.31 10.25L7.6 10.93L7.88 11.55L8.15 12.12L8.43 12.61L8.71 13.01L8.99 13.3L9.27 13.49L9.54 13.55L9.83 13.49L10.11 13.31L10.39 13.02L10.67 12.63L10.94 12.15L11.22 11.58L11.5 10.96L11.78 10.29L12.07 9.6L12.34 8.91L12.62 8.24L12.9 7.61L13.18 7.04L13.46 6.55L13.73 6.15L14.01 5.85L14.3 5.67L14.58 5.6L14.86 5.66L15.13 5.83L15.41 6.12"
  ),
  /* @__PURE__ */ path("M16.41 12.06L18.39 14.04L21.87 10.07", {
    ink: "accent",
    width: 1.75,
  }),
];

/** A voice's tune as it speaks: what it says, and the line its pitch draws. */
export const prosody: Glyph = [
  /* @__PURE__ */ path(
    "M4.75 3.75H19.25a2 2 0 0 1 2 2V15.25a2 2 0 0 1-2 2H11L6.5 20.75V17.25H4.75a2 2 0 0 1-2-2V5.75a2 2 0 0 1 2-2Z"
  ),
  /* @__PURE__ */ path(
    "M6 10.4V12.1M9 9.56V12.94M12 9.25V13.25M15 9.28V13.22M18 10.75V11.75",
    { ink: "soft" }
  ),
  /* @__PURE__ */ path(
    "M6 8L6.4 7.68L6.8 7.38L7.2 7.09L7.6 6.84L8 6.62L8.4 6.45L8.8 6.33L9.2 6.26L9.6 6.25L10 6.3L10.4 6.41L10.8 6.57L11.2 6.77L11.6 7.02L12 7.3L12.4 7.6L12.8 7.91L13.2 8.23L13.6 8.54L14 8.83L14.4 9.1L14.8 9.32L15.2 9.51L15.6 9.64L16 9.73L16.4 9.75L16.8 9.72L17.2 9.63L17.6 9.48L18 9.29",
    { ink: "accent" }
  ),
];

/** A song split into its parts: its drums, its bass, its voice. */
export const stems: Glyph = [
  /* @__PURE__ */ path(
    "M3 6.39L3 1.89L3.42 3.05L3.83 3.91L4.25 4.55L4.67 5.02L5.08 5.37L5.5 5.64L5.92 5.83L6.33 5.97L6.75 6.08L7.17 6.16L7.58 6.22L8 6.26V6.39ZM 9 6.39L9 1.89L9.42 3.05L9.83 3.91L10.25 4.55L10.67 5.02L11.08 5.37L11.5 5.64L11.92 5.83L12.33 5.97L12.75 6.08L13.17 6.16L13.58 6.22L14 6.26V6.39ZM 15 6.39L15 1.89L15.42 3.05L15.83 3.91L16.25 4.55L16.67 5.02L17.08 5.37L17.5 5.64L17.92 5.83L18.33 5.97L18.75 6.08L19.17 6.16L19.58 6.22L20 6.26V6.39 Z",
    { kind: "fill" }
  ),
  /* @__PURE__ */ path(
    "M2.75 11.39L3.06 11.01L3.37 10.76L3.67 10.64L3.98 10.69L4.29 10.88L4.6 11.2L4.91 11.64L5.22 12.15L5.53 12.7L5.83 13.25L6.14 13.75L6.45 14.16L6.76 14.46L7.07 14.62L7.38 14.62L7.68 14.48L7.99 14.2L8.3 13.79L8.61 13.3L8.92 12.76L9.22 12.2L9.53 11.69L9.84 11.24L10.15 10.9L10.46 10.7L10.77 10.64L11.07 10.74L11.38 10.98L11.69 11.35L12 11.82L12.31 12.35L12.62 12.9L12.93 13.43L13.23 13.91L13.54 14.28L13.85 14.53L14.16 14.64L14.47 14.59L14.78 14.39L15.08 14.06L15.39 13.62L15.7 13.11L16.01 12.56L16.32 12.01L16.63 11.52L16.93 11.11L17.24 10.81L17.55 10.66L17.86 10.66L18.17 10.81L18.48 11.1L18.78 11.51L19.09 12L19.4 12.54L19.71 13.1L20.02 13.61L20.32 14.05L20.63 14.39L20.94 14.59L21.25 14.64"
  ),
  /* @__PURE__ */ path(
    "M3 17.62V19.16M6 15.42V21.36M9 17.19V19.59M12 16.17V20.61M15 16.97V19.81M18 16.52V20.26M21 17.53V19.25",
    { ink: "accent" }
  ),
];

/** A tone made: a pure wave, and the pitch it is set to. */
export const tone: Glyph = [
  /* @__PURE__ */ path("M2.13 12.44H21.87", { ink: "soft", width: 1.25 }),
  /* @__PURE__ */ path(
    "M2.13 12.44L2.3 11.72L2.46 11L2.62 10.31L2.79 9.62L2.95 8.98L3.12 8.38L3.28 7.82L3.44 7.31L3.61 6.85L3.78 6.46L3.94 6.13L4.1 5.86L4.27 5.68L4.43 5.57L4.6 5.53L4.77 5.57L4.92 5.68L5.09 5.86L5.26 6.13L5.42 6.46L5.58 6.85L5.75 7.31L5.91 7.82L6.08 8.38L6.25 8.98L6.4 9.62L6.57 10.31L6.74 11L6.9 11.72L7.07 12.44L7.23 13.16L7.39 13.88L7.56 14.57L7.73 15.25L7.88 15.89L8.05 16.49L8.22 17.06L8.38 17.57L8.55 18.02L8.71 18.42L8.87 18.74L9.04 19.01L9.21 19.2L9.36 19.31L9.53 19.35L9.7 19.31L9.86 19.2L10.03 19.01L10.19 18.74L10.35 18.42L10.52 18.02L10.69 17.57L10.85 17.06L11.01 16.49L11.18 15.89L11.34 15.25L11.51 14.57L11.67 13.88L11.83 13.16L12 12.44L12.17 11.72L12.33 11L12.49 10.31L12.66 9.62L12.82 8.98L12.99 8.38L13.15 7.82L13.31 7.31L13.48 6.85L13.65 6.46L13.81 6.13L13.97 5.86L14.14 5.68L14.3 5.57L14.47 5.53L14.64 5.57L14.79 5.68L14.96 5.86L15.13 6.13L15.29 6.46L15.45 6.85L15.62 7.31L15.78 7.82L15.95 8.38L16.12 8.98L16.27 9.62L16.44 10.31L16.61 11L16.77 11.72L16.94 12.44L17.1 13.16L17.26 13.88L17.43 14.57L17.6 15.25L17.75 15.89L17.92 16.49L18.09 17.06L18.25 17.57L18.42 18.02L18.58 18.42L18.74 18.74L18.91 19.01L19.08 19.2L19.23 19.31L19.4 19.35L19.57 19.31L19.73 19.2L19.9 19.01L20.06 18.74L20.22 18.42L20.39 18.02L20.56 17.57L20.72 17.06L20.88 16.49L21.05 15.89L21.21 15.25L21.38 14.57L21.54 13.88L21.7 13.16L21.87 12.44",
    { width: 1.75 }
  ),
  /* @__PURE__ */ circle(4.6, 5.53, 3, { cut: true }),
  /* @__PURE__ */ path("M4.6 5.53h0", { ink: "accent", width: 3.5 }),
];

/** A voice written down: what it said, and the lines it becomes. */
export const transcribe: Glyph = [
  /* @__PURE__ */ path("M2.75 9.09V14.91M5.75 2.86V21.14M8.75 9.69V14.31"),
  /* @__PURE__ */ path("M10 12H12.5M11.25 10.25L13 12L11.25 13.75", {
    ink: "soft",
    width: 1.25,
  }),
  /* @__PURE__ */ path("M15.75 5H21.25M15.75 12H21.25"),
  /* @__PURE__ */ path("M15.75 19H18.75", { ink: "accent" }),
];

export * from "./audiojs.ts";
