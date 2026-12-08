import { parts } from "./parts";

/**
 * The parts are written by the app, in its own order, each with what it
 * draws: the Root's children snippet gets its state, `{ playing, loop,
 * metronome… }`, for a Play that shows Pause while it plays.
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
