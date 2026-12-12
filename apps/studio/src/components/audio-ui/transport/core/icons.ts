import { glyphs } from "@audio-ui/icons";

/** The glyphs of the transport's buttons, the package's, by the name of the slot they draw. */
export const transportIcons = Object.freeze({
  "automation-arm": glyphs.automationArm,
  check: glyphs.check,
  controls: glyphs.faders,
  "count-in": glyphs.countIn,
  loop: glyphs.loop,
  metronome: glyphs.metronome,
  more: glyphs.ellipsis,
  pause: glyphs.pause,
  play: glyphs.play,
  "punch-in": glyphs.punchIn,
  "punch-out": glyphs.punchOut,
  record: glyphs.record,
  rewind: glyphs.skipBack,
});

/** How far the metronome's needle leans from upright as it is drawn, in degrees: it swings as far the other way. */
export const NEEDLE_LEAN = 37;
