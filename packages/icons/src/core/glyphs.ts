import { circle, curve, type Glyph, path, rect } from "./glyph.ts";

const METRONOME_CASE = "M9.4 3.5h5.2l4 17H5.4z";
/** A metronome: its case, and its needle leaning (`data-part="needle"`), which swings about 12.1, 15.1. */
export const metronome: Glyph = [
  path(METRONOME_CASE, { tint: true, weights: ["duotone"] }),
  path(METRONOME_CASE, { weights: ["regular", "bold", "fill"] }),
  path("M6.6 17h10.8"),
  path("M12.1 15.1 18.1 7.1", { attrs: { "data-part": "needle" } }),
];

/** A knob with its mark. */
export const knob: Glyph = [
  circle(12, 12, 8, { tint: true }),
  path("M12 8h.01", { knock: true }),
];

/** Tracks: three lanes, each cut where a clip begins. */
export const tracks: Glyph = [
  path("M3 6h7M13 6h8M3 12h12M18 12h3M3 18h4M10 18h11"),
];

/** A unit of a rack, with its indicator. */
export const rack: Glyph = [
  rect(3, 7, 18, 10, 2, { tint: true }),
  path("M7.5 12h.01", { knock: true }),
];

/** A sound that dies away. */
export const waveform: Glyph = [
  path("M2 12C4 12 4 5 6 5S8 19 10 19 12 7 14 7 16 17 18 17 20 12 22 12"),
];

/** A tuning fork: the reference every sound is set against. */
export const tuningfork: Glyph = [
  path("M8.5 3v6.5a3.5 3.5 0 0 0 7 0V3M12 13v8"),
];

/** A jack plug: its cable, its body and its tip. */
export const jack: Glyph = [
  path("M2 12h5M15 12h7"),
  rect(7, 8.5, 8, 7, 1.5, { tint: true }),
];

/** A patchbay: a panel with its sockets. */
export const patchbay: Glyph = [
  rect(3, 7, 18, 10, 2, { tint: true }),
  path("M8 12h.01M12 12h.01M16 12h.01", { knock: true }),
];

export const shapes: Glyph = [
  circle(8, 8, 4, { tint: true }),
  rect(12, 12, 8, 8, 1, { tint: true }),
];

export const braces: Glyph = [
  path(
    "M9 5H8a2 2 0 0 0-2 2v2a2 2 0 0 1-2 2 2 2 0 0 1 2 2v2a2 2 0 0 0 2 2h1M15 5h1a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2 2 2 0 0 0-2 2v2a2 2 0 0 1-2 2h-1"
  ),
];

/** A fader: its slot and its cap. */
export const fader: Glyph = [
  path("M12 3v7M12 15v6"),
  rect(7, 10, 10, 5, 1.5, { tint: true }),
];

/** A playhead: its handle and its line. */
export const playhead: Glyph = [
  path("M7 3h10v7l-5 4-5-4z", { tint: true }),
  path("M12 14v7"),
];

/** An agent: a spark and its small one. */
export const sparkle: Glyph = [
  path(
    "M10 4c.6 4.4 2.6 6.4 7 7-4.4.6-6.4 2.6-7 7-.6-4.4-2.6-6.4-7-7 4.4-.6 6.4-2.6 7-7Z",
    {
      tint: true,
    }
  ),
  path("M19 3v4M17 5h4"),
];

/** A bot: a head with an antenna. */
export const bot: Glyph = [
  rect(4, 8, 16, 11, 3, { tint: true }),
  path("M12 8V5"),
  circle(12, 4, 1, { tint: true }),
  path("M9 13.5h.01M15 13.5h.01", { knock: true }),
];

/** The four shapes of an oscillator. */
export const sine: Glyph = [...curve("M2 12C4.5 5 7.5 5 12 12S19.5 19 22 12")];
export const square: Glyph = [...curve("M2 18h4V6h6v12h4V6h6")];
export const sawtooth: Glyph = [...curve("M3 18l9-12v12l9-12")];
export const triangle: Glyph = [...curve("M2 12l5-6 5 12 5-12 5 6")];

/** The response of a filter, gain up the page and frequency across. */
export const lowpass: Glyph = [...curve("M2 7h9c6 0 8 3 11 12")];
export const highpass: Glyph = [...curve("M2 19c3-9 5-12 11-12h9")];
export const bandpass: Glyph = [...curve("M2 19c5 0 5-13 10-13s5 13 10 13")];
export const notch: Glyph = [...curve("M2 7c5 0 5 12 10 12s5-12 10-12")];
export const lowshelf: Glyph = [...curve("M2 8h7c3 0 4 9 7 9h6")];
export const highshelf: Glyph = [...curve("M2 17h8c3 0 4-9 7-9h5")];
export const peak: Glyph = [...curve("M2 17h6c3 0 3-10 4-10s1 10 4 10h6")];

/** An envelope: attack, decay, sustain and release as one smooth line. */
export const envelope: Glyph = [
  ...curve("M2 19C4 19 5 5 8 5c2 0 2 6 4 6h5c2 0 3 8 5 8"),
];

/** Four tiles: a catalog. */
export const grid: Glyph = [
  rect(3, 3, 7, 7, 1.5, { tint: true }),
  rect(14, 3, 7, 7, 1.5, { tint: true }),
  rect(3, 14, 7, 7, 1.5, { tint: true }),
  rect(14, 14, 7, 7, 1.5, { tint: true }),
];

/** Three faders, each at its own level. */
export const faders: Glyph = [
  path("M5.5 3v10M5.5 16.5V21M12 3v3.5M12 10v11M18.5 3v7M18.5 13.5V21"),
  rect(3, 13, 5, 3.5, 1, { tint: true }),
  rect(9.5, 6.5, 5, 3.5, 1, { tint: true }),
  rect(16, 10, 5, 3.5, 1, { tint: true }),
];

/** Controls: a pad that holds two values, a drum pad, a keyboard. */
export const xypad: Glyph = [
  rect(3, 3, 18, 18, 2, { tint: true }),
  path("M15.5 8.5h.01", { knock: true }),
];
/** A drum pad: a rubber surface, and the gloss on it. */
export const pad: Glyph = [
  rect(3, 3, 18, 18, 5, { tint: true }),
  path("M7.5 12A4.5 4.5 0 0 1 12 7.5", { knock: true }),
];
/** A keyboard: three white keys, the two black keys between them. */
export const piano: Glyph = [
  rect(3, 3, 18, 18, 3, { tint: true }),
  rect(7.5, 3, 3, 9, 1, { knock: true }),
  rect(13.5, 3, 3, 9, 1, { knock: true }),
  path("M9 12v9M15 12v9", { knock: true }),
];

/** Displays: a level, a needle, a spectrum, a scope, a plot. */
export const meter: Glyph = [
  rect(8, 3, 8, 18, 2, { tint: true }),
  path("M12 17v-5", { knock: true }),
];
/** A dial gauge: its sweep, its needle and the pivot. */
export const gauge: Glyph = [
  path("M5.5 19a9 9 0 1 1 13 0"),
  circle(12, 14, 2, { tint: true }),
  path("M13.2 12.4 16.5 8"),
];
/** A spectrum: the level at each frequency, as one line. */
export const spectrum: Glyph = [
  ...curve(
    "M2 18c1.5 0 2-5 3.5-5s1.5 3 3 3S10 4 12 4s1.5 10 3 10 1.5-4 3-4 1.5 8 4 8"
  ),
];
/** An oscilloscope's trace, and the trigger marker at its edge. */
export const scope: Glyph = [
  path("M7 12c1.2-5 2.4-5 3.6 0s2.4 5 3.6 0 2.4-5 3.6 0 2.4 5 3.6 0"),
  path("M2 9.5 5 12l-3 2.5z", { tint: true }),
];
/** A curve with the point you drag on it. */
export const plot: Glyph = [
  path("M2 17c4 0 5-11 9-11s5 11 11 11"),
  circle(11, 6, 2, { over: true }),
];

/** Transport. */
export const play: Glyph = [path("M8 5.5v13l10.5-6.5z", { tint: true })];
export const pause: Glyph = [
  rect(6.5, 5, 3.5, 14, 1, { tint: true }),
  rect(14, 5, 3.5, 14, 1, { tint: true }),
];
export const stop: Glyph = [rect(6, 6, 12, 12, 2, { tint: true })];
export const record: Glyph = [circle(12, 12, 6, { tint: true })];
/** A loop: two arrows going round. */
export const loop: Glyph = [
  path(
    "M4 11.5v-2A2.5 2.5 0 0 1 6.5 7h13M16.5 4l3 3-3 3M20 12.5v2a2.5 2.5 0 0 1-2.5 2.5h-13M7.5 20l-3-3 3-3"
  ),
];

/** Signal in and out. */
export const mic: Glyph = [
  rect(9, 3, 6, 11, 3, { tint: true }),
  path("M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"),
];
/** A monitor: its cabinet and its woofer. */
export const speaker: Glyph = [
  rect(5, 3, 14, 18, 2.5, { tint: true }),
  circle(12, 14, 4, { knock: true }),
];
export const headphones: Glyph = [
  path("M4 14v-2a8 8 0 0 1 16 0v2"),
  rect(3, 14, 4, 6, 1.5, { tint: true }),
  rect(17, 14, 4, 6, 1.5, { tint: true }),
];
export const midi: Glyph = [
  circle(12, 12, 9, { tint: true }),
  path("M7 12h.01M8.5 8h.01M12 6.5h.01M15.5 8h.01M17 12h.01", { knock: true }),
];

/** A row of steps, two of them lit. */
export const sequencer: Glyph = [
  rect(3, 8, 4, 8, 1, { tint: true }),
  rect(10.5, 8, 4, 8, 1),
  rect(18, 8, 4, 8, 1, { tint: true }),
];
/** A piano roll: notes climbing. */
export const pianoroll: Glyph = [
  rect(3, 16, 5, 3.5, 1.5, { tint: true }),
  rect(9.5, 10, 5, 3.5, 1.5, { tint: true }),
  rect(16, 4, 5, 3.5, 1.5, { tint: true }),
];

/** The curve of a compressor: the level it lets through. */
export const compressor: Glyph = [...curve("M3 20C9 14 11 11 14 10s5-1 7-1")];
/** An echo: the same hit, softer each time. */
export const delay: Glyph = [
  path("M2 20h3l1.5-15 1.5 15h3l1.2-10 1.2 10h3l.9-5 .9 5H22"),
];
/** A hit and the tail it leaves in the room. */
export const reverb: Glyph = [
  ...curve("M2 20h3.5L7 4c.5 8 3 13 7 14.5 2.5.9 5 1.5 8 1.5"),
];
/** A wave pushed until it clips. */
export const distortion: Glyph = [
  ...curve(
    "M2 12c.8-4 1.5-6 3-6h4c1.5 0 2.2 2 3 6s1.5 6 3 6h4c1.5 0 2.2-2 3-6"
  ),
];

/** Two speakers, left and right. */
export const stereo: Glyph = [
  rect(2.5, 5, 8, 14, 2, { tint: true }),
  circle(6.5, 14, 2, { knock: true }),
  rect(13.5, 5, 8, 14, 2, { tint: true }),
  circle(17.5, 14, 2, { knock: true }),
];

/** A cassette: two reels in a case. */
export const tape: Glyph = [
  rect(3, 6, 18, 12, 2, { tint: true }),
  circle(8.5, 12, 2, { knock: true }),
  circle(15.5, 12, 2, { knock: true }),
];

/** A record: its label and a groove. */
export const vinyl: Glyph = [
  circle(12, 12, 9, { tint: true }),
  circle(12, 12, 2.5, { knock: true }),
  path("M12 6a6 6 0 0 1 6 6", { knock: true }),
];

/** A clip: a block with its waveform. */
export const clip: Glyph = [
  rect(3, 6, 18, 12, 3, { tint: true }),
  path("M6.5 12c1-4 2-4 3 0s2 4 3 0 2-4 3 0 2 4 3 0", { knock: true }),
];

/** A value that moves: its first point, the curve, and its last point. */
export const automation: Glyph = [
  circle(5, 17, 2.2, { tint: true }),
  path("M7.2 17c5 0 4-10 9.6-10"),
  circle(19, 7, 2.2, { tint: true }),
];

/** A magnet: snap to the grid. */
export const magnet: Glyph = [
  path("M5 4v8a7 7 0 0 0 14 0V4h-4v8a3 3 0 0 1-6 0V4z", { tint: true }),
  path("M5 8h4M15 8h4", { knock: true }),
];

/** One speaker, in the middle: the mono of the stereo pair. */
export const mono: Glyph = [
  rect(7, 5, 10, 14, 2, { tint: true }),
  circle(12, 14, 2.5, { knock: true }),
];

/** An eighth note. */
export const note: Glyph = [
  circle(10.5, 17, 3, { tint: true }),
  path("M13.5 17V4c2 .5 4 2 4 5"),
];

/** A unit slid into a rack. */
export const insert: Glyph = [
  rect(3, 13, 18, 8, 2, { tint: true }),
  path("M7.5 17h.01", { knock: true }),
  path("M12 3v7.5M8.5 7l3.5 3.5L15.5 7"),
];

/** A crate of records. */
export const crate: Glyph = [
  rect(3, 11, 18, 9, 2, { tint: true }),
  path("M7 4v7M12 3v8M17 4v7"),
];

/** A dial with its pointer: the part, to be dressed. */
export const dial: Glyph = [
  circle(12, 12, 8, { tint: true }),
  path("M12 12 15.5 8", { knock: true }),
];

/** Light and dark: a disc, half of it solid. */
export const contrast: Glyph = [
  circle(12, 12, 8),
  path("M12 4a8 8 0 0 1 0 16z", { tint: true }),
];

/** Back to the start: a bar, and the way back to it. */
export const rewind: Glyph = [
  path("M6 5v14"),
  path("M18.5 5.5v13L9 12z", { tint: true }),
];
/** Recording from a place: the way into its bar. */
export const punchin: Glyph = [path("M19.5 5v14M3.5 12h11M11 8l4 4-4 4")];
/** Recording until a place: the way out of its bar. */
export const punchout: Glyph = [path("M4.5 5v14M8.5 12h11M16 8l4 4-4 4")];
/** The beats counted before the bar, the first accented. */
export const countin: Glyph = [
  circle(4.5, 12, 2, { tint: true }),
  circle(10, 12, 1.5, { tint: true }),
  circle(15, 12, 1.5, { tint: true }),
  path("M20 5v14"),
];
/** A line of automation, and the dot that writes it. */
export const automationarm: Glyph = [
  path("M3 17l5-6 4 3 5-6.5"),
  circle(18.5, 16.5, 2.5, { tint: true }),
];

/** A track's mute: its speaker, struck out. */
export const mute: Glyph = [
  path("M4 9v6h3.5l5.5 4.5v-15L7.5 9z", { tint: true }),
  path("M16.5 9.5l5 5M21.5 9.5l-5 5"),
];

/** A clip cut in two: the cut, and the halves going apart. */
export const split: Glyph = [path("M12 3v18M8 8l-4 4 4 4M16 8l4 4-4 4")];
/** Clips joined: two halves coming together. */
export const join: Glyph = [
  path(
    "M3.5 6v12M20.5 6v12M6.5 12H11M9 9.5l2.5 2.5L9 14.5M17.5 12H13M15 9.5 12.5 12l2.5 2.5"
  ),
];
/** A clip that fades in and out. */
export const fade: Glyph = [path("M3 18 9 7h6l6 11z", { tint: true })];
/** A clip with no fades. */
export const nofades: Glyph = [path("M4 18V7h16v11z", { tint: true })];
/** Time opened: a place, and what follows going on from it. */
export const inserttime: Glyph = [
  path("M12 4v16M9.5 12H3M6 9l-3 3 3 3M14.5 12H21M18 9l3 3-3 3"),
];
/** A track's take lanes: the one it plays, and the takes under it. */
export const takes: Glyph = [
  rect(4, 4.5, 16, 5.5, 1.5, { tint: true }),
  path("M4 14.5h16M4 19.5h16"),
];
/** A lane added under the others. */
export const addlane: Glyph = [
  path("M4 6h16M4 12h9M4 18h9M17.5 13v6M14.5 16h6"),
];
/** An automation lane added. */
export const addautomation: Glyph = [
  path("M3 10h4l3-5.5 3 5.5M14.5 16h6M17.5 13v6"),
];
/** An audio track added. */
export const addaudiotrack: Glyph = [
  path("M3 12h2l2-5 3 10 2-5M14.5 16h6M17.5 13v6"),
];
/** A MIDI track added. */
export const addmiditrack: Glyph = [
  path("M3 7h5M6 12h5M3 17h4M14.5 16h6M17.5 13v6"),
];
/** A take copied down onto its track. */
export const copytotrack: Glyph = [path("M12 4v11.5M7 10.5l5 5 5-5M5 20h14")];
/** Triplets: three notes beamed, a bracket under them. */
export const triplets: Glyph = [path("M4 16V8M12 16V8M20 16V8M4 8h16M7 20h10")];
/** A finer grid: its lines closer. */
export const finergrid: Glyph = [
  path("M4 4v16M8 4v16M12 4v16M16 4v16M20 4v16"),
];
/** A wider grid: its lines further apart. */
export const widergrid: Glyph = [path("M4 4v16M12 4v16M20 4v16")];
/** Every track fitted into the height. */
export const fit: Glyph = [
  path("M4 3.5h16M4 20.5h16M12 7.5v9M9 10.5l3-3 3 3M9 13.5l3 3 3-3"),
];

/** Editing: what a menu does to what is selected. */
export const check: Glyph = [path("M5 12.5l4.5 4.5L19 7.5")];
export const cut: Glyph = [
  circle(6.5, 6.5, 2.5, { tint: true }),
  circle(6.5, 17.5, 2.5, { tint: true }),
  path("M8.4 8.1 20 18M8.4 15.9 20 6"),
];
export const copy: Glyph = [
  rect(8, 4, 12, 12, 1.5, { tint: true }),
  path("M4 8v10.5A1.5 1.5 0 0 0 5.5 20H16"),
];
export const paste: Glyph = [
  rect(5, 4.5, 14, 16, 1.5, { tint: true }),
  rect(9, 3, 6, 3, 1, { over: true }),
];
export const duplicate: Glyph = [
  rect(9, 9, 11, 11, 1.5, { tint: true }),
  path(
    "M15 9V5.5A1.5 1.5 0 0 0 13.5 4h-8A1.5 1.5 0 0 0 4 5.5v8A1.5 1.5 0 0 0 5.5 15H9"
  ),
];
export const trash: Glyph = [
  path("M4.5 7h15M9.5 7V4.5h5V7"),
  path("M6.5 7l1 13h9l1-13z", { tint: true }),
  path("M10 11v5M14 11v5", { knock: true }),
];
/** A drop: a colour. */
export const drop: Glyph = [
  path("M12 3.5c3.6 4.1 6 7 6 10a6 6 0 0 1-12 0c0-3 2.4-5.9 6-10z", {
    tint: true,
  }),
];
export const pencil: Glyph = [
  path("M4 20h4L18.5 9.5l-4-4L4 16z", { tint: true }),
  path("M13.5 6.5l4 4", { knock: true }),
];
export const lock: Glyph = [
  rect(5.5, 10.5, 13, 10, 2, { tint: true }),
  path("M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"),
  path("M12 14.5v2", { knock: true }),
];
export const unlock: Glyph = [
  rect(5.5, 10.5, 13, 10, 2, { tint: true }),
  path("M8.5 10.5V8a3.5 3.5 0 0 1 6.8-1.2"),
  path("M12 14.5v2", { knock: true }),
];
/** On and off. */
export const power: Glyph = [path("M12 3.5v8M7.5 6.6a7.5 7.5 0 1 0 9 0")];
export const clock: Glyph = [
  circle(12, 12, 9, { tint: true }),
  path("M12 7v5l3.5 2", { knock: true }),
];
export const plus: Glyph = [path("M12 5v14M5 12h14")];
export const minus: Glyph = [path("M5 12h14")];
export const more: Glyph = [
  circle(5.5, 12, 1.5, { tint: true }),
  circle(12, 12, 1.5, { tint: true }),
  circle(18.5, 12, 1.5, { tint: true }),
];
export const arrowup: Glyph = [path("M12 19V5M6 11l6-6 6 6")];
export const arrowdown: Glyph = [path("M12 5v14M6 13l6 6 6-6")];
/** Played backwards: the way back. */
export const reverse: Glyph = [path("M20 12H4.5M10 6.5 4.5 12l5.5 5.5")];
/** A row folded or unfolded. */
export const chevron: Glyph = [path("M9 6l6 6-6 6")];
/** Given back to what it was: the way round, backwards. */
export const restore: Glyph = [
  path("M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4v3.5H8"),
];

export * from "./audiojs.ts";
