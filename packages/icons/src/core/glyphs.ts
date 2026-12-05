/**
 * The glyphs, in one style: a figure in the field 2 to 22 of the 24 grid, drawn in the ink, the soft ink and
 * at most one accent, each computed from what it draws (scripts/glyphs, the style of audio.js's module icons).
 * Written by `bun scripts/glyphs/build.ts`: change the pictures there, not this file.
 */
import { circle, type Glyph, path, rect } from "./glyph.ts";

/** A knob: its travel, the value it is set to, its body and its pointer. */
export const knob: Glyph = [
  path("M5.64 18.36A9 9 0 1 1 18.36 18.36", { ink: "soft" }),
  path("M5.64 18.36A9 9 0 0 1 18.36 5.64", { ink: "accent", width: 1.75 }),
  circle(12, 12, 5),
  path("M12 12L15.54 8.46"),
];

/** Faders: three slots, each level under its cap, the one being set lit. */
export const faders: Glyph = [
  path("M5 3V21M12 3V21M19 3V21", { ink: "soft", width: 1.25 }),
  path("M5 14V21M12 8V21M19 11V21", { width: 1.5 }),
  rect(2.75, 12.75, 4.5, 2.5, 0.75, { kind: "fill" }),
  rect(9.75, 6.75, 4.5, 2.5, 0.75, { ink: "accent", kind: "fill" }),
  rect(16.75, 9.75, 4.5, 2.5, 0.75, { kind: "fill" }),
];

/** A fader: its scale, its slot, the level under its cap. */
export const fader: Glyph = [
  path("M5 4H7M5 8H7M5 12H7M5 16H7M5 20H7", { ink: "soft", width: 1.25 }),
  path("M14 3V21", { ink: "soft", width: 1.25 }),
  path("M14 11V21", { width: 1.5 }),
  rect(10, 8.75, 8, 3.5, 1, { ink: "accent", kind: "fill" }),
];

/** A pad that holds two values: its field, and the point set across and up. */
export const xypad: Glyph = [
  rect(2.75, 2.75, 18.5, 18.5, 2),
  path("M15 3V21M3 9H21", { ink: "soft", width: 1.25 }),
  path("M15 9h0", { ink: "accent", width: 3.5 }),
];

/** A drum pad: its rim, and the rubber struck. */
export const pad: Glyph = [
  rect(2.75, 2.75, 18.5, 18.5, 3),
  rect(6.25, 6.25, 11.5, 11.5, 1.5, { ink: "soft", kind: "fill" }),
  path("M18 6h0", { ink: "accent", width: 1.75 }),
];

/** A keyboard: its white keys, the black keys between them. */
export const piano: Glyph = [
  rect(2.75, 3.75, 18.5, 16.5, 1.5),
  path("M9 13V20M15 13V20", { width: 1.25 }),
  rect(7.5, 3.75, 3, 9.5, 0.5, { kind: "fill" }),
  rect(13.5, 3.75, 3, 9.5, 0.5, { kind: "fill" }),
];

/** A track's mute: its speaker, and the sound struck out. */
export const mute: Glyph = [
  path("M2.75 9H6V15H2.75ZM6 9L11 4.5V19.5L6 15"),
  path("M14.5 9.5L19.5 14.5M19.5 9.5L14.5 14.5", {
    ink: "accent",
    width: 1.75,
  }),
];

/** A sound drawn whole: its peaks in the soft ink, its body inside them (audio.js's). */
export const waveform: Glyph = [
  path(
    "M2 10.04L2.5 9.55L3 7.3L3.5 6.9L4 6.16L4.5 6.31L5 4.41L5.5 2.56L6 5.4L6.5 5.84L7 6.29L7.5 5.64L8 8.42L8.5 9.09L9 9.62L9.5 9.82L10 8.93L10.5 8.93L11 8.93L11.5 6.48L12 7.5L12.5 6.32L13 6.42L13.5 6.69L14 7.32L14.5 7.09L15 8.71L15.5 9.15L16 9.13L16.5 7.75L17 6.81L17.5 5.23L18 4.26L18.5 2.77L19 3.04L19.5 2.84L20 5.93L20.5 7.74L21 8.55L21.5 9.45L22 10.09L22 13.76L21.5 14.34L21 15.18L20.5 15.92L20 17.58L19.5 20.43L19 20.24L18.5 20.49L18 19.12L17.5 18.23L17 16.77L16.5 15.91L16 14.64L15.5 14.62L15 15.03L14.5 16.52L14 16.3L13.5 16.88L13 17.13L12.5 17.22L12 16.14L11.5 17.08L11 14.82L10.5 14.82L10 14.82L9.5 14L9 14.19L8.5 14.68L8 15.3L7.5 17.85L7 17.25L6.5 17.67L6 18.07L5.5 20.68L5 18.99L4.5 17.23L4 17.38L3.5 16.69L3 16.32L2.5 14.25L2 13.81Z",
    { ink: "soft", kind: "fill" }
  ),
  path(
    "M2 11.03L2.5 10.76L3 10.41L3.5 10.01L4 9.6L4.5 9.24L5 8.97L5.5 8.85L6 8.9L6.5 9.11L7 9.44L7.5 9.84L8 10.23L8.5 10.56L9 10.8L9.5 10.91L10 10.88L10.5 10.71L11 10.44L11.5 10.1L12 9.77L12.5 9.53L13 9.45L13.5 9.54L14 9.77L14.5 10.1L15 10.42L15.5 10.64L16 10.69L16.5 10.5L17 10.08L17.5 9.52L18 8.97L18.5 8.61L19 8.58L19.5 8.89L20 9.46L20.5 10.09L21 10.66L21.5 11.07L22 11.32L22 12.63L21.5 12.86L21 13.24L20.5 13.75L20 14.34L19.5 14.86L19 15.15L18.5 15.12L18 14.79L17.5 14.28L17 13.76L16.5 13.38L16 13.21L15.5 13.25L15 13.45L14.5 13.75L14 14.05L13.5 14.27L13 14.35L12.5 14.27L12 14.05L11.5 13.75L11 13.44L10.5 13.18L10 13.03L9.5 13L9 13.1L8.5 13.32L8 13.63L7.5 13.99L7 14.35L6.5 14.66L6 14.85L5.5 14.89L5 14.79L4.5 14.54L4 14.21L3.5 13.83L3 13.46L2.5 13.14L2 12.89Z",
    { kind: "fill" }
  ),
];

/** A level meter: two channels against their scale, the peak held over one. */
export const meter: Glyph = [
  path("M9 21V3M15 21V3", { ink: "soft", kind: "bar", width: 3.5 }),
  path("M9 21V10M15 21V13", { kind: "bar", width: 3.5 }),
  path("M7.25 6.5H10.75", { ink: "accent", kind: "bar", width: 1.5 }),
];

/** A dial gauge: its scale, its needle, the pivot. */
export const gauge: Glyph = [
  path("M3.54 17.08A9 9 0 1 1 20.46 17.08", { ink: "soft" }),
  path(
    "M3.54 17.08L5.66 16.31M4.63 8.84L6.47 10.13M12 5L12 7.25M19.37 8.84L17.53 10.13M20.46 17.08L18.34 16.31",
    { ink: "soft", width: 1.25 }
  ),
  path("M12 14L16.93 7.7", { ink: "accent", width: 1.75 }),
  circle(12, 14, 1.75, { kind: "fill" }),
];

/** A spectrum: the level at each frequency, the area under it. */
export const spectrum: Glyph = [
  path(
    "M2 19.67L2.42 19.04L2.83 17.97L3.25 16.35L3.67 14.16L4.08 11.55L4.5 8.88L4.92 6.63L5.33 5.3L5.75 5.2L6.17 6.33L6.58 8.35L7 10.69L7.42 12.74L7.83 14.03L8.25 14.34L8.67 13.78L9.08 12.75L9.5 11.79L9.92 11.39L10.33 11.83L10.75 13.02L11.17 14.64L11.58 16.22L12 17.35L12.42 17.76L12.83 17.4L13.25 16.47L13.67 15.35L14.08 14.54L14.5 14.41L14.92 15.06L15.33 16.26L15.75 17.58L16.17 18.62L16.58 19.13L17 19.05L17.42 18.53L17.83 17.89L18.25 17.52L18.67 17.65L19.08 18.24L19.5 19.06L19.92 19.8L20.33 20.31L20.75 20.6L21.17 20.73L21.58 20.78L22 20.81V22H2Z",
    { ink: "soft", kind: "fill" }
  ),
  path(
    "M2 19.67L2.42 19.04L2.83 17.97L3.25 16.35L3.67 14.16L4.08 11.55L4.5 8.88L4.92 6.63L5.33 5.3L5.75 5.2L6.17 6.33L6.58 8.35L7 10.69L7.42 12.74L7.83 14.03L8.25 14.34L8.67 13.78L9.08 12.75L9.5 11.79L9.92 11.39L10.33 11.83L10.75 13.02L11.17 14.64L11.58 16.22L12 17.35L12.42 17.76L12.83 17.4L13.25 16.47L13.67 15.35L14.08 14.54L14.5 14.41L14.92 15.06L15.33 16.26L15.75 17.58L16.17 18.62L16.58 19.13L17 19.05L17.42 18.53L17.83 17.89L18.25 17.52L18.67 17.65L19.08 18.24L19.5 19.06L19.92 19.8L20.33 20.31L20.75 20.6L21.17 20.73L21.58 20.78L22 20.81"
  ),
];

/** Spectra one behind the other, its peak moving as time goes back, each hidden, with a gap, where a nearer one stands. */
export const waterfall: Glyph = [
  path(
    "M7 10.5L7.47 10.11L7.94 9.86L8.41 9.66L8.88 9.48L9.34 9.31L9.81 9.15L10.28 8.98L10.75 8.78L11.22 8.51L11.69 8.1L12.16 7.49L12.63 6.62L13.09 5.48L13.56 4.14L14.03 2.75L14.5 1.55L14.97 0.79L15.44 0.64L15.91 1.14L16.38 2.19L16.84 3.55L17.31 4.95L17.78 6.11L18.25 6.83L18.72 7.1L19.19 7.13L19.66 7.29L20.13 7.81L20.59 8.59L21.06 9.37L21.53 9.96L22 10.5",
    { ink: "soft", width: 1.25 }
  ),
  path(
    "M3.21 15.52L4.26 14.42L4.81 14.12L5.27 13.89L5.65 13.67L5.96 13.45L6.25 13.16L6.59 12.66L6.99 11.86L7.42 10.73L7.88 9.35L8.36 7.88L8.88 6.54L9.63 5.38L11.6 4.96L12.72 6.04L13.28 7.26L13.77 8.59L14.21 9.79L14.54 10.47L14.24 10.32L13.73 10.33L14.46 10.02L16.15 10.39L16.96 11.44L17.46 12.45L17.85 13.2L18.13 13.55L18.34 13.72L18.68 13.9L19.16 14.12L19.73 14.42L20.79 15.52V17H3.21Z",
    { cut: true }
  ),
  path(
    "M4.5 16L4.97 15.6L5.44 15.35L5.91 15.11L6.38 14.84L6.84 14.51L7.31 14.03L7.78 13.35L8.25 12.4L8.72 11.18L9.19 9.77L9.66 8.33L10.13 7.11L10.59 6.36L11.06 6.23L11.53 6.74L12 7.76L12.47 9.05L12.94 10.31L13.41 11.24L13.88 11.65L14.34 11.57L14.81 11.34L15.28 11.45L15.75 12.1L16.22 13.05L16.69 13.92L17.16 14.53L17.63 14.89L18.09 15.14L18.56 15.36L19.03 15.61L19.5 16",
    { ink: "soft", width: 1.25 }
  ),
  path(
    "M0.45 21.01L1.33 19.8L1.68 19.43L2.01 18.96L2.39 18.21L2.82 17.16L3.27 15.86L3.75 14.47L4.29 13.16L5.09 11.98L7.16 11.44L8.49 12.48L9.1 13.58L9.58 14.66L9.96 15.45L9.88 15.45L8.74 15.4L8.85 15.27L10.11 14.55L12.15 15.32L12.85 16.49L13.31 17.51L13.65 18.14L13.8 18.31L13.91 18.37L14.21 18.48L14.66 18.62L15.16 18.77L15.68 18.95L16.21 19.15L16.75 19.39L17.35 19.7L18.52 20.93V22.5H0.45Z",
    { cut: true }
  ),
  path(
    "M2 21.5L2.47 20.97L2.94 20.46L3.41 19.79L3.88 18.88L4.34 17.72L4.81 16.38L5.28 15.02L5.75 13.87L6.22 13.15L6.69 13L7.16 13.41L7.63 14.27L8.09 15.32L8.56 16.27L9.03 16.83L9.5 16.84L9.97 16.45L10.44 16.14L10.91 16.36L11.38 17.18L11.84 18.21L12.31 19.06L12.78 19.58L13.25 19.86L13.72 20.03L14.19 20.17L14.66 20.32L15.13 20.48L15.59 20.66L16.06 20.86L16.53 21.11L17 21.5",
    { width: 1.75 }
  ),
];

/** An oscilloscope's trace, and the level it is triggered at, marked at its edge. */
export const scope: Glyph = [
  path("M2 12H22", { ink: "soft", kind: "dash", width: 1.25 }),
  path(
    "M4.5 7.19L4.86 7.99L5.23 8.72L5.59 9.29L5.96 9.71L6.32 10.05L6.69 10.4L7.05 10.9L7.42 11.66L7.78 12.73L8.15 14.08L8.51 15.62L8.88 17.16L9.24 18.49L9.6 19.39L9.97 19.69L10.33 19.29L10.7 18.19L11.06 16.48L11.43 14.36L11.79 12.09L12.16 9.91L12.52 8.08L12.89 6.75L13.25 6.02L13.61 5.87L13.98 6.2L14.34 6.85L14.71 7.65L15.07 8.42L15.44 9.07L15.8 9.55L16.17 9.91L16.53 10.24L16.9 10.66L17.26 11.3L17.63 12.23L17.99 13.47L18.35 14.95L18.72 16.51L19.08 17.96L19.45 19.07L19.81 19.64L20.18 19.55L20.54 18.74L20.91 17.27L21.27 15.31L21.64 13.07L22 10.81",
    { width: 1.75 }
  ),
  path("M2 9.5L5 12L2 14.5Z", { ink: "accent", kind: "fill" }),
];

/** A curve on its axes, and the point dragged on it. */
export const plot: Glyph = [
  path("M2.75 3V21.25H21", { ink: "soft", width: 1.25 }),
  path(
    "M5 18.77L5.35 18.7L5.71 18.63L6.06 18.55L6.42 18.46L6.77 18.36L7.13 18.25L7.48 18.13L7.83 18L8.19 17.86L8.54 17.72L8.9 17.56L9.25 17.39L9.6 17.21L9.96 17.02L10.31 16.83L10.67 16.62L11.02 16.4L11.38 16.17L11.73 15.93L12.08 15.68L12.44 15.41L12.79 15.14L13.15 14.86L13.5 14.56L13.85 14.25L14.21 13.94L14.56 13.61L14.92 13.27L15.27 12.92L15.63 12.55L15.98 12.18L16.33 11.79L16.69 11.39L17.04 10.99L17.4 10.56L17.75 10.13L18.1 9.69L18.46 9.23L18.81 8.76L19.17 8.28L19.52 7.79L19.88 7.28L20.23 6.77L20.58 6.24L20.94 5.7L21.29 5.14L21.65 4.58L22 4",
    { width: 1.75 }
  ),
  path("M15 13.19h0", { ink: "accent", width: 3.5 }),
];

/** Play. */
export const play: Glyph = [
  path("M8 5.5v13l10.5-6.5z", { kind: "fill" }),
  path("M8 5.5v13l10.5-6.5z"),
];

/** Pause. */
export const pause: Glyph = [
  rect(6.25, 5, 3.75, 14, 1, { kind: "fill" }),
  rect(14, 5, 3.75, 14, 1, { kind: "fill" }),
];

/** Stop. */
export const stop: Glyph = [
  rect(5.75, 5.75, 12.5, 12.5, 1.5, { kind: "fill" }),
];

/** Record. */
export const record: Glyph = [
  circle(12, 12, 6.5, { ink: "record", kind: "fill" }),
];

/** A recorder: the record button in its ring. */
export const recorder: Glyph = [
  circle(12, 12, 9),
  circle(12, 12, 4.75, { ink: "record", kind: "fill" }),
];

/** Back to the start: its bar, and the way back to it. */
export const rewind: Glyph = [
  path("M6 5.5V18.5", { kind: "bar", width: 2.25 }),
  path("M18.5 5.5v13L9 12z", { kind: "fill" }),
  path("M18.5 5.5v13L9 12z"),
];

/** A loop: two arrows going round. */
export const loop: Glyph = [
  path(
    "M3.5 12V9.75A2.75 2.75 0 0 1 6.25 7H19.5M16.5 4L19.5 7L16.5 10M20.5 12V14.25A2.75 2.75 0 0 1 17.75 17H4.5M7.5 20L4.5 17L7.5 14",
    { width: 1.75 }
  ),
];

/** A metronome: its case, and its needle with its weight, leaning (`data-part="needle"`), which swings about 12.1, 15.1. */
export const metronome: Glyph = [
  path("M9.4 3.5h5.2l4 17H5.4z", { ink: "soft", kind: "fill" }),
  path("M9.4 3.5h5.2l4 17H5.4z"),
  path("M6.6 17H17.4"),
  path("M12.1 15.1L18.1 7.1", {
    attrs: { "data-part": "needle" },
    ink: "accent",
  }),
  path("M16.55 9.17h0", {
    attrs: { "data-part": "needle" },
    ink: "accent",
    width: 3,
  }),
];

/** Recording from a place: nothing before its bar, the sound recorded after it. */
export const punchin: Glyph = [
  path("M2.75 12H9.5", { ink: "soft", kind: "dash", width: 1.25 }),
  path("M11.5 3.5V20.5", { kind: "bar", width: 2 }),
  path("M15 7V17M18 4.5V19.5M21 8V16", { ink: "record", width: 1.75 }),
];

/** Recording until a place: the sound recorded before its bar, nothing after it. */
export const punchout: Glyph = [
  path("M3 8V16M6 4.5V19.5M9 7V17", { ink: "record", width: 1.75 }),
  path("M12.5 3.5V20.5", { kind: "bar", width: 2 }),
  path("M14.5 12H21.25", { ink: "soft", kind: "dash", width: 1.25 }),
];

/** The beats counted before the bar, the first accented. */
export const countin: Glyph = [
  path("M3.75 12h0", { ink: "accent", width: 3.5 }),
  path("M8.5 12h0M13 12h0", { width: 2.75 }),
  path("M19.5 4.5V19.5", { kind: "bar", width: 2 }),
];

/** Automation armed: the line written, and the dot that writes it. */
export const automationarm: Glyph = [
  path("M2.75 17H7.5", { ink: "soft", width: 1.25 }),
  path("M7.5 17L13 9H15.5", { width: 1.75 }),
  path("M19 9h0", { ink: "record", width: 4 }),
];

/** Tracks: three lanes, each clip where it begins. */
export const tracks: Glyph = [
  path("M2.75 5.5H8M14.5 12H21.25M2.75 18.5H5.5M18.5 18.5H21.25", {
    ink: "soft",
    width: 1.25,
  }),
  path("M11.25 5.5H20.25M3.75 12H11.25M8.75 18.5H15.25", { width: 3.5 }),
];

/** An envelope: struck, falling to where it is held, let go; the level it holds set. */
export const envelope: Glyph = [
  path("M2.75 20.75H21.25", { ink: "soft", width: 1.25 }),
  path("M3 20.75L7 4.5C8.5 9.5 9.75 11 13 11H16C17.5 11 18.5 20.75 21 20.75", {
    width: 1.75,
  }),
  path("M13 11h0", { ink: "accent", width: 3.5 }),
];

/** A step sequencer: two rows of steps, those on filled, the one playing lit. */
export const sequencer: Glyph = [
  path("M7.33 13h4v4h-4zM12.66 7h4v4h-4zM17.99 13h4v4h-4z", {
    ink: "soft",
    kind: "fill",
  }),
  path("M2 13h4v4h-4zM12.66 13h4v4h-4zM17.99 7h4v4h-4z", { kind: "fill" }),
  rect(2, 7, 4, 4, 0, { ink: "accent", kind: "fill" }),
  path("M4 3.5V5M4 19V20.5", { ink: "soft", width: 1.25 }),
];

/** A piano roll: its keys at the side, notes climbing. */
export const pianoroll: Glyph = [
  rect(2.75, 2.75, 4, 18.5, 1, { ink: "soft" }),
  path("M10.25 18.5H12.75M13.25 14H15.75M16.25 9.5H20.75", { width: 2.5 }),
  path("M18.25 5H20.75", { ink: "accent", width: 2.5 }),
];

/** A clip: a sound laid on its track, its title bar over it. */
export const clip: Glyph = [
  path("M2 12H4.25M19.75 12H22", { ink: "soft", width: 1.25 }),
  rect(4.25, 6.5, 15.5, 11, 1.25),
  path("M4.25 7.5H19.75", { kind: "bar", width: 2 }),
  path(
    "M5.5 12.24L5.83 12.04L6.15 11.17L6.47 11.01L6.8 10.72L7.13 10.78L7.45 10.04L7.78 9.32L8.1 10.43L8.43 10.6L8.75 10.77L9.07 10.52L9.4 11.6L9.73 11.87L10.05 12.07L10.38 12.15L10.7 11.8L11.03 11.8L11.35 11.8L11.68 10.85L12 11.24L12.32 10.78L12.65 10.82L12.98 10.93L13.3 11.17L13.63 11.09L13.95 11.72L14.28 11.89L14.6 11.88L14.93 11.34L15.25 10.98L15.58 10.36L15.9 9.98L16.23 9.4L16.55 9.51L16.88 9.43L17.2 10.63L17.52 11.34L17.85 11.65L18.18 12.01L18.5 12.26L18.5 13.69L18.18 13.91L17.85 14.24L17.52 14.53L17.2 15.18L16.88 16.29L16.55 16.21L16.23 16.31L15.9 15.78L15.58 15.43L15.25 14.86L14.93 14.52L14.6 14.03L14.28 14.02L13.95 14.18L13.63 14.76L13.3 14.68L12.98 14.9L12.65 15L12.32 15.04L12 14.61L11.68 14.98L11.35 14.1L11.03 14.1L10.7 14.1L10.38 13.78L10.05 13.85L9.73 14.05L9.4 14.29L9.07 15.28L8.75 15.05L8.43 15.21L8.1 15.37L7.78 16.39L7.45 15.73L7.13 15.04L6.8 15.1L6.47 14.83L6.15 14.68L5.83 13.88L5.5 13.71Z",
    { ink: "soft", kind: "fill" }
  ),
  path(
    "M5.5 12.62L5.83 12.52L6.15 12.38L6.47 12.22L6.8 12.06L7.13 11.92L7.45 11.82L7.78 11.77L8.1 11.79L8.43 11.87L8.75 12L9.07 12.16L9.4 12.31L9.73 12.44L10.05 12.53L10.38 12.57L10.7 12.56L11.03 12.5L11.35 12.39L11.68 12.26L12 12.13L12.32 12.04L12.65 12.01L12.98 12.04L13.3 12.13L13.63 12.26L13.95 12.38L14.28 12.47L14.6 12.49L14.93 12.41L15.25 12.25L15.58 12.03L15.9 11.82L16.23 11.68L16.55 11.67L16.88 11.79L17.2 12.01L17.52 12.26L17.85 12.48L18.18 12.64L18.5 12.73L18.5 13.25L18.18 13.34L17.85 13.48L17.52 13.68L17.2 13.91L16.88 14.12L16.55 14.23L16.23 14.22L15.9 14.09L15.58 13.89L15.25 13.69L14.93 13.54L14.6 13.47L14.28 13.49L13.95 13.57L13.63 13.68L13.3 13.8L12.98 13.89L12.65 13.92L12.32 13.89L12 13.8L11.68 13.68L11.35 13.56L11.03 13.46L10.7 13.4L10.38 13.39L10.05 13.43L9.73 13.51L9.4 13.64L9.07 13.78L8.75 13.92L8.43 14.04L8.1 14.11L7.78 14.13L7.45 14.09L7.13 13.99L6.8 13.86L6.47 13.71L6.15 13.57L5.83 13.44L5.5 13.35Z",
    { kind: "fill" }
  ),
];

/** A value that moves: its points, and the curve between them. */
export const automation: Glyph = [
  path("M4 17.5C10 17.5 13 6.5 20 6.5", { width: 1.75 }),
  rect(2.25, 15.75, 3.5, 3.5, 0.5, { kind: "fill" }),
  rect(18.25, 4.75, 3.5, 3.5, 0.5, { ink: "accent", kind: "fill" }),
];

/** A magnet, to snap to the grid: its body, and its poles. */
export const magnet: Glyph = [
  path("M7.5 3.5V12a4.5 4.5 0 0 0 9 0V3.5", {
    ink: "soft",
    kind: "bar",
    width: 3.5,
  }),
  path("M7.5 3.5V7.5M16.5 3.5V7.5", { kind: "bar", width: 3.5 }),
];

/** A playhead over a sound: its handle, and its line. */
export const playhead: Glyph = [
  path(
    "M3 13.02V14.98M5.5 10.96V17.04M8 10.81V17.19M16 12.25V15.75M18.5 10.9V17.1M21 12.82V15.18",
    { ink: "soft", width: 1.5 }
  ),
  path("M12 8V21.25", { ink: "accent" }),
  path("M8.75 2.75H15.25V6L12 9L8.75 6Z", { ink: "accent", kind: "fill" }),
];

/** A clip cut in two on its track: the halves, and the cut between them. */
export const split: Glyph = [
  path("M2 12H4.25M19.75 12H22", { ink: "soft", width: 1.25 }),
  rect(4.25, 6.5, 6.5, 11, 1.25),
  path("M4.25 7.5H10.75", { kind: "bar", width: 2 }),
  rect(13.25, 6.5, 6.5, 11, 1.25),
  path("M13.25 7.5H19.75", { kind: "bar", width: 2 }),
  path("M12 3.5V20.5", { ink: "accent", width: 1.75 }),
];

/** Clips joined on their track: one clip, where its halves met. */
export const join: Glyph = [
  path("M2 12H4.25M19.75 12H22", { ink: "soft", width: 1.25 }),
  rect(4.25, 6.5, 15.5, 11, 1.25),
  path("M4.25 7.5H19.75", { kind: "bar", width: 2 }),
  path("M12 9.75V16.75", { ink: "soft", kind: "dash", width: 1.25 }),
];

/** A clip faded in and out: its level under the fades, and the fades' curves. */
export const fade: Glyph = [
  path("M2 12H4.25M19.75 12H22", { ink: "soft", width: 1.25 }),
  rect(4.25, 6.5, 15.5, 11, 1.25),
  path("M4.25 7.5H19.75", { kind: "bar", width: 2 }),
  path(
    "M5 16.75L5.41 15.76L5.82 14.8L6.24 13.88L6.65 13.03L7.06 12.27L7.47 11.61L7.88 11.06L8.29 10.65L8.71 10.38L9.12 10.26L9.53 10.25L9.94 10.25L10.35 10.25L10.76 10.25L11.18 10.25L11.59 10.25L12 10.25L12.41 10.25L12.82 10.25L13.24 10.25L13.65 10.25L14.06 10.25L14.47 10.25L14.88 10.26L15.29 10.38L15.71 10.65L16.12 11.06L16.53 11.61L16.94 12.27L17.35 13.03L17.76 13.88L18.18 14.8L18.59 15.76L19 16.75V16.75H5Z",
    { ink: "soft", kind: "fill" }
  ),
  path(
    "M5 16.75L5.41 15.76L5.82 14.8L6.24 13.88L6.65 13.03L7.06 12.27L7.47 11.61L7.88 11.06L8.29 10.65L8.71 10.38L9.12 10.26L9.53 10.25L9.94 10.25L10.35 10.25L10.76 10.25L11.18 10.25L11.59 10.25L12 10.25L12.41 10.25L12.82 10.25L13.24 10.25L13.65 10.25L14.06 10.25L14.47 10.25L14.88 10.26L15.29 10.38L15.71 10.65L16.12 11.06L16.53 11.61L16.94 12.27L17.35 13.03L17.76 13.88L18.18 14.8L18.59 15.76L19 16.75",
    { ink: "accent", width: 1.75 }
  ),
];

/** Fades taken off a clip: its faded level, struck through. */
export const nofades: Glyph = [
  path("M2 12H4.25M19.75 12H22", { ink: "soft", width: 1.25 }),
  rect(4.25, 6.5, 15.5, 11, 1.25),
  path("M4.25 7.5H19.75", { kind: "bar", width: 2 }),
  path(
    "M5 16.75L5.41 15.76L5.82 14.8L6.24 13.88L6.65 13.03L7.06 12.27L7.47 11.61L7.88 11.06L8.29 10.65L8.71 10.38L9.12 10.26L9.53 10.25L9.94 10.25L10.35 10.25L10.76 10.25L11.18 10.25L11.59 10.25L12 10.25L12.41 10.25L12.82 10.25L13.24 10.25L13.65 10.25L14.06 10.25L14.47 10.25L14.88 10.26L15.29 10.38L15.71 10.65L16.12 11.06L16.53 11.61L16.94 12.27L17.35 13.03L17.76 13.88L18.18 14.8L18.59 15.76L19 16.75V16.75H5Z",
    { ink: "soft", kind: "fill" }
  ),
  path("M6.75 10L17.25 16.25", { ink: "accent", width: 1.75 }),
];

/** Time opened: a place, and what follows going on from it. */
export const inserttime: Glyph = [
  path("M3 11.08V12.92M6 10.95V13.05", { ink: "soft", width: 1.5 }),
  path("M9 3.5V20.5", { ink: "accent", width: 1.75 }),
  path("M12 12H20.5M17.5 9L20.5 12L17.5 15"),
];

/** A track's take lanes: the one it plays, and the pieces taken from each under it. */
export const takes: Glyph = [
  path("M3.5 5H20.5", { width: 3 }),
  path("M3.5 12H20.5M3.5 18.5H20.5", { ink: "soft", width: 3 }),
  path("M3.5 12H8.5M14.5 18.5H20.5", { ink: "accent", width: 3 }),
];

/** A lane added under the others. */
export const addlane: Glyph = [
  path("M3.75 4.5H20.25M3.75 10H20.25", { width: 2.5 }),
  path("M2.75 17H12", { ink: "soft", kind: "dash", width: 1.25 }),
  path("M18 13.75V20.25M14.75 17H21.25", { ink: "accent" }),
];

/** An automation lane added: a line of points, and the plus. */
export const addautomation: Glyph = [
  path("M3 13.5H6.5L11 6.5H14", { width: 1.75 }),
  rect(9.25, 4.75, 3.5, 3.5, 0.5, { kind: "fill" }),
  path("M18 14.25V20.75M14.75 17.5H21.25", { ink: "accent" }),
];

/** An audio track added: its sound, and the plus. */
export const addaudiotrack: Glyph = [
  path("M3 8.46V11.54M6 6.39V13.61M9 7.96V12.04M12 8.5V11.5", { width: 1.5 }),
  path("M18 14.25V20.75M14.75 17.5H21.25", { ink: "accent" }),
];

/** A MIDI track added: its notes, and the plus. */
export const addmiditrack: Glyph = [
  path("M3.25 13.5H6.75M7.25 9H10.75M11.25 4.5H14.75", { width: 2.5 }),
  path("M18 14.25V20.75M14.75 17.5H21.25", { ink: "accent" }),
];

/** A take copied down onto its track. */
export const copytotrack: Glyph = [
  path("M5.5 4.5H18.5", { ink: "soft", width: 3 }),
  path("M12 8.5V15.5M9 12.5L12 15.5L15 12.5", { ink: "accent" }),
  path("M5.5 19.5H18.5", { width: 3 }),
];

/** Triplets: three notes beamed, and the bracket under them. */
export const triplets: Glyph = [
  path("M6.5 4.5H19.5", { kind: "bar", width: 2 }),
  path("M6.5 4V14M13 4V14M19.5 4V14", { width: 1.25 }),
  path(
    "M4.75 15.5a1.85 1.4 -20 1 0 3.5 -1a1.85 1.4 -20 1 0 -3.5 1zM11.25 15.5a1.85 1.4 -20 1 0 3.5 -1a1.85 1.4 -20 1 0 -3.5 1zM17.75 15.5a1.85 1.4 -20 1 0 3.5 -1a1.85 1.4 -20 1 0 -3.5 1z",
    { kind: "fill" }
  ),
  path("M4 18.5V20.75H20V18.5", { ink: "soft", width: 1.25 }),
];

/** A finer grid: its lines closer. */
export const finergrid: Glyph = [
  path("M2.75 2.75H21.25M2.75 21.25H21.25", { ink: "soft", width: 1.25 }),
  path("M4 5V19M8 5V19M12 5V19M16 5V19M20 5V19", { kind: "bar", width: 1.5 }),
];

/** A wider grid: its lines further apart. */
export const widergrid: Glyph = [
  path("M2.75 2.75H21.25M2.75 21.25H21.25", { ink: "soft", width: 1.25 }),
  path("M4 5V19M12 5V19M20 5V19", { kind: "bar", width: 1.5 }),
];

/** Every track fitted into the height. */
export const fit: Glyph = [
  path("M2.75 3H21.25M2.75 21H21.25"),
  path("M5.5 7.5H18.5M5.5 12H18.5M5.5 16.5H18.5", { ink: "soft", width: 3 }),
];

/** Done, or chosen. */
export const check: Glyph = [
  path("M4.5 12.5L9.5 17.5L19.5 6.5", { width: 1.75 }),
];

/** Cut: scissors. */
export const cut: Glyph = [
  circle(6.5, 17.5, 3),
  circle(17.5, 17.5, 3),
  path("M8.5 15.25L18.5 3.5M15.5 15.25L5.5 3.5"),
];

/** Copy: a page, and its copy over it. */
export const copy: Glyph = [
  rect(2.75, 2.75, 12.5, 12.5, 1.5, { ink: "soft" }),
  rect(8.75, 8.75, 12.5, 12.5, 1.5, { cut: true }),
  rect(8.75, 8.75, 12.5, 12.5, 1.5),
];

/** Paste: a clipboard, and what it holds. */
export const paste: Glyph = [
  rect(4.25, 4.5, 15.5, 16.75, 1.5),
  rect(8.5, 2.75, 7, 3.75, 1, { kind: "fill" }),
  path("M8.25 11H15.75M8.25 15H12.75", { ink: "soft", width: 1.5 }),
];

/** Duplicate: a clip, and its copy right after it. */
export const duplicate: Glyph = [
  rect(2.75, 6.5, 8, 11, 1.25, { ink: "soft", kind: "fill" }),
  rect(13.25, 6.5, 8, 11, 1.25),
  path("M13.25 7.75H21.25", { kind: "bar", width: 2.5 }),
];

/** Delete: a bin. */
export const trash: Glyph = [
  path("M3.5 6H20.5M9.5 6V3.5H14.5V6M6 6L7 20.5H17L18 6"),
  path("M10 10V16.5M14 10V16.5", { ink: "soft", width: 1.25 }),
];

/** A colour: a drop of it. */
export const drop: Glyph = [
  path(
    "M12 3C15.6 7.4 18.25 10.6 18.25 13.75A6.25 6.25 0 0 1 5.75 13.75C5.75 10.6 8.4 7.4 12 3Z",
    { ink: "accent", kind: "fill" }
  ),
];

/** Draw, or rename: a pencil. */
export const pencil: Glyph = [
  path("M5.5 15L15.5 5L19 8.5L9 18.5Z"),
  path("M13.5 7L17 10.5", { ink: "soft", width: 1.25 }),
  path("M5.5 15L9 18.5L4 20Z", { kind: "fill" }),
];

/** Locked: the padlock shut. */
export const lock: Glyph = [
  path("M8 10.5V7.5a4 4 0 0 1 8 0v3"),
  rect(4.75, 10.5, 14.5, 10.25, 1.75, { kind: "fill" }),
  circle(12, 15.6, 1.5, { cut: true }),
];

/** Unlocked: the padlock open. */
export const unlock: Glyph = [
  path("M8 10.5V7.5a4 4 0 0 1 7.75-1.4"),
  rect(4.75, 10.5, 14.5, 10.25, 1.75),
  path("M12 15.6h0", { width: 2.5 }),
];

/** On and off. */
export const power: Glyph = [
  path("M12 3.25V11", { width: 1.75 }),
  path("M17.14 6.87A8 8 0 1 1 6.86 6.87"),
];

/** Time: a clock. */
export const clock: Glyph = [
  circle(12, 12, 9),
  path("M12 4.5V5.75M19.5 12H18.25M12 19.5V18.25M4.5 12H5.75", {
    ink: "soft",
    width: 1.25,
  }),
  path("M12 7.5V12L15.25 14", { width: 1.75 }),
];

/** Add. */
export const plus: Glyph = [path("M12 5V19M5 12H19", { width: 1.75 })];

/** Take away, or hide. */
export const minus: Glyph = [path("M5 12H19", { width: 1.75 })];

/** More: what else can be done. */
export const more: Glyph = [path("M5.5 12h0M12 12h0M18.5 12h0", { width: 3 })];

/** Up. */
export const arrowup: Glyph = [
  path("M12 19.5V4.5M6 10.5L12 4.5L18 10.5", { width: 1.75 }),
];

/** Down. */
export const arrowdown: Glyph = [
  path("M12 4.5V19.5M6 13.5L12 19.5L18 13.5", { width: 1.75 }),
];

/** Played backwards: a hit dying away the other way, and the way back. */
export const reverse: Glyph = [
  path("M20.5 5H4M7 2L4 5L7 8"),
  path(
    "M4 14.5V15.5M6.67 14.46V15.54M9.33 14.2V15.8M12 13.93V16.07M14.67 13.51V16.49M17.33 12.93V17.07M20 11.79V18.21",
    { width: 1.5 }
  ),
];

/** A row folded or unfolded. */
export const chevron: Glyph = [path("M9 5.5L15.5 12L9 18.5", { width: 1.75 })];

/** Given back to what it was: the way round, backwards. */
export const restore: Glyph = [
  path("M4.75 8.5A8 8 0 1 1 4 13", { width: 1.75 }),
  path("M4 3.75V8.5H8.75", { width: 1.75 }),
];

/** A microphone: its capsule and its stand. */
export const mic: Glyph = [
  rect(8.25, 2.75, 7.5, 11.75, 3.75),
  path("M10.5 7H13.5M10.5 10H13.5", { ink: "soft", width: 1.25 }),
  path("M4.5 11A7.5 7.5 0 0 0 19.5 11M12 18.5V21.25M8 21.25H16"),
];

/** A monitor: its cabinet, its tweeter and its woofer. */
export const speaker: Glyph = [
  rect(4.75, 2.75, 14.5, 18.5, 1.75),
  path(
    "M10.25 7.25a1.75 1.75 0 1 0 3.5 0a1.75 1.75 0 1 0 -3.5 0zM7.75 15a4.25 4.25 0 1 0 8.5 0a4.25 4.25 0 1 0 -8.5 0z",
    { width: 1.25 }
  ),
  circle(12, 15, 1.5, { kind: "fill" }),
];

/** Headphones: the band, and the two cups. */
export const headphones: Glyph = [
  path("M4 15V12a8 8 0 0 1 16 0v3"),
  rect(2.75, 13, 4.5, 8, 1.5, { kind: "fill" }),
  rect(16.75, 13, 4.5, 8, 1.5, { kind: "fill" }),
];

/** A MIDI socket: its five pins round it, and its notch. */
export const midi: Glyph = [
  circle(12, 12, 9),
  path("M6.5 13h0M8.11 9.11h0M12 7.5h0M15.89 9.11h0M17.5 13h0", {
    width: 2.25,
  }),
  path("M10.5 3.75H13.5", { kind: "bar", width: 2 }),
];

/** Stereo: two speakers, left and right, each playing towards the other. */
export const stereo: Glyph = [
  rect(2.75, 8, 5, 8, 1),
  circle(5.25, 12, 1.5, { kind: "fill" }),
  rect(16.25, 8, 5, 8, 1),
  circle(18.75, 12, 1.5, { kind: "fill" }),
  path(
    "M9.14 9.28A4.75 4.75 0 0 1 9.14 14.72M14.86 14.72A4.75 4.75 0 0 1 14.86 9.28",
    { ink: "accent" }
  ),
];

/** Mono: one speaker in the middle, its sound the same on both sides. */
export const mono: Glyph = [
  rect(9, 8, 6, 8, 1),
  circle(12, 12, 2, { kind: "fill" }),
  path(
    "M17.32 8.27A6.5 6.5 0 0 1 17.32 15.73M6.68 15.73A6.5 6.5 0 0 1 6.68 8.27",
    { ink: "accent" }
  ),
];

/** A cassette: its two reels, and the tape between them. */
export const tape: Glyph = [
  rect(2.75, 4.75, 18.5, 14.5, 1.5),
  path(
    "M5.75 10.5a2.25 2.25 0 1 0 4.5 0a2.25 2.25 0 1 0 -4.5 0zM13.75 10.5a2.25 2.25 0 1 0 4.5 0a2.25 2.25 0 1 0 -4.5 0z",
    { width: 1.25 }
  ),
  path("M8 12.75H16", { ink: "soft", width: 1.25 }),
  path("M6.5 19.25L8 15.75H16L17.5 19.25", { width: 1.25 }),
];

/** A record: its grooves, its label, the hole through it. */
export const vinyl: Glyph = [
  circle(12, 12, 9),
  path(
    "M5.25 12a6.75 6.75 0 1 0 13.5 0a6.75 6.75 0 1 0 -13.5 0zM7 12a5 5 0 1 0 10 0a5 5 0 1 0 -10 0z",
    { ink: "soft", width: 1.25 }
  ),
  circle(12, 12, 3, { kind: "fill" }),
  circle(12, 12, 0.9, { cut: true }),
];

/** A jack plug: its cable, its body, its tip. */
export const jack: Glyph = [
  path("M2 12H6.5", { ink: "soft" }),
  rect(6.5, 9, 7.5, 6, 1, { kind: "fill" }),
  path("M14 12H21.5", { kind: "bar", width: 2.25 }),
  rect(18, 10, 0.75, 4, 0, { cut: true }),
];

/** A patchbay: its two rows of sockets, and the cable patched from one to the other. */
export const patchbay: Glyph = [
  rect(2.75, 4.25, 18.5, 5.5, 2.75, { ink: "soft", kind: "fill" }),
  rect(2.75, 14.25, 18.5, 5.5, 2.75, { ink: "soft", kind: "fill" }),
  path(
    "M4.75 7a1.25 1.25 0 1 0 2.5 0a1.25 1.25 0 1 0 -2.5 0zM12.75 7a1.25 1.25 0 1 0 2.5 0a1.25 1.25 0 1 0 -2.5 0zM16.75 7a1.25 1.25 0 1 0 2.5 0a1.25 1.25 0 1 0 -2.5 0zM4.75 17a1.25 1.25 0 1 0 2.5 0a1.25 1.25 0 1 0 -2.5 0zM8.75 17a1.25 1.25 0 1 0 2.5 0a1.25 1.25 0 1 0 -2.5 0zM16.75 17a1.25 1.25 0 1 0 2.5 0a1.25 1.25 0 1 0 -2.5 0z",
    { width: 1.25 }
  ),
  path("M10 7C10 13 14 11 14 17", { ink: "accent", width: 1.75 }),
  path("M10 7h0M14 17h0", { ink: "accent", width: 3.5 }),
];

/** An amplifier: its panel with its knobs and its lamp lit, and its two speakers. */
export const amp: Glyph = [
  rect(2.75, 4.75, 18.5, 14.5, 1.5),
  path("M3.5 9H20.5", { ink: "soft", width: 1.25 }),
  path("M6.5 6.9h0M9.5 6.9h0", { width: 1.75 }),
  path("M17.5 6.9h0", { ink: "accent", width: 2 }),
  circle(8, 14.1, 2.5, { kind: "fill" }),
  circle(16, 14.1, 2.5, { kind: "fill" }),
];

/** A unit of a rack: its screws, its knob, its lamp lit. */
export const rack: Glyph = [
  rect(2.75, 6.75, 18.5, 10.5, 1),
  path("M5 9.25h0M5 14.75h0M19 9.25h0M19 14.75h0", { ink: "soft", width: 1.5 }),
  path("M7.75 12a2.25 2.25 0 1 0 4.5 0a2.25 2.25 0 1 0 -4.5 0z", {
    width: 1.25,
  }),
  path("M13.75 12H15.5", { ink: "soft", width: 1.5 }),
  path("M16 9.25h0", { ink: "accent", width: 1.75 }),
];

/** A compressor's curve, what comes in against what goes out: one to one up to the threshold, flatter over it, the line it would have gone on dashed. */
export const compressor: Glyph = [
  path("M2 2V22H22", { ink: "soft", width: 1.25 }),
  path("M14 10L22 2", { ink: "soft", kind: "dash", width: 1.25 }),
  path(
    "M2 22L2.5 21.5L3 21L3.5 20.5L4 20L4.5 19.5L5 19L5.5 18.5L6 18L6.5 17.5L7 17L7.5 16.5L8 16L8.5 15.5L9 15L9.5 14.5L10 14L10.5 13.5L11 13L11.5 12.5L12 12L12.5 11.52L13 11.09L13.5 10.71L14 10.38L14.5 10.09L15 9.84L15.5 9.65L16 9.5L16.5 9.38L17 9.25L17.5 9.13L18 9L18.5 8.88L19 8.75L19.5 8.63L20 8.5L20.5 8.38L21 8.25L21.5 8.13L22 8",
    { width: 1.75 }
  ),
  path("M14 10.38h0", { ink: "accent", width: 3.5 }),
];

/** An echo: the same hit, softer each time. */
export const delay: Glyph = [
  path(
    "M2.5 21.5L2.5 6.5L2.84 9.4L3.19 11.74L3.53 13.63L3.88 15.15L4.22 16.38L4.56 17.37L4.91 18.17L5.25 18.81L5.59 19.33L5.94 19.75L6.28 20.09L6.63 20.36L6.97 20.58L7.31 20.76L7.66 20.9L8 21.02V21.5Z",
    { kind: "fill" }
  ),
  path(
    "M9 21.5L9 12.5L9.34 14.24L9.69 15.64L10.03 16.78L10.38 17.69L10.72 18.43L11.06 19.02L11.41 19.5L11.75 19.89L12.09 20.2L12.44 20.45L12.78 20.65L13.13 20.82L13.47 20.95L13.81 21.06L14.16 21.14L14.5 21.21V21.5ZM15.5 21.5L15.5 16.25L15.84 17.26L16.19 18.08L16.53 18.74L16.88 19.28L17.22 19.71L17.56 20.05L17.91 20.33L18.25 20.56L18.59 20.74L18.94 20.89L19.28 21.01L19.63 21.1L19.97 21.18L20.31 21.24L20.66 21.29L21 21.33V21.5Z",
    { ink: "soft", kind: "fill" }
  ),
];

/** A room's answer to a clap: the sound straight, its first reflections, the tail dying away. */
export const reverb: Glyph = [
  path("M3 21.5V3M5.5 21.5V10M8 21.5V13.5M10.5 21.5V12", {
    kind: "bar",
    width: 1.5,
  }),
  path(
    "M12.5 13.5L12.82 14.21L13.13 14.86L13.45 15.45L13.77 15.99L14.08 16.48L14.4 16.92L14.72 17.33L15.03 17.7L15.35 18.04L15.67 18.35L15.98 18.63L16.3 18.88L16.62 19.12L16.93 19.33L17.25 19.52L17.57 19.7L17.88 19.86L18.2 20L18.52 20.14L18.83 20.26L19.15 20.37L19.47 20.47L19.78 20.56L20.1 20.64L20.42 20.72L20.73 20.79L21.05 20.85L21.37 20.91L21.68 20.96L22 21.01V21.5H12.5Z",
    { ink: "soft", kind: "fill" }
  ),
];

/** A wave driven until it clips: its crests cut off, and what was cut. */
export const distortion: Glyph = [
  path(
    "M3.87 7L4.27 6.12L4.66 5.33L5.05 4.64L5.44 4.06L5.83 3.6L6.22 3.27L6.61 3.07L7 3L7.39 3.07L7.78 3.27L8.17 3.6L8.56 4.06L8.95 4.64L9.34 5.33L9.73 6.12L10.13 7M13.87 17L14.27 17.88L14.66 18.67L15.05 19.36L15.44 19.94L15.83 20.4L16.22 20.73L16.61 20.93L17 21L17.39 20.93L17.78 20.73L18.17 20.4L18.56 19.94L18.95 19.36L19.34 18.67L19.73 17.88L20.13 17",
    { ink: "soft", width: 1.25 }
  ),
  path(
    "M2 12L2.25 11.29L2.5 10.59L2.75 9.9L3 9.22L3.25 8.56L3.5 7.91L3.75 7.3L4 7L4.25 7L4.5 7L4.75 7L5 7L5.25 7L5.5 7L5.75 7L6 7L6.25 7L6.5 7L6.75 7L7 7L7.25 7L7.5 7L7.75 7L8 7L8.25 7L8.5 7L8.75 7L9 7L9.25 7L9.5 7L9.75 7L10 7L10.25 7.3L10.5 7.91L10.75 8.56L11 9.22L11.25 9.9L11.5 10.59L11.75 11.29L12 12L12.25 12.71L12.5 13.41L12.75 14.1L13 14.78L13.25 15.44L13.5 16.09L13.75 16.7L14 17L14.25 17L14.5 17L14.75 17L15 17L15.25 17L15.5 17L15.75 17L16 17L16.25 17L16.5 17L16.75 17L17 17L17.25 17L17.5 17L17.75 17L18 17L18.25 17L18.5 17L18.75 17L19 17L19.25 17L19.5 17L19.75 17L20 17L20.25 16.7L20.5 16.09L20.75 15.44L21 14.78L21.25 14.1L21.5 13.41L21.75 12.71L22 12",
    { width: 1.75 }
  ),
];

/** A sine. */
export const sine: Glyph = [
  path("M2 12H22", { ink: "soft", width: 1.25 }),
  path(
    "M2 12L2.05 11.88L2.1 11.76L2.15 11.65L2.2 11.53L2.25 11.41L2.3 11.29L2.35 11.18L2.4 11.06L2.45 10.94L2.5 10.83L2.55 10.71L2.6 10.59L2.65 10.48L2.7 10.36L2.75 10.25L2.8 10.13L2.85 10.02L2.9 9.91L2.95 9.79L3 9.68L3.05 9.57L3.1 9.46L3.15 9.35L3.2 9.24L3.25 9.13L3.3 9.02L3.35 8.91L3.4 8.81L3.45 8.7L3.5 8.6L3.55 8.49L3.6 8.39L3.65 8.28L3.7 8.18L3.75 8.08L3.8 7.98L3.85 7.88L3.9 7.78L3.95 7.69L4 7.59L4.05 7.5L4.1 7.4L4.15 7.31L4.2 7.22L4.25 7.13L4.3 7.04L4.35 6.95L4.4 6.87L4.45 6.78L4.5 6.7L4.55 6.61L4.6 6.53L4.65 6.45L4.7 6.37L4.75 6.3L4.8 6.22L4.85 6.15L4.9 6.07L4.95 6L5 5.93L5.05 5.86L5.1 5.8L5.15 5.73L5.2 5.67L5.25 5.61L5.3 5.54L5.35 5.49L5.4 5.43L5.45 5.37L5.5 5.32L5.55 5.26L5.6 5.21L5.65 5.16L5.7 5.12L5.75 5.07L5.8 5.03L5.85 4.98L5.9 4.94L5.95 4.9L6 4.87L6.05 4.83L6.1 4.8L6.15 4.77L6.2 4.74L6.25 4.71L6.3 4.68L6.35 4.66L6.4 4.63L6.45 4.61L6.5 4.59L6.55 4.57L6.6 4.56L6.65 4.55L6.7 4.53L6.75 4.52L6.8 4.51L6.85 4.51L6.9 4.5L6.95 4.5L7 4.5L7.05 4.5L7.1 4.5L7.15 4.51L7.2 4.51L7.25 4.52L7.3 4.53L7.35 4.55L7.4 4.56L7.45 4.57L7.5 4.59L7.55 4.61L7.6 4.63L7.65 4.66L7.7 4.68L7.75 4.71L7.8 4.74L7.85 4.77L7.9 4.8L7.95 4.83L8 4.87L8.05 4.9L8.1 4.94L8.15 4.98L8.2 5.03L8.25 5.07L8.3 5.12L8.35 5.16L8.4 5.21L8.45 5.26L8.5 5.32L8.55 5.37L8.6 5.43L8.65 5.49L8.7 5.54L8.75 5.61L8.8 5.67L8.85 5.73L8.9 5.8L8.95 5.86L9 5.93L9.05 6L9.1 6.07L9.15 6.15L9.2 6.22L9.25 6.3L9.3 6.37L9.35 6.45L9.4 6.53L9.45 6.61L9.5 6.7L9.55 6.78L9.6 6.87L9.65 6.95L9.7 7.04L9.75 7.13L9.8 7.22L9.85 7.31L9.9 7.4L9.95 7.5L10 7.59L10.05 7.69L10.1 7.78L10.15 7.88L10.2 7.98L10.25 8.08L10.3 8.18L10.35 8.28L10.4 8.39L10.45 8.49L10.5 8.6L10.55 8.7L10.6 8.81L10.65 8.91L10.7 9.02L10.75 9.13L10.8 9.24L10.85 9.35L10.9 9.46L10.95 9.57L11 9.68L11.05 9.79L11.1 9.91L11.15 10.02L11.2 10.13L11.25 10.25L11.3 10.36L11.35 10.48L11.4 10.59L11.45 10.71L11.5 10.83L11.55 10.94L11.6 11.06L11.65 11.18L11.7 11.29L11.75 11.41L11.8 11.53L11.85 11.65L11.9 11.76L11.95 11.88L12 12L12.05 12.12L12.1 12.24L12.15 12.35L12.2 12.47L12.25 12.59L12.3 12.71L12.35 12.82L12.4 12.94L12.45 13.06L12.5 13.17L12.55 13.29L12.6 13.41L12.65 13.52L12.7 13.64L12.75 13.75L12.8 13.87L12.85 13.98L12.9 14.09L12.95 14.21L13 14.32L13.05 14.43L13.1 14.54L13.15 14.65L13.2 14.76L13.25 14.87L13.3 14.98L13.35 15.09L13.4 15.19L13.45 15.3L13.5 15.4L13.55 15.51L13.6 15.61L13.65 15.72L13.7 15.82L13.75 15.92L13.8 16.02L13.85 16.12L13.9 16.22L13.95 16.31L14 16.41L14.05 16.5L14.1 16.6L14.15 16.69L14.2 16.78L14.25 16.87L14.3 16.96L14.35 17.05L14.4 17.13L14.45 17.22L14.5 17.3L14.55 17.39L14.6 17.47L14.65 17.55L14.7 17.63L14.75 17.7L14.8 17.78L14.85 17.85L14.9 17.93L14.95 18L15 18.07L15.05 18.14L15.1 18.2L15.15 18.27L15.2 18.33L15.25 18.39L15.3 18.46L15.35 18.51L15.4 18.57L15.45 18.63L15.5 18.68L15.55 18.74L15.6 18.79L15.65 18.84L15.7 18.88L15.75 18.93L15.8 18.97L15.85 19.02L15.9 19.06L15.95 19.1L16 19.13L16.05 19.17L16.1 19.2L16.15 19.23L16.2 19.26L16.25 19.29L16.3 19.32L16.35 19.34L16.4 19.37L16.45 19.39L16.5 19.41L16.55 19.43L16.6 19.44L16.65 19.45L16.7 19.47L16.75 19.48L16.8 19.49L16.85 19.49L16.9 19.5L16.95 19.5L17 19.5L17.05 19.5L17.1 19.5L17.15 19.49L17.2 19.49L17.25 19.48L17.3 19.47L17.35 19.45L17.4 19.44L17.45 19.43L17.5 19.41L17.55 19.39L17.6 19.37L17.65 19.34L17.7 19.32L17.75 19.29L17.8 19.26L17.85 19.23L17.9 19.2L17.95 19.17L18 19.13L18.05 19.1L18.1 19.06L18.15 19.02L18.2 18.97L18.25 18.93L18.3 18.88L18.35 18.84L18.4 18.79L18.45 18.74L18.5 18.68L18.55 18.63L18.6 18.57L18.65 18.51L18.7 18.46L18.75 18.39L18.8 18.33L18.85 18.27L18.9 18.2L18.95 18.14L19 18.07L19.05 18L19.1 17.93L19.15 17.85L19.2 17.78L19.25 17.7L19.3 17.63L19.35 17.55L19.4 17.47L19.45 17.39L19.5 17.3L19.55 17.22L19.6 17.13L19.65 17.05L19.7 16.96L19.75 16.87L19.8 16.78L19.85 16.69L19.9 16.6L19.95 16.5L20 16.41L20.05 16.31L20.1 16.22L20.15 16.12L20.2 16.02L20.25 15.92L20.3 15.82L20.35 15.72L20.4 15.61L20.45 15.51L20.5 15.4L20.55 15.3L20.6 15.19L20.65 15.09L20.7 14.98L20.75 14.87L20.8 14.76L20.85 14.65L20.9 14.54L20.95 14.43L21 14.32L21.05 14.21L21.1 14.09L21.15 13.98L21.2 13.87L21.25 13.75L21.3 13.64L21.35 13.52L21.4 13.41L21.45 13.29L21.5 13.17L21.55 13.06L21.6 12.94L21.65 12.82L21.7 12.71L21.75 12.59L21.8 12.47L21.85 12.35L21.9 12.24L21.95 12.12L22 12",
    { width: 1.75 }
  ),
];

/** A square. */
export const square: Glyph = [
  path("M2 12H22", { ink: "soft", width: 1.25 }),
  path(
    "M2 4.5L2.05 4.5L2.1 4.5L2.15 4.5L2.2 4.5L2.25 4.5L2.3 4.5L2.35 4.5L2.4 4.5L2.45 4.5L2.5 4.5L2.55 4.5L2.6 4.5L2.65 4.5L2.7 4.5L2.75 4.5L2.8 4.5L2.85 4.5L2.9 4.5L2.95 4.5L3 4.5L3.05 4.5L3.1 4.5L3.15 4.5L3.2 4.5L3.25 4.5L3.3 4.5L3.35 4.5L3.4 4.5L3.45 4.5L3.5 4.5L3.55 4.5L3.6 4.5L3.65 4.5L3.7 4.5L3.75 4.5L3.8 4.5L3.85 4.5L3.9 4.5L3.95 4.5L4 4.5L4.05 4.5L4.1 4.5L4.15 4.5L4.2 4.5L4.25 4.5L4.3 4.5L4.35 4.5L4.4 4.5L4.45 4.5L4.5 4.5L4.55 4.5L4.6 4.5L4.65 4.5L4.7 4.5L4.75 4.5L4.8 4.5L4.85 4.5L4.9 4.5L4.95 4.5L5 4.5L5.05 4.5L5.1 4.5L5.15 4.5L5.2 4.5L5.25 4.5L5.3 4.5L5.35 4.5L5.4 4.5L5.45 4.5L5.5 4.5L5.55 4.5L5.6 4.5L5.65 4.5L5.7 4.5L5.75 4.5L5.8 4.5L5.85 4.5L5.9 4.5L5.95 4.5L6 4.5L6.05 4.5L6.1 4.5L6.15 4.5L6.2 4.5L6.25 4.5L6.3 4.5L6.35 4.5L6.4 4.5L6.45 4.5L6.5 4.5L6.55 4.5L6.6 4.5L6.65 4.5L6.7 4.5L6.75 4.5L6.8 4.5L6.85 4.5L6.9 4.5L6.95 4.5L7 4.5L7.05 4.5L7.1 4.5L7.15 4.5L7.2 4.5L7.25 4.5L7.3 4.5L7.35 4.5L7.4 4.5L7.45 4.5L7.5 4.5L7.55 4.5L7.6 4.5L7.65 4.5L7.7 4.5L7.75 4.5L7.8 4.5L7.85 4.5L7.9 4.5L7.95 4.5L8 4.5L8.05 4.5L8.1 4.5L8.15 4.5L8.2 4.5L8.25 4.5L8.3 4.5L8.35 4.5L8.4 4.5L8.45 4.5L8.5 4.5L8.55 4.5L8.6 4.5L8.65 4.5L8.7 4.5L8.75 4.5L8.8 4.5L8.85 4.5L8.9 4.5L8.95 4.5L9 4.5L9.05 4.5L9.1 4.5L9.15 4.5L9.2 4.5L9.25 4.5L9.3 4.5L9.35 4.5L9.4 4.5L9.45 4.5L9.5 4.5L9.55 4.5L9.6 4.5L9.65 4.5L9.7 4.5L9.75 4.5L9.8 4.5L9.85 4.5L9.9 4.5L9.95 4.5L10 4.5L10.05 4.5L10.1 4.5L10.15 4.5L10.2 4.5L10.25 4.5L10.3 4.5L10.35 4.5L10.4 4.5L10.45 4.5L10.5 4.5L10.55 4.5L10.6 4.5L10.65 4.5L10.7 4.5L10.75 4.5L10.8 4.5L10.85 4.5L10.9 4.5L10.95 4.5L11 4.5L11.05 4.5L11.1 4.5L11.15 4.5L11.2 4.5L11.25 4.5L11.3 4.5L11.35 4.5L11.4 4.5L11.45 4.5L11.5 4.5L11.55 4.5L11.6 4.5L11.65 4.5L11.7 4.5L11.75 4.5L11.8 4.5L11.85 4.5L11.9 4.5L11.95 4.5L12 19.5L12.05 19.5L12.1 19.5L12.15 19.5L12.2 19.5L12.25 19.5L12.3 19.5L12.35 19.5L12.4 19.5L12.45 19.5L12.5 19.5L12.55 19.5L12.6 19.5L12.65 19.5L12.7 19.5L12.75 19.5L12.8 19.5L12.85 19.5L12.9 19.5L12.95 19.5L13 19.5L13.05 19.5L13.1 19.5L13.15 19.5L13.2 19.5L13.25 19.5L13.3 19.5L13.35 19.5L13.4 19.5L13.45 19.5L13.5 19.5L13.55 19.5L13.6 19.5L13.65 19.5L13.7 19.5L13.75 19.5L13.8 19.5L13.85 19.5L13.9 19.5L13.95 19.5L14 19.5L14.05 19.5L14.1 19.5L14.15 19.5L14.2 19.5L14.25 19.5L14.3 19.5L14.35 19.5L14.4 19.5L14.45 19.5L14.5 19.5L14.55 19.5L14.6 19.5L14.65 19.5L14.7 19.5L14.75 19.5L14.8 19.5L14.85 19.5L14.9 19.5L14.95 19.5L15 19.5L15.05 19.5L15.1 19.5L15.15 19.5L15.2 19.5L15.25 19.5L15.3 19.5L15.35 19.5L15.4 19.5L15.45 19.5L15.5 19.5L15.55 19.5L15.6 19.5L15.65 19.5L15.7 19.5L15.75 19.5L15.8 19.5L15.85 19.5L15.9 19.5L15.95 19.5L16 19.5L16.05 19.5L16.1 19.5L16.15 19.5L16.2 19.5L16.25 19.5L16.3 19.5L16.35 19.5L16.4 19.5L16.45 19.5L16.5 19.5L16.55 19.5L16.6 19.5L16.65 19.5L16.7 19.5L16.75 19.5L16.8 19.5L16.85 19.5L16.9 19.5L16.95 19.5L17 19.5L17.05 19.5L17.1 19.5L17.15 19.5L17.2 19.5L17.25 19.5L17.3 19.5L17.35 19.5L17.4 19.5L17.45 19.5L17.5 19.5L17.55 19.5L17.6 19.5L17.65 19.5L17.7 19.5L17.75 19.5L17.8 19.5L17.85 19.5L17.9 19.5L17.95 19.5L18 19.5L18.05 19.5L18.1 19.5L18.15 19.5L18.2 19.5L18.25 19.5L18.3 19.5L18.35 19.5L18.4 19.5L18.45 19.5L18.5 19.5L18.55 19.5L18.6 19.5L18.65 19.5L18.7 19.5L18.75 19.5L18.8 19.5L18.85 19.5L18.9 19.5L18.95 19.5L19 19.5L19.05 19.5L19.1 19.5L19.15 19.5L19.2 19.5L19.25 19.5L19.3 19.5L19.35 19.5L19.4 19.5L19.45 19.5L19.5 19.5L19.55 19.5L19.6 19.5L19.65 19.5L19.7 19.5L19.75 19.5L19.8 19.5L19.85 19.5L19.9 19.5L19.95 19.5L20 19.5L20.05 19.5L20.1 19.5L20.15 19.5L20.2 19.5L20.25 19.5L20.3 19.5L20.35 19.5L20.4 19.5L20.45 19.5L20.5 19.5L20.55 19.5L20.6 19.5L20.65 19.5L20.7 19.5L20.75 19.5L20.8 19.5L20.85 19.5L20.9 19.5L20.95 19.5L21 19.5L21.05 19.5L21.1 19.5L21.15 19.5L21.2 19.5L21.25 19.5L21.3 19.5L21.35 19.5L21.4 19.5L21.45 19.5L21.5 19.5L21.55 19.5L21.6 19.5L21.65 19.5L21.7 19.5L21.75 19.5L21.8 19.5L21.85 19.5L21.9 19.5L21.95 19.5L22 19.5",
    { width: 1.75 }
  ),
];

/** A sawtooth. */
export const sawtooth: Glyph = [
  path("M2 12H22", { ink: "soft", width: 1.25 }),
  path(
    "M2 12L2.05 11.96L2.1 11.93L2.15 11.89L2.2 11.85L2.25 11.81L2.3 11.78L2.35 11.74L2.4 11.7L2.45 11.66L2.5 11.63L2.55 11.59L2.6 11.55L2.65 11.51L2.7 11.47L2.75 11.44L2.8 11.4L2.85 11.36L2.9 11.32L2.95 11.29L3 11.25L3.05 11.21L3.1 11.18L3.15 11.14L3.2 11.1L3.25 11.06L3.3 11.03L3.35 10.99L3.4 10.95L3.45 10.91L3.5 10.88L3.55 10.84L3.6 10.8L3.65 10.76L3.7 10.72L3.75 10.69L3.8 10.65L3.85 10.61L3.9 10.57L3.95 10.54L4 10.5L4.05 10.46L4.1 10.43L4.15 10.39L4.2 10.35L4.25 10.31L4.3 10.28L4.35 10.24L4.4 10.2L4.45 10.16L4.5 10.13L4.55 10.09L4.6 10.05L4.65 10.01L4.7 9.97L4.75 9.94L4.8 9.9L4.85 9.86L4.9 9.82L4.95 9.79L5 9.75L5.05 9.71L5.1 9.68L5.15 9.64L5.2 9.6L5.25 9.56L5.3 9.53L5.35 9.49L5.4 9.45L5.45 9.41L5.5 9.38L5.55 9.34L5.6 9.3L5.65 9.26L5.7 9.22L5.75 9.19L5.8 9.15L5.85 9.11L5.9 9.07L5.95 9.04L6 9L6.05 8.96L6.1 8.93L6.15 8.89L6.2 8.85L6.25 8.81L6.3 8.78L6.35 8.74L6.4 8.7L6.45 8.66L6.5 8.63L6.55 8.59L6.6 8.55L6.65 8.51L6.7 8.47L6.75 8.44L6.8 8.4L6.85 8.36L6.9 8.32L6.95 8.29L7 8.25L7.05 8.21L7.1 8.18L7.15 8.14L7.2 8.1L7.25 8.06L7.3 8.03L7.35 7.99L7.4 7.95L7.45 7.91L7.5 7.88L7.55 7.84L7.6 7.8L7.65 7.76L7.7 7.72L7.75 7.69L7.8 7.65L7.85 7.61L7.9 7.57L7.95 7.54L8 7.5L8.05 7.46L8.1 7.42L8.15 7.39L8.2 7.35L8.25 7.31L8.3 7.27L8.35 7.24L8.4 7.2L8.45 7.16L8.5 7.13L8.55 7.09L8.6 7.05L8.65 7.01L8.7 6.98L8.75 6.94L8.8 6.9L8.85 6.86L8.9 6.82L8.95 6.79L9 6.75L9.05 6.71L9.1 6.68L9.15 6.64L9.2 6.6L9.25 6.56L9.3 6.52L9.35 6.49L9.4 6.45L9.45 6.41L9.5 6.38L9.55 6.34L9.6 6.3L9.65 6.26L9.7 6.23L9.75 6.19L9.8 6.15L9.85 6.11L9.9 6.07L9.95 6.04L10 6L10.05 5.96L10.1 5.93L10.15 5.89L10.2 5.85L10.25 5.81L10.3 5.77L10.35 5.74L10.4 5.7L10.45 5.66L10.5 5.63L10.55 5.59L10.6 5.55L10.65 5.51L10.7 5.48L10.75 5.44L10.8 5.4L10.85 5.36L10.9 5.33L10.95 5.29L11 5.25L11.05 5.21L11.1 5.18L11.15 5.14L11.2 5.1L11.25 5.06L11.3 5.02L11.35 4.99L11.4 4.95L11.45 4.91L11.5 4.88L11.55 4.84L11.6 4.8L11.65 4.76L11.7 4.73L11.75 4.69L11.8 4.65L11.85 4.61L11.9 4.58L11.95 4.54L12 19.5L12.05 19.46L12.1 19.43L12.15 19.39L12.2 19.35L12.25 19.31L12.3 19.27L12.35 19.24L12.4 19.2L12.45 19.16L12.5 19.13L12.55 19.09L12.6 19.05L12.65 19.01L12.7 18.98L12.75 18.94L12.8 18.9L12.85 18.86L12.9 18.82L12.95 18.79L13 18.75L13.05 18.71L13.1 18.68L13.15 18.64L13.2 18.6L13.25 18.56L13.3 18.52L13.35 18.49L13.4 18.45L13.45 18.41L13.5 18.38L13.55 18.34L13.6 18.3L13.65 18.26L13.7 18.23L13.75 18.19L13.8 18.15L13.85 18.11L13.9 18.07L13.95 18.04L14 18L14.05 17.96L14.1 17.93L14.15 17.89L14.2 17.85L14.25 17.81L14.3 17.77L14.35 17.74L14.4 17.7L14.45 17.66L14.5 17.63L14.55 17.59L14.6 17.55L14.65 17.51L14.7 17.48L14.75 17.44L14.8 17.4L14.85 17.36L14.9 17.32L14.95 17.29L15 17.25L15.05 17.21L15.1 17.18L15.15 17.14L15.2 17.1L15.25 17.06L15.3 17.02L15.35 16.99L15.4 16.95L15.45 16.91L15.5 16.88L15.55 16.84L15.6 16.8L15.65 16.76L15.7 16.73L15.75 16.69L15.8 16.65L15.85 16.61L15.9 16.57L15.95 16.54L16 16.5L16.05 16.46L16.1 16.42L16.15 16.39L16.2 16.35L16.25 16.31L16.3 16.27L16.35 16.24L16.4 16.2L16.45 16.16L16.5 16.13L16.55 16.09L16.6 16.05L16.65 16.01L16.7 15.97L16.75 15.94L16.8 15.9L16.85 15.86L16.9 15.83L16.95 15.79L17 15.75L17.05 15.71L17.1 15.67L17.15 15.64L17.2 15.6L17.25 15.56L17.3 15.53L17.35 15.49L17.4 15.45L17.45 15.41L17.5 15.38L17.55 15.34L17.6 15.3L17.65 15.26L17.7 15.23L17.75 15.19L17.8 15.15L17.85 15.11L17.9 15.08L17.95 15.04L18 15L18.05 14.96L18.1 14.92L18.15 14.89L18.2 14.85L18.25 14.81L18.3 14.77L18.35 14.74L18.4 14.7L18.45 14.66L18.5 14.63L18.55 14.59L18.6 14.55L18.65 14.51L18.7 14.48L18.75 14.44L18.8 14.4L18.85 14.36L18.9 14.32L18.95 14.29L19 14.25L19.05 14.21L19.1 14.17L19.15 14.14L19.2 14.1L19.25 14.06L19.3 14.03L19.35 13.99L19.4 13.95L19.45 13.91L19.5 13.88L19.55 13.84L19.6 13.8L19.65 13.76L19.7 13.72L19.75 13.69L19.8 13.65L19.85 13.61L19.9 13.58L19.95 13.54L20 13.5L20.05 13.46L20.1 13.42L20.15 13.39L20.2 13.35L20.25 13.31L20.3 13.27L20.35 13.24L20.4 13.2L20.45 13.16L20.5 13.13L20.55 13.09L20.6 13.05L20.65 13.01L20.7 12.98L20.75 12.94L20.8 12.9L20.85 12.86L20.9 12.83L20.95 12.79L21 12.75L21.05 12.71L21.1 12.67L21.15 12.64L21.2 12.6L21.25 12.56L21.3 12.52L21.35 12.49L21.4 12.45L21.45 12.41L21.5 12.38L21.55 12.34L21.6 12.3L21.65 12.26L21.7 12.22L21.75 12.19L21.8 12.15L21.85 12.11L21.9 12.08L21.95 12.04L22 12",
    { width: 1.75 }
  ),
];

/** A triangle. */
export const triangle: Glyph = [
  path("M2 12H22", { ink: "soft", width: 1.25 }),
  path(
    "M2 12L2.05 11.93L2.1 11.85L2.15 11.78L2.2 11.7L2.25 11.63L2.3 11.55L2.35 11.47L2.4 11.4L2.45 11.32L2.5 11.25L2.55 11.18L2.6 11.1L2.65 11.03L2.7 10.95L2.75 10.88L2.8 10.8L2.85 10.72L2.9 10.65L2.95 10.57L3 10.5L3.05 10.43L3.1 10.35L3.15 10.28L3.2 10.2L3.25 10.13L3.3 10.05L3.35 9.97L3.4 9.9L3.45 9.82L3.5 9.75L3.55 9.68L3.6 9.6L3.65 9.53L3.7 9.45L3.75 9.38L3.8 9.3L3.85 9.22L3.9 9.15L3.95 9.07L4 9L4.05 8.93L4.1 8.85L4.15 8.77L4.2 8.7L4.25 8.63L4.3 8.55L4.35 8.48L4.4 8.4L4.45 8.32L4.5 8.25L4.55 8.18L4.6 8.1L4.65 8.03L4.7 7.95L4.75 7.88L4.8 7.8L4.85 7.73L4.9 7.65L4.95 7.57L5 7.5L5.05 7.42L5.1 7.35L5.15 7.27L5.2 7.2L5.25 7.13L5.3 7.05L5.35 6.98L5.4 6.9L5.45 6.82L5.5 6.75L5.55 6.68L5.6 6.6L5.65 6.52L5.7 6.45L5.75 6.38L5.8 6.3L5.85 6.23L5.9 6.15L5.95 6.07L6 6L6.05 5.93L6.1 5.85L6.15 5.77L6.2 5.7L6.25 5.63L6.3 5.55L6.35 5.48L6.4 5.4L6.45 5.33L6.5 5.25L6.55 5.18L6.6 5.1L6.65 5.02L6.7 4.95L6.75 4.88L6.8 4.8L6.85 4.73L6.9 4.65L6.95 4.58L7 4.5L7.05 4.58L7.1 4.65L7.15 4.73L7.2 4.8L7.25 4.88L7.3 4.95L7.35 5.02L7.4 5.1L7.45 5.18L7.5 5.25L7.55 5.32L7.6 5.4L7.65 5.48L7.7 5.55L7.75 5.62L7.8 5.7L7.85 5.77L7.9 5.85L7.95 5.92L8 6L8.05 6.08L8.1 6.15L8.15 6.22L8.2 6.3L8.25 6.38L8.3 6.45L8.35 6.53L8.4 6.6L8.45 6.67L8.5 6.75L8.55 6.83L8.6 6.9L8.65 6.98L8.7 7.05L8.75 7.13L8.8 7.2L8.85 7.27L8.9 7.35L8.95 7.42L9 7.5L9.05 7.58L9.1 7.65L9.15 7.73L9.2 7.8L9.25 7.88L9.3 7.95L9.35 8.03L9.4 8.1L9.45 8.17L9.5 8.25L9.55 8.33L9.6 8.4L9.65 8.47L9.7 8.55L9.75 8.63L9.8 8.7L9.85 8.77L9.9 8.85L9.95 8.92L10 9L10.05 9.08L10.1 9.15L10.15 9.23L10.2 9.3L10.25 9.38L10.3 9.45L10.35 9.52L10.4 9.6L10.45 9.68L10.5 9.75L10.55 9.83L10.6 9.9L10.65 9.97L10.7 10.05L10.75 10.13L10.8 10.2L10.85 10.28L10.9 10.35L10.95 10.42L11 10.5L11.05 10.58L11.1 10.65L11.15 10.73L11.2 10.8L11.25 10.88L11.3 10.95L11.35 11.02L11.4 11.1L11.45 11.17L11.5 11.25L11.55 11.33L11.6 11.4L11.65 11.48L11.7 11.55L11.75 11.63L11.8 11.7L11.85 11.78L11.9 11.85L11.95 11.92L12 12L12.05 12.08L12.1 12.15L12.15 12.23L12.2 12.3L12.25 12.37L12.3 12.45L12.35 12.52L12.4 12.6L12.45 12.67L12.5 12.75L12.55 12.83L12.6 12.9L12.65 12.97L12.7 13.05L12.75 13.13L12.8 13.2L12.85 13.27L12.9 13.35L12.95 13.42L13 13.5L13.05 13.57L13.1 13.65L13.15 13.72L13.2 13.8L13.25 13.88L13.3 13.95L13.35 14.03L13.4 14.1L13.45 14.18L13.5 14.25L13.55 14.32L13.6 14.4L13.65 14.48L13.7 14.55L13.75 14.63L13.8 14.7L13.85 14.78L13.9 14.85L13.95 14.92L14 15L14.05 15.08L14.1 15.15L14.15 15.23L14.2 15.3L14.25 15.38L14.3 15.45L14.35 15.52L14.4 15.6L14.45 15.67L14.5 15.75L14.55 15.83L14.6 15.9L14.65 15.98L14.7 16.05L14.75 16.13L14.8 16.2L14.85 16.27L14.9 16.35L14.95 16.42L15 16.5L15.05 16.58L15.1 16.65L15.15 16.73L15.2 16.8L15.25 16.88L15.3 16.95L15.35 17.02L15.4 17.1L15.45 17.18L15.5 17.25L15.55 17.32L15.6 17.4L15.65 17.48L15.7 17.55L15.75 17.63L15.8 17.7L15.85 17.77L15.9 17.85L15.95 17.93L16 18L16.05 18.07L16.1 18.15L16.15 18.22L16.2 18.3L16.25 18.38L16.3 18.45L16.35 18.52L16.4 18.6L16.45 18.67L16.5 18.75L16.55 18.83L16.6 18.9L16.65 18.97L16.7 19.05L16.75 19.13L16.8 19.2L16.85 19.28L16.9 19.35L16.95 19.42L17 19.5L17.05 19.42L17.1 19.35L17.15 19.28L17.2 19.2L17.25 19.13L17.3 19.05L17.35 18.97L17.4 18.9L17.45 18.83L17.5 18.75L17.55 18.67L17.6 18.6L17.65 18.52L17.7 18.45L17.75 18.38L17.8 18.3L17.85 18.22L17.9 18.15L17.95 18.07L18 18L18.05 17.93L18.1 17.85L18.15 17.78L18.2 17.7L18.25 17.63L18.3 17.55L18.35 17.47L18.4 17.4L18.45 17.32L18.5 17.25L18.55 17.18L18.6 17.1L18.65 17.03L18.7 16.95L18.75 16.88L18.8 16.8L18.85 16.73L18.9 16.65L18.95 16.58L19 16.5L19.05 16.42L19.1 16.35L19.15 16.28L19.2 16.2L19.25 16.13L19.3 16.05L19.35 15.97L19.4 15.9L19.45 15.83L19.5 15.75L19.55 15.67L19.6 15.6L19.65 15.53L19.7 15.45L19.75 15.38L19.8 15.3L19.85 15.22L19.9 15.15L19.95 15.08L20 15L20.05 14.92L20.1 14.85L20.15 14.78L20.2 14.7L20.25 14.63L20.3 14.55L20.35 14.47L20.4 14.4L20.45 14.32L20.5 14.25L20.55 14.18L20.6 14.1L20.65 14.03L20.7 13.95L20.75 13.88L20.8 13.8L20.85 13.72L20.9 13.65L20.95 13.57L21 13.5L21.05 13.42L21.1 13.35L21.15 13.28L21.2 13.2L21.25 13.13L21.3 13.05L21.35 12.97L21.4 12.9L21.45 12.83L21.5 12.75L21.55 12.67L21.6 12.6L21.65 12.53L21.7 12.45L21.75 12.37L21.8 12.3L21.85 12.22L21.9 12.15L21.95 12.08L22 12",
    { width: 1.75 }
  ),
];

/** A low-pass: flat, then falling away past its cutoff, set. */
export const lowpass: Glyph = [
  path(
    "M2 7L2.31 7L2.63 7L2.94 7L3.25 7L3.56 7L3.88 7L4.19 7L4.5 7L4.81 7L5.13 7L5.44 7L5.75 7L6.06 7L6.38 7L6.69 7L7 7L7.31 7L7.63 7.01L7.94 7.01L8.25 7.01L8.56 7.02L8.88 7.03L9.19 7.04L9.5 7.07L9.81 7.1L10.13 7.16L10.44 7.24L10.75 7.36L11.06 7.53L11.38 7.77L11.69 8.09L12 8.51L12.31 9.03L12.63 9.64L12.94 10.34L13.25 11.11L13.56 11.93L13.88 12.79L14.19 13.67L14.5 14.57L14.81 15.49L15.13 16.41L15.44 17.34L15.75 18.27L16.06 19.2L16.38 20.14L16.69 21.07L17 22L17.31 22L17.63 22L17.94 22L18.25 22L18.56 22L18.88 22L19.19 22L19.5 22L19.81 22L20.13 22L20.44 22L20.75 22L21.06 22L21.38 22L21.69 22L22 22",
    { width: 1.75 }
  ),
  path("M12 8.51h0", { ink: "accent", width: 3.5 }),
];

/** A high-pass: rising to flat from its cutoff, set. */
export const highpass: Glyph = [
  path(
    "M2 22L2.31 22L2.63 22L2.94 22L3.25 22L3.56 22L3.88 22L4.19 22L4.5 22L4.81 22L5.13 22L5.44 22L5.75 22L6.06 22L6.38 22L6.69 22L7 22L7.31 21.06L7.63 20.12L7.94 19.19L8.25 18.26L8.56 17.33L8.88 16.4L9.19 15.48L9.5 14.56L9.81 13.66L10.13 12.78L10.44 11.92L10.75 11.1L11.06 10.33L11.38 9.63L11.69 9.02L12 8.5L12.31 8.08L12.63 7.76L12.94 7.52L13.25 7.35L13.56 7.24L13.88 7.16L14.19 7.1L14.5 7.07L14.81 7.04L15.13 7.03L15.44 7.02L15.75 7.01L16.06 7.01L16.38 7.01L16.69 7L17 7L17.31 7L17.63 7L17.94 7L18.25 7L18.56 7L18.88 7L19.19 7L19.5 7L19.81 7L20.13 7L20.44 7L20.75 7L21.06 7L21.38 7L21.69 7L22 7",
    { width: 1.75 }
  ),
  path("M12 8.51h0", { ink: "accent", width: 3.5 }),
];

/** A band-pass: the band about its centre, set, let through. */
export const bandpass: Glyph = [
  path(
    "M2 21.79L2.31 21.32L2.63 20.85L2.94 20.38L3.25 19.91L3.56 19.44L3.88 18.97L4.19 18.49L4.5 18.02L4.81 17.55L5.13 17.08L5.44 16.6L5.75 16.13L6.06 15.65L6.38 15.17L6.69 14.69L7 14.2L7.31 13.71L7.63 13.21L7.94 12.71L8.25 12.2L8.56 11.68L8.88 11.15L9.19 10.61L9.5 10.05L9.81 9.47L10.13 8.88L10.44 8.27L10.75 7.65L11.06 7.05L11.38 6.52L11.69 6.14L12 6L12.31 6.14L12.63 6.53L12.94 7.06L13.25 7.66L13.56 8.28L13.88 8.89L14.19 9.48L14.5 10.06L14.81 10.62L15.13 11.16L15.44 11.69L15.75 12.21L16.06 12.72L16.38 13.22L16.69 13.72L17 14.21L17.31 14.69L17.63 15.17L17.94 15.65L18.25 16.13L18.56 16.61L18.88 17.08L19.19 17.56L19.5 18.03L19.81 18.5L20.13 18.97L20.44 19.44L20.75 19.91L21.06 20.38L21.38 20.85L21.69 21.32L22 21.79",
    { width: 1.75 }
  ),
  path("M12 6h0", { ink: "accent", width: 3.5 }),
];

/** A notch: one narrow band taken out at its centre, set. */
export const notch: Glyph = [
  path(
    "M2 6.01L2.31 6.01L2.63 6.02L2.94 6.02L3.25 6.03L3.56 6.03L3.88 6.04L4.19 6.05L4.5 6.06L4.81 6.07L5.13 6.09L5.44 6.11L5.75 6.14L6.06 6.18L6.38 6.22L6.69 6.27L7 6.33L7.31 6.41L7.63 6.51L7.94 6.63L8.25 6.78L8.56 6.97L8.88 7.19L9.19 7.47L9.5 7.81L9.81 8.23L10.13 8.76L10.44 9.43L10.75 10.3L11.06 11.47L11.38 13.18L11.69 16.17L12 22L12.31 16.11L12.63 13.15L12.94 11.45L13.25 10.29L13.56 9.42L13.88 8.76L14.19 8.23L14.5 7.81L14.81 7.46L15.13 7.19L15.44 6.96L15.75 6.78L16.06 6.63L16.38 6.51L16.69 6.41L17 6.33L17.31 6.27L17.63 6.22L17.94 6.18L18.25 6.14L18.56 6.11L18.88 6.09L19.19 6.07L19.5 6.06L19.81 6.05L20.13 6.04L20.44 6.03L20.75 6.03L21.06 6.02L21.38 6.02L21.69 6.01L22 6.01",
    { width: 1.75 }
  ),
  path("M12 21.25h0", { ink: "accent", width: 3.5 }),
];

/** A low shelf: the lows raised, about the frequency set. */
export const lowshelf: Glyph = [
  path("M2 12H22", { ink: "soft", width: 1.25 }),
  path(
    "M2 4.5L2.31 4.5L2.63 4.5L2.94 4.5L3.25 4.5L3.56 4.5L3.88 4.5L4.19 4.5L4.5 4.5L4.81 4.5L5.13 4.5L5.44 4.5L5.75 4.5L6.06 4.5L6.38 4.5L6.69 4.51L7 4.51L7.31 4.51L7.63 4.52L7.94 4.53L8.25 4.55L8.56 4.58L8.88 4.62L9.19 4.68L9.5 4.78L9.81 4.92L10.13 5.12L10.44 5.4L10.75 5.78L11.06 6.26L11.38 6.86L11.69 7.53L12 8.25L12.31 8.98L12.63 9.65L12.94 10.24L13.25 10.73L13.56 11.11L13.88 11.38L14.19 11.58L14.5 11.72L14.81 11.82L15.13 11.88L15.44 11.92L15.75 11.95L16.06 11.97L16.38 11.98L16.69 11.99L17 11.99L17.31 11.99L17.63 12L17.94 12L18.25 12L18.56 12L18.88 12L19.19 12L19.5 12L19.81 12L20.13 12L20.44 12L20.75 12L21.06 12L21.38 12L21.69 12L22 12",
    { width: 1.75 }
  ),
  path("M12 8.25h0", { ink: "accent", width: 3.5 }),
];

/** A high shelf: the highs raised, about the frequency set. */
export const highshelf: Glyph = [
  path("M2 12H22", { ink: "soft", width: 1.25 }),
  path(
    "M2 12L2.31 12L2.63 12L2.94 12L3.25 12L3.56 12L3.88 12L4.19 12L4.5 12L4.81 12L5.13 12L5.44 12L5.75 12L6.06 12L6.38 12L6.69 11.99L7 11.99L7.31 11.99L7.63 11.98L7.94 11.97L8.25 11.95L8.56 11.92L8.88 11.88L9.19 11.82L9.5 11.72L9.81 11.58L10.13 11.38L10.44 11.1L10.75 10.72L11.06 10.24L11.38 9.64L11.69 8.97L12 8.25L12.31 7.52L12.63 6.85L12.94 6.26L13.25 5.77L13.56 5.39L13.88 5.12L14.19 4.92L14.5 4.78L14.81 4.68L15.13 4.62L15.44 4.58L15.75 4.55L16.06 4.53L16.38 4.52L16.69 4.51L17 4.51L17.31 4.51L17.63 4.5L17.94 4.5L18.25 4.5L18.56 4.5L18.88 4.5L19.19 4.5L19.5 4.5L19.81 4.5L20.13 4.5L20.44 4.5L20.75 4.5L21.06 4.5L21.38 4.5L21.69 4.5L22 4.5",
    { width: 1.75 }
  ),
  path("M12 8.25h0", { ink: "accent", width: 3.5 }),
];

/** A bell: one band raised about its centre, set. */
export const peak: Glyph = [
  path("M2 12H22", { ink: "soft", width: 1.25 }),
  path(
    "M2 11.99L2.31 11.99L2.63 11.99L2.94 11.99L3.25 11.98L3.56 11.98L3.88 11.98L4.19 11.97L4.5 11.96L4.81 11.95L5.13 11.94L5.44 11.93L5.75 11.91L6.06 11.89L6.38 11.87L6.69 11.83L7 11.79L7.31 11.74L7.63 11.67L7.94 11.59L8.25 11.49L8.56 11.36L8.88 11.19L9.19 10.97L9.5 10.7L9.81 10.34L10.13 9.87L10.44 9.26L10.75 8.47L11.06 7.46L11.38 6.25L11.69 5.05L12 4.5L12.31 5.07L12.63 6.26L12.94 7.47L13.25 8.48L13.56 9.27L13.88 9.88L14.19 10.34L14.5 10.7L14.81 10.98L15.13 11.19L15.44 11.36L15.75 11.49L16.06 11.59L16.38 11.67L16.69 11.74L17 11.79L17.31 11.83L17.63 11.87L17.94 11.89L18.25 11.91L18.56 11.93L18.88 11.94L19.19 11.95L19.5 11.96L19.81 11.97L20.13 11.98L20.44 11.98L20.75 11.98L21.06 11.99L21.38 11.99L21.69 11.99L22 11.99",
    { width: 1.75 }
  ),
  path("M12 4.5h0", { ink: "accent", width: 3.5 }),
];

/** A tuning fork: the reference every sound is set against. */
export const tuningfork: Glyph = [
  path("M8 3V10.5a4 4 0 0 0 8 0V3"),
  path("M12 14.5V21.5", { kind: "bar", width: 2.25 }),
  path("M4.5 4V8M19.5 4V8", { ink: "soft", width: 1.25 }),
];

/** Shapes: the pieces a part is built of. */
export const shapes: Glyph = [
  circle(7.5, 7.5, 4.75, { ink: "soft", kind: "fill" }),
  rect(11.75, 11.75, 9.5, 9.5, 1.5),
];

/** Code: its braces, and the lines between them. */
export const braces: Glyph = [
  path(
    "M8 3.5a2 2 0 0 0-2 2v4a2.5 2.5 0 0 1-2.25 2.5A2.5 2.5 0 0 1 6 14.5v4a2 2 0 0 0 2 2M16 3.5a2 2 0 0 1 2 2v4a2.5 2.5 0 0 0 2.25 2.5A2.5 2.5 0 0 0 18 14.5v4a2 2 0 0 1-2 2"
  ),
  path("M10.25 9.5H13.75M10.25 14.5H12.25", { ink: "soft", width: 1.5 }),
];

/** Four tiles: a catalog, one picked. */
export const grid: Glyph = [
  rect(2.75, 2.75, 8, 8, 1.5),
  rect(13.25, 2.75, 8, 8, 1.5),
  rect(2.75, 13.25, 8, 8, 1.5),
  rect(13.25, 13.25, 8, 8, 1.5, { ink: "accent", kind: "fill" }),
];

/** An eighth note. */
export const note: Glyph = [
  path("M14 17.5V3.5C14 6 18.5 7 18.5 11", { width: 1.5 }),
  path("M7 17.5a3.6 2.7 -20 1 0 7.2 -1a3.6 2.7 -20 1 0 -7.2 1z", {
    kind: "fill",
  }),
];

/** A unit slid into a rack: its rails, the unit under, and the one put in. */
export const insert: Glyph = [
  path("M3 2.75V21.25M21 2.75V21.25", { ink: "soft", width: 1.25 }),
  rect(5, 14, 14, 5.5, 1, { ink: "soft", kind: "fill" }),
  rect(5, 4.5, 14, 6, 1),
  path("M16 7.5h0", { ink: "accent", width: 1.75 }),
];

/** A crate of records, one pulled up. */
export const crate: Glyph = [
  path("M6.5 13V7M10 13V8.5M17.5 13V6", {
    ink: "soft",
    kind: "bar",
    width: 2.25,
  }),
  path("M13.75 13V3.5", { ink: "accent", kind: "bar", width: 2.25 }),
  path("M3 11.75H21V20.75H3Z", { cut: true }),
  path("M3 11.75H21V20.75H3Z"),
];

/** A dial: the part a knob is dressed on, its body and its pointer. */
export const dial: Glyph = [
  circle(12, 12, 8.5, { ink: "soft", kind: "fill" }),
  circle(12, 12, 8.5),
  path("M12 12L6.54 5.49", { width: 1.75 }),
];

/** Light and dark: a disc, half of it solid. */
export const contrast: Glyph = [
  circle(12, 12, 8.5),
  path("M12 3.5a8.5 8.5 0 0 1 0 17z", { kind: "fill" }),
];

/** An agent: a spark, and a small one it gave off. */
export const sparkle: Glyph = [
  path(
    "M10 3C10.75 7.25 12 8.5 16 9.25C12 10 10.75 11.25 10 15.5C9.25 11.25 8 10 4 9.25C8 8.5 9.25 7.25 10 3Z",
    { kind: "fill" }
  ),
  path(
    "M17.5 14C17.85 16 18.5 16.65 20.5 17C18.5 17.35 17.85 18 17.5 20C17.15 18 16.5 17.35 14.5 17C16.5 16.65 17.15 16 17.5 14Z",
    { ink: "accent", kind: "fill" }
  ),
];

/** A bot: its head, its eyes, its antenna lit. */
export const bot: Glyph = [
  rect(3.75, 7.75, 16.5, 12.5, 3),
  path("M9 14h0M15 14h0", { width: 2.75 }),
  path("M12 7.75V5.25"),
  path("M12 3.5h0", { ink: "accent", width: 2.5 }),
];

/** A film, and the sound taken out of it. */
export const extractaudio: Glyph = [
  rect(2.75, 4.75, 10.5, 14.5, 1.25, { ink: "soft" }),
  path("M5.5 4.75V19.25M10.5 4.75V19.25", { ink: "soft", width: 1.25 }),
  path("M16 10.38V13.62M18.5 8.4V15.6M21 10.11V13.89", {
    ink: "accent",
    width: 1.75,
  }),
];

/** A film whose sound is swapped for another. */
export const videoaudio: Glyph = [
  rect(2.75, 4.75, 10.5, 14.5, 1.25, { ink: "soft" }),
  path("M5.5 4.75V19.25M10.5 4.75V19.25", { ink: "soft", width: 1.25 }),
  path("M15.5 9H21.25L19.25 7M21.25 15H15.5L17.5 17"),
];

/** A sound turned from one format into another and back. */
export const convert: Glyph = [
  path("M5.07 8A8 8 0 0 1 17.14 5.87M19 3.5V7.75H14.75"),
  path("M18.93 16A8 8 0 0 1 6.86 18.13M5 20.5V16.25H9.25"),
  path("M9.5 11.32V12.68M12 9.55V14.45M14.5 11.4V12.6", {
    ink: "accent",
    width: 1.5,
  }),
];

/** A sound raised to the level it is to stand at: what it was, and what it is. */
export const normalize: Glyph = [
  path("M2.75 3.25H21.25M2.75 20.75H21.25", {
    ink: "soft",
    kind: "dash",
    width: 1.25,
  }),
  path(
    "M4 10.96V13.04M6.67 8.33V15.67M9.33 9.73V14.27M12 9.11V14.89M14.67 10.4V13.6M17.33 9.14V14.86M20 11.08V12.92",
    { ink: "soft", width: 1.5 }
  ),
  path(
    "M4 9.95V14.05M6.67 4.76V19.24M9.33 7.52V16.48M12 6.31V17.69M14.67 8.85V15.15M17.33 6.36V17.64M20 10.2V13.8",
    { width: 1.5 }
  ),
  path("M16 3.75V20.25", { ink: "accent", width: 1.5 }),
];

/** A sound clear of the specks round it. */
export const clean: Glyph = [
  path("M4 4.5h0M19.5 20h0M8 20.5h0M16.5 3.5h0", { ink: "soft", width: 1.75 }),
  path(
    "M2 12L2.42 11.64L2.83 11.22L3.25 10.76L3.67 10.27L4.08 9.77L4.5 9.3L4.92 8.88L5.33 8.54L5.75 8.32L6.17 8.23L6.58 8.31L7 8.55L7.42 8.98L7.83 9.58L8.25 10.33L8.67 11.22L9.08 12.2L9.5 13.24L9.92 14.27L10.33 15.27L10.75 16.16L11.17 16.92L11.58 17.49L12 17.85L12.42 17.98L12.83 17.88L13.25 17.56L13.67 17.02L14.08 16.31L14.5 15.46L14.92 14.52L15.33 13.54L15.75 12.56L16.17 11.64L16.58 10.8L17 10.09L17.42 9.52L17.83 9.11L18.25 8.86L18.67 8.77L19.08 8.83L19.5 9L19.92 9.28L20.33 9.63L20.75 10.03L21.17 10.44L21.58 10.85L22 11.24",
    { width: 1.75 }
  ),
];

/** A key: its sharp, and a note in it. */
export const musicalkey: Glyph = [
  path("M5 4.5V19M9.5 3.5V18M2.5 9.5L12 7.25M2.5 15.5L12 13.25", {
    width: 1.25,
  }),
  path("M19.5 17V4.5L21.5 6", { width: 1.5 }),
  path("M14.5 17a2.6 2.1 -20 1 0 5.2 -.8a2.6 2.1 -20 1 0 -5.2 .8z", {
    ink: "accent",
    kind: "fill",
  }),
];

/** A sound's hits, and its beats marked over them. */
export const bpm: Glyph = [
  path(
    "M3 13.77V16.23M6 10.24V19.76M9 13.08V16.92M12 11.44V18.56M15 12.73V17.27M18 12V18M21 13.62V16.38",
    { ink: "soft", width: 1.5 }
  ),
  path("M3 3.5V6.5M9 3.5V6.5M15 3.5V6.5M21 3.5V6.5", {
    ink: "accent",
    width: 1.75,
  }),
];

/** A song with its voice taken out: the sides kept, the middle gone. */
export const vocalremover: Glyph = [
  path(
    "M2.75 5.48V7.88M2.75 16.12V18.52M5.83 3V6.03M5.83 17.97V21M8.92 3.76V6.57M8.92 17.43V20.24M12 2.63V5.66M12 18.34V21.37M15.08 4.94V7.1M15.08 16.9V19.06M18.17 1.52V5.01M18.17 18.99V22.48M21.25 5.37V7.51M21.25 16.49V18.63",
    { kind: "bar", width: 1.5 }
  ),
  path(
    "M2.75 9.63V14.37M5.83 7.78V16.22M8.92 8.32V15.68M12 7.41V16.59M15.08 8.85V15.15M18.17 6.76V17.24M21.25 9.26V14.74",
    { ink: "soft", kind: "dash", width: 1.5 }
  ),
];

/** A sound higher and faster: its wave, and the ways it goes. */
export const pitchtempo: Glyph = [
  path(
    "M2 12L2.18 11.34L2.37 10.7L2.55 10.08L2.73 9.52L2.92 9.02L3.1 8.61L3.28 8.29L3.47 8.09L3.65 8L3.83 8.04L4.02 8.2L4.2 8.49L4.38 8.9L4.57 9.41L4.75 10.02L4.93 10.7L5.12 11.43L5.3 12.18L5.48 12.94L5.67 13.67L5.85 14.34L6.03 14.93L6.22 15.41L6.4 15.75L6.58 15.95L6.77 15.99L6.95 15.87L7.13 15.58L7.32 15.13L7.5 14.54L7.68 13.83L7.87 13.03L8.05 12.18L8.23 11.31L8.42 10.46L8.6 9.69L8.78 9.02L8.97 8.5L9.15 8.15L9.33 8L9.52 8.07L9.7 8.35L9.88 8.84L10.07 9.51L10.25 10.33L10.43 11.26L10.62 12.24L10.8 13.22L10.98 14.13L11.17 14.91L11.35 15.51L11.53 15.88L11.72 16L11.9 15.84L12.08 15.41L12.27 14.73L12.45 13.85L12.63 12.82L12.82 11.71L13 10.62",
    { width: 1.75 }
  ),
  path("M18 10V3.5M15.5 6L18 3.5L20.5 6M18 14V20.5M15.5 18L18 20.5L20.5 18", {
    ink: "accent",
  }),
];

/** A tuner: its scale, the middle where a note is in tune, and its needle near it. */
export const tuner: Glyph = [
  path("M3.07 14.75A9.5 9.5 0 0 1 20.93 14.75", { ink: "soft" }),
  path("M12 7V9.5", { width: 1.75 }),
  path("M4.5 12.5L6 13.5M19.5 12.5L18 13.5", { ink: "soft", width: 1.25 }),
  path("M12 18L13.87 9.2", { ink: "accent", width: 1.75 }),
  circle(12, 18, 1.75, { kind: "fill" }),
];

/** A spectrogram: time across, frequency up, a voice's harmonics in it. */
export const spectrogram: Glyph = [
  path(
    "M3 21.5V2.5M6 21.5V2.5M9 21.5V2.5M12 21.5V2.5M15 21.5V2.5M18 21.5V2.5M21 21.5V2.5",
    { ink: "soft", kind: "bar", width: 2 }
  ),
  path(
    "M3 18.75V16.25M3 12.75V10.25M3 7.25V4.75M6 18.24V15.74M6 11.73V9.23M6 5.72V3.22M9 18V15.5M9 11.25V8.75M9 5.01V2.51M12 18.17V15.67M12 11.58V9.08M12 5.5V3M15 18.64V16.14M15 12.54V10.04M15 6.93V4.43M18 19.18V16.68M18 13.61V11.11M18 8.54V6.04M21 19.48V16.98M21 14.22V11.72M21 9.45V6.95",
    { kind: "bar", width: 2 }
  ),
];

/** A room measured: a speaker sounding in it, and the microphone hearing it. */
export const roommeasure: Glyph = [
  rect(2.75, 2.75, 18.5, 18.5, 1.5, { ink: "soft", width: 1.25 }),
  path("M5.5 10H7.5L10 7.75V16.25L7.5 14H5.5Z", { kind: "fill" }),
  path(
    "M12.49 9.91A3.25 3.25 0 0 1 12.49 14.09M14.6 8.14A6 6 0 0 1 14.6 15.86",
    { width: 1.25 }
  ),
  path("M18.5 12h0", { ink: "accent", width: 2.75 }),
];

/** A sound turned into notes. */
export const audiotomidi: Glyph = [
  path("M2.75 10.39V13.61M4.83 9.37V14.63M6.92 9.78V14.22M9 10.84V13.16", {
    ink: "soft",
    width: 1.5,
  }),
  path("M10.5 12H13M11.75 10.25L13.5 12L11.75 13.75", { width: 1.25 }),
  path("M16.25 16.5H20.75M16.25 7.5H17.75", { width: 2.5 }),
  path("M18.25 12H20.75", { ink: "accent", width: 2.5 }),
];

/** A sound with its silence taken out: the two parts drawn together. */
export const desilence: Glyph = [
  path(
    "M2.75 10.39V13.61M5.5 7.99V16.01M8.25 10.6V13.4M15.75 10.5V13.5M18.5 7.8V16.2M21.25 10.47V13.53",
    { width: 1.5 }
  ),
  path("M10 9L12 12L10 15M14 9L12 12L14 15", { ink: "accent", width: 1.25 }),
];

/** A sound's slow drift taken out: what it wandered on, and the sound on its line. */
export const dewow: Glyph = [
  path(
    "M2 12L2.42 12.52L2.83 13.03L3.25 13.52L3.67 13.99L4.08 14.42L4.5 14.82L4.92 15.16L5.33 15.45L5.75 15.69L6.17 15.86L6.58 15.96L7 16L7.42 15.97L7.83 15.87L8.25 15.71L8.67 15.49L9.08 15.2L9.5 14.86L9.92 14.48L10.33 14.05L10.75 13.58L11.17 13.09L11.58 12.59L12 12.07L12.42 11.55L12.83 11.03L13.25 10.54L13.67 10.07L14.08 9.63L14.5 9.23L14.92 8.88L15.33 8.58L15.75 8.34L16.17 8.16L16.58 8.05L17 8L17.42 8.02L17.83 8.11L18.25 8.26L18.67 8.48L19.08 8.76L19.5 9.09L19.92 9.47L20.33 9.9L20.75 10.36L21.17 10.84L21.58 11.35L22 11.87",
    { ink: "soft", width: 1.25 }
  ),
  path(
    "M3 10.92V13.08M5.57 9.51V14.49M8.14 9.41V14.59M10.71 10.02V13.98M13.29 9.52V14.48M15.86 10.24V13.76M18.43 8.41V15.59M21 10.8V13.2",
    { width: 1.5 }
  ),
];

/** Latency: a click sent, the same heard later, and the time between. */
export const latency: Glyph = [
  path("M5 21V9", { ink: "soft", kind: "bar", width: 2 }),
  path("M17 21V9", { kind: "bar", width: 2 }),
  path("M5 4V7M5 5.5H17M17 4V7", { ink: "accent", width: 1.5 }),
  path("M2.75 21.25H21.25", { ink: "soft", width: 1.25 }),
];

/** A sound checked for what was lost: the same wave over the first, and nothing missing. */
export const losslesscheck: Glyph = [
  path(
    "M2 13L2.28 12.22L2.56 11.46L2.84 10.75L3.13 10.11L3.41 9.56L3.69 9.11L3.97 8.77L4.25 8.57L4.53 8.5L4.81 8.57L5.09 8.77L5.38 9.1L5.66 9.55L5.94 10.1L6.22 10.74L6.5 11.45L6.78 12.21L7.06 12.99L7.34 13.77L7.63 14.53L7.91 15.24L8.19 15.88L8.47 16.44L8.75 16.89L9.03 17.22L9.31 17.43L9.59 17.5L9.88 17.44L10.16 17.24L10.44 16.91L10.72 16.46L11 15.91L11.28 15.27L11.56 14.56L11.84 13.81L12.13 13.03L12.41 12.24L12.69 11.49L12.97 10.77L13.25 10.13L13.53 9.57L13.81 9.12L14.09 8.78L14.38 8.57L14.66 8.5L14.94 8.56L15.22 8.76L15.5 9.09",
    { ink: "soft", width: 3.25 }
  ),
  path(
    "M2 13L2.28 12.22L2.56 11.46L2.84 10.75L3.13 10.11L3.41 9.56L3.69 9.11L3.97 8.77L4.25 8.57L4.53 8.5L4.81 8.57L5.09 8.77L5.38 9.1L5.66 9.55L5.94 10.1L6.22 10.74L6.5 11.45L6.78 12.21L7.06 12.99L7.34 13.77L7.63 14.53L7.91 15.24L8.19 15.88L8.47 16.44L8.75 16.89L9.03 17.22L9.31 17.43L9.59 17.5L9.88 17.44L10.16 17.24L10.44 16.91L10.72 16.46L11 15.91L11.28 15.27L11.56 14.56L11.84 13.81L12.13 13.03L12.41 12.24L12.69 11.49L12.97 10.77L13.25 10.13L13.53 9.57L13.81 9.12L14.09 8.78L14.38 8.57L14.66 8.5L14.94 8.56L15.22 8.76L15.5 9.09",
    { width: 1.25 }
  ),
  path("M16.5 12.5L18.5 14.5L22 10.5", { ink: "accent", width: 1.75 }),
];

/** A voice's tune as it speaks: what it says, and the line its pitch draws. */
export const prosody: Glyph = [
  path(
    "M4.75 3.75H19.25a2 2 0 0 1 2 2V15.25a2 2 0 0 1-2 2H11L6.5 20.75V17.25H4.75a2 2 0 0 1-2-2V5.75a2 2 0 0 1 2-2Z"
  ),
  path("M6 10.4V12.1M9 9.56V12.94M12 9.25V13.25M15 9.28V13.22M18 10.75V11.75", {
    ink: "soft",
    width: 1.5,
  }),
  path(
    "M6 8L6.4 7.68L6.8 7.38L7.2 7.09L7.6 6.84L8 6.62L8.4 6.45L8.8 6.33L9.2 6.26L9.6 6.25L10 6.3L10.4 6.41L10.8 6.57L11.2 6.77L11.6 7.02L12 7.3L12.4 7.6L12.8 7.91L13.2 8.23L13.6 8.54L14 8.83L14.4 9.1L14.8 9.32L15.2 9.51L15.6 9.64L16 9.73L16.4 9.75L16.8 9.72L17.2 9.63L17.6 9.48L18 9.29",
    { ink: "accent", width: 1.5 }
  ),
];

/** A song split into its parts: its drums, its bass, its voice. */
export const stems: Glyph = [
  path(
    "M3 7.5L3 3L3.42 4.16L3.83 5.02L4.25 5.66L4.67 6.13L5.08 6.48L5.5 6.75L5.92 6.94L6.33 7.08L6.75 7.19L7.17 7.27L7.58 7.33L8 7.37V7.5ZM9 7.5L9 3L9.42 4.16L9.83 5.02L10.25 5.66L10.67 6.13L11.08 6.48L11.5 6.75L11.92 6.94L12.33 7.08L12.75 7.19L13.17 7.27L13.58 7.33L14 7.37V7.5ZM15 7.5L15 3L15.42 4.16L15.83 5.02L16.25 5.66L16.67 6.13L17.08 6.48L17.5 6.75L17.92 6.94L18.33 7.08L18.75 7.19L19.17 7.27L19.58 7.33L20 7.37V7.5Z",
    { kind: "fill" }
  ),
  path(
    "M2.75 12.5L3.06 12.12L3.37 11.87L3.67 11.75L3.98 11.8L4.29 11.99L4.6 12.31L4.91 12.75L5.22 13.26L5.53 13.81L5.83 14.36L6.14 14.86L6.45 15.27L6.76 15.57L7.07 15.73L7.38 15.73L7.68 15.59L7.99 15.31L8.3 14.9L8.61 14.41L8.92 13.87L9.22 13.31L9.53 12.8L9.84 12.35L10.15 12.01L10.46 11.81L10.77 11.75L11.07 11.85L11.38 12.09L11.69 12.46L12 12.93L12.31 13.46L12.62 14.01L12.93 14.54L13.23 15.02L13.54 15.39L13.85 15.64L14.16 15.75L14.47 15.7L14.78 15.5L15.08 15.17L15.39 14.73L15.7 14.22L16.01 13.67L16.32 13.12L16.63 12.63L16.93 12.22L17.24 11.92L17.55 11.77L17.86 11.77L18.17 11.92L18.48 12.21L18.78 12.62L19.09 13.11L19.4 13.65L19.71 14.21L20.02 14.72L20.32 15.16L20.63 15.5L20.94 15.7L21.25 15.75",
    { width: 1.5 }
  ),
  path(
    "M3 18.73V20.27M6 16.53V22.47M9 18.3V20.7M12 17.28V21.72M15 18.08V20.92M18 17.63V21.37M21 18.64V20.36",
    { ink: "accent", width: 1.5 }
  ),
];

/** A tone made: a pure wave, and the pitch it is set to. */
export const tone: Glyph = [
  path("M2 12H22", { ink: "soft", width: 1.25 }),
  path(
    "M2 12L2.17 11.27L2.33 10.54L2.5 9.84L2.67 9.15L2.83 8.5L3 7.89L3.17 7.32L3.33 6.8L3.5 6.34L3.67 5.94L3.83 5.61L4 5.34L4.17 5.15L4.33 5.04L4.5 5L4.67 5.04L4.83 5.15L5 5.34L5.17 5.61L5.33 5.94L5.5 6.34L5.67 6.8L5.83 7.32L6 7.89L6.17 8.5L6.33 9.15L6.5 9.84L6.67 10.54L6.83 11.27L7 12L7.17 12.73L7.33 13.46L7.5 14.16L7.67 14.85L7.83 15.5L8 16.11L8.17 16.68L8.33 17.2L8.5 17.66L8.67 18.06L8.83 18.39L9 18.66L9.17 18.85L9.33 18.96L9.5 19L9.67 18.96L9.83 18.85L10 18.66L10.17 18.39L10.33 18.06L10.5 17.66L10.67 17.2L10.83 16.68L11 16.11L11.17 15.5L11.33 14.85L11.5 14.16L11.67 13.46L11.83 12.73L12 12L12.17 11.27L12.33 10.54L12.5 9.84L12.67 9.15L12.83 8.5L13 7.89L13.17 7.32L13.33 6.8L13.5 6.34L13.67 5.94L13.83 5.61L14 5.34L14.17 5.15L14.33 5.04L14.5 5L14.67 5.04L14.83 5.15L15 5.34L15.17 5.61L15.33 5.94L15.5 6.34L15.67 6.8L15.83 7.32L16 7.89L16.17 8.5L16.33 9.15L16.5 9.84L16.67 10.54L16.83 11.27L17 12L17.17 12.73L17.33 13.46L17.5 14.16L17.67 14.85L17.83 15.5L18 16.11L18.17 16.68L18.33 17.2L18.5 17.66L18.67 18.06L18.83 18.39L19 18.66L19.17 18.85L19.33 18.96L19.5 19L19.67 18.96L19.83 18.85L20 18.66L20.17 18.39L20.33 18.06L20.5 17.66L20.67 17.2L20.83 16.68L21 16.11L21.17 15.5L21.33 14.85L21.5 14.16L21.67 13.46L21.83 12.73L22 12",
    { width: 1.75 }
  ),
  path("M4.5 5h0", { ink: "accent", width: 3.25 }),
];

/** A voice written down: what it said, and the lines it becomes. */
export const transcribe: Glyph = [
  path("M2.75 10.39V13.61M5.5 7.99V16.01M8.25 10.6V13.4", {
    ink: "soft",
    width: 1.5,
  }),
  path("M10 12H12.5M11.25 10.25L13 12L11.25 13.75", { width: 1.25 }),
  path("M15.75 7H21.25M15.75 12H21.25", { width: 1.5 }),
  path("M15.75 17H18.75", { ink: "accent", width: 1.5 }),
];

export * from "./audiojs.ts";
