import {
  MIDI_FILE_ACCEPT,
  MUSICXML_FILE_ACCEPT,
  readMidiFileParts,
  readMusicXmlFileParts,
  type ScorePart,
} from "@/lib/engine/files";
import { DRUM_RACK_DEVICE } from "@/lib/models/chain/rack";
import type { MidiSource } from "@/lib/models/sources";

/** What the import and a drop take as a score: a MIDI file, or a MusicXML score. */
export const SCORE_ACCEPT = `${MIDI_FILE_ACCEPT},${MUSICXML_FILE_ACCEPT}`;
const MIDI_NAME = /\.midi?$/i;
const MUSICXML_NAME = /\.(?:musicxml|mxl|xml)$/i;
const SCORE_TYPE = /midi|musicxml/;
const EXTENSION = /\.[^.]+$/;

/** The instrument of a part with no program: the one a new project's MIDI tracks have. */
const DEFAULT_INSTRUMENT = "audioui.pocket-synth";

/**
 * The library's instrument nearest each General MIDI family, the programs in
 * eights: pianos, chromatic percussion, organs, guitars, basses, strings,
 * ensembles, brass, reeds, pipes, synth leads, synth pads, synth effects,
 * ethnic, percussive and sound effects.
 */
const FAMILY_INSTRUMENTS = [
  "audioui.electric-piano",
  "audioui.fm-synth",
  "audioui.organ",
  "audioui.guitar",
  "audioui.mono-synth",
  "audioui.string-machine",
  "audioui.string-machine",
  "audioui.poly-synth",
  "audioui.poly-synth",
  "audioui.poly-synth",
  "audioui.mono-synth",
  "audioui.poly-synth",
  "audioui.poly-synth",
  "audioui.guitar",
  "audioui.fm-synth",
  "audioui.pocket-synth",
] as const;

/** A note struck as softly as MIDI can: a velocity of 0 is a note off. */
const SOFTEST = 1 / 127;

/** A file's name without its extension: what a clip or a track made from it is called. */
export const stemOf = (name: string) => name.replace(EXTENSION, "");

/** Whether a file is a score rather than a sound: by its name, or its type. */
export function isScoreFile(file: { name: string; type: string }): boolean {
  return (
    MIDI_NAME.test(file.name) ||
    MUSICXML_NAME.test(file.name) ||
    SCORE_TYPE.test(file.type)
  );
}

/** A score read: named after its file, its parts in beats, each with notes. */
export interface Score {
  name: string;
  parts: ScorePart[];
}

/** A score file read as parts, a MIDI file or a MusicXML score by its name or type; null for one that cannot be read, or holds no note. */
export async function readScore(file: File): Promise<Score | null> {
  const midi = MIDI_NAME.test(file.name) || file.type.includes("midi");
  try {
    const read = midi
      ? await readMidiFileParts(file)
      : await readMusicXmlFileParts(file);
    const parts = read.parts.filter((part) => part.notes.length > 0);
    return parts.length > 0 ? { name: stemOf(file.name), parts } : null;
  } catch {
    return null;
  }
}

/** The library's instrument a part asks for: a drum rack for drums, the nearest of its program's family, or the Pocket Synth. */
export function partInstrument(part: ScorePart): string {
  if (part.drums) {
    return DRUM_RACK_DEVICE;
  }
  return part.program === undefined
    ? DEFAULT_INSTRUMENT
    : (FAMILY_INSTRUMENTS[part.program >> 3] ?? DEFAULT_INSTRUMENT);
}

/**
 * The parts' notes as one source, in beats as the score has them: a beat of
 * a score is a quarter note, as a beat of the arrangement is, so the notes
 * sit on its grid at its tempo. It lasts whole bars of `bar` beats, the last
 * one only as far as the notes need.
 */
export function scoreSource(
  id: string,
  name: string,
  parts: readonly ScorePart[],
  bar: number
): MidiSource {
  const notes = parts
    .flatMap((part) => part.notes)
    .map((note, index) => ({
      id: `note-${index + 1}`,
      lane: String(note.pitch),
      length: note.length,
      start: note.start,
      velocity: Math.max(SOFTEST, note.velocity),
    }));
  const last = Math.max(0, ...notes.map((note) => note.start + note.length));
  return {
    id,
    kind: "midi",
    length: Math.max(1, Math.ceil(last / bar - 1e-9)) * bar,
    name,
    notes,
  };
}
