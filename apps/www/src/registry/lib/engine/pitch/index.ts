/** The note nearest a frequency and how far off it is: `{ midi, name, hz, cents }`, `cents` positive when sharp. */
/** A pitch's frequency, A4 at 440 Hz unless told. */
export {
  cents,
  midiToHz,
  name as noteName,
  parse as parseNote,
} from "@audio/note";
export { detectKeys, type KeyNote } from "./key";
export {
  inScale,
  nearestInScale,
  rollScale,
  SCALES,
  type Scale,
  type ScaleName,
  scalePitchClasses,
} from "./scale";
