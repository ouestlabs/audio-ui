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
