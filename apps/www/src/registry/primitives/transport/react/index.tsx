import { createParts } from "@ui-sdk/react/primitive";
import { transport } from "@/primitives/transport";

/** Which element each part is. */
const parts = createParts(transport, {
  "automation-arm": "button",
  "count-in": "button",
  loop: "button",
  metronome: "button",
  play: "button",
  position: "output",
  "punch-in": "button",
  "punch-out": "button",
  record: "button",
  rewind: "button",
  root: "div",
  seek: "input",
  time: "output",
});

/**
 * The parts are written by the app, in its own order, each with what it
 * draws: the Root's children can be a function of its state, `{ playing,
 * loop, metronome… }`, for a Play that shows Pause while it plays.
 */
export const Transport = {
  AutomationArm: parts.AutomationArm,
  CountIn: parts.CountIn,
  Loop: parts.Loop,
  Metronome: parts.Metronome,
  Play: parts.Play,
  Position: parts.Position,
  PunchIn: parts.PunchIn,
  PunchOut: parts.PunchOut,
  Record: parts.Record,
  Rewind: parts.Rewind,
  Root: parts.Root,
  Seek: parts.Seek,
  Time: parts.Time,
};
