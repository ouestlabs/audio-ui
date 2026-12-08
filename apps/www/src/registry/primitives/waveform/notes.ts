/** The notes of a voice and where they are drawn in a notes lane, its rows a piano's keys: pure. */

/** A note the app found in a sound: its span, its pitch, and its pitch and level as it goes. */
export interface WaveformNote {
  /** How long it is, in `duration` units. */
  duration: number;
  /** Its pitch as it goes, in hertz, a frame every `hop`; 0 where it has none. */
  f0?: readonly number[];
  /** Its pitch, in hertz. */
  freq: number;
  /** How far apart its frames are, in `duration` units. */
  hop?: number;
  /** Its level as it goes, from 0 to 1, a frame every `hop`. */
  level?: readonly number[];
  /** Where its first frame is, in `duration` units. @default its start */
  t0?: number;
  /** Where it starts, in `duration` units. */
  time: number;
}

/** The names of the notes of an octave, from C. */
export const NOTE_NAMES = [
  "C",
  "C♯",
  "D",
  "D♯",
  "E",
  "F",
  "F♯",
  "G",
  "G♯",
  "A",
  "A♯",
  "B",
] as const;

/** The keys of an octave that are black on a piano. */
export const BLACK_KEYS: ReadonlySet<number> = new Set([1, 3, 6, 8, 10]);

/** A pitch as a MIDI note, with its cents: A4 is 69. */
export const midiOf = (hertz: number) => 69 + 12 * Math.log2(hertz / 440);

/** A pitch's note, `A4`, with how far off it is past a few cents. */
export function noteName(hertz: number) {
  const midi = midiOf(hertz);
  const key = Math.round(midi);
  const cents = Math.round((midi - key) * 100);
  const off =
    Math.abs(cents) >= 5 ? `${cents > 0 ? "+" : "−"}${Math.abs(cents)}ct` : "";
  return `${NOTE_NAMES[((key % 12) + 12) % 12]}${Math.floor(key / 12) - 1}${off}`;
}

/** A voice's range, in hertz: the rows a lane shows while it has no notes. */
const VOICE = [60, 1000] as const;

/** The keys a lane shows, `[low, high]` as MIDI notes: its notes' with two either side, two octaves at least about their middle. */
export function keysOf(
  notes: readonly WaveformNote[]
): readonly [number, number] {
  const midis = notes.map(({ freq }) => midiOf(freq));
  const [low, high] = midis.length
    ? [Math.min(...midis), Math.max(...midis)]
    : VOICE.map(midiOf);
  const middle = (low + high) / 2;
  const half = Math.max(12, (high - low) / 2 + 2);
  return [Math.floor(middle - half), Math.ceil(middle + half)];
}

/** Where a MIDI note's middle is in a row `[y, height]` showing `keys`, the high ones on top: each key a row from half below it to half above. */
export function keyY(
  midi: number,
  [y, height]: readonly [number, number],
  [low, high]: readonly [number, number]
) {
  const rows = high - low + 1;
  return y + ((high + 0.5 - midi) / rows) * height;
}

/** How high a key's row is. */
export const keyHeight = (
  [, height]: readonly [number, number],
  [low, high]: readonly [number, number]
) => height / (high - low + 1);

/** A pitch moved by `semitones`. */
export const shifted = (hertz: number, semitones: number) =>
  hertz * 2 ** (semitones / 12);

/** How far a pitch goes, as a tuner says it: `+2st`, `−30ct`, `+1st 50ct`. */
export function describeSemitones(semitones: number) {
  const whole = Math.trunc(semitones);
  const cents = Math.round(Math.abs(semitones - whole) * 100);
  let sign = "";
  if (semitones > 0) {
    sign = "+";
  } else if (semitones < 0) {
    sign = "−";
  }
  if (!whole && cents) {
    return `${sign}${cents}ct`;
  }
  return `${sign}${Math.abs(whole)}st${cents ? ` ${cents}ct` : ""}`;
}

/** The note of a row at `[time, midi]`, within half a key (3 px at least) of its middle; `null` for none. */
export function noteAt(
  notes: readonly WaveformNote[],
  [time, midi]: readonly [number, number],
  reach: { keys: number; time: number }
) {
  return (
    notes.find(
      (note) =>
        time >= note.time - reach.time &&
        time <= note.time + note.duration + reach.time &&
        Math.abs(midiOf(note.freq) - midi) <= reach.keys
    ) ?? null
  );
}
