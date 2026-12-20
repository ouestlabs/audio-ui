import {
  automationArm,
  check,
  countIn,
  ellipsis,
  faders,
  loop,
  metronome,
  pause,
  play,
  punchIn,
  punchOut,
  record,
  skipBack,
} from "@audio-ui/icons/glyphs";

/** The glyphs of the transport's buttons, by the name of the slot they draw. */
export const transportIcons = Object.freeze({
  "automation-arm": automationArm,
  check,
  controls: faders,
  "count-in": countIn,
  loop,
  metronome,
  more: ellipsis,
  pause,
  play,
  "punch-in": punchIn,
  "punch-out": punchOut,
  record,
  rewind: skipBack,
});
