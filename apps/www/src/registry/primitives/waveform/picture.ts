/** The view as an agent reads it, in words and digits: pure. */

import { noteName, type WaveformNote } from "./notes";

/** What a row shows: its name, its loudness across the window, and its notes there in the notes view. */
export interface WaveformPictureRow {
  name: string;
  /** The notes in the window, `C4 1.20-1.70`, in the notes view. */
  notes?: readonly string[];
  /** The loudest of each column, a digit from 0 (silence) to 9 (full scale), left to right. */
  peaks: string;
}

/** The window as an agent reads it: the stretch shown, cut in `columns`, and each row. */
export interface WaveformPicture {
  columns: number;
  range: readonly [number, number];
  rows: readonly WaveformPictureRow[];
}

/** How many columns the window is read in. */
export const PICTURE_COLUMNS = 64;
/** The most samples read in a column: a long window is read every so many. */
const SAMPLES_READ = 256;
/** The most notes a row says. */
const MOST_NOTES = 32;

/** The loudest of `samples` across each of `columns` columns of `[from, to]` seconds at `rate`, as digits. */
export function peaksOf(
  samples: ArrayLike<number>,
  rate: number,
  [from, to]: readonly [number, number],
  columns = PICTURE_COLUMNS
) {
  const perColumn = ((to - from) / columns) * rate;
  const step = Math.max(1, Math.floor(perColumn / SAMPLES_READ));
  let digits = "";
  for (let column = 0; column < columns; column += 1) {
    const first = Math.max(0, Math.floor(from * rate + column * perColumn));
    const last = Math.min(
      samples.length,
      Math.ceil(from * rate + (column + 1) * perColumn)
    );
    let peak = 0;
    for (let index = first; index < last; index += step) {
      peak = Math.max(peak, Math.abs(samples[index] ?? 0));
    }
    digits += String(Math.min(9, Math.ceil(peak * 9)));
  }
  return digits;
}

const at = (time: number) => time.toFixed(2);

/** The notes in `[from, to]`, by name and span. */
export const notesSaid = (
  notes: readonly WaveformNote[],
  [from, to]: readonly [number, number]
) =>
  notes
    .filter(({ duration, time }) => time < to && time + duration > from)
    .slice(0, MOST_NOTES)
    .map(
      ({ duration, freq, time }) =>
        `${noteName(freq)} ${at(time)}-${at(time + duration)}`
    );

/** The window as an agent reads it: a row a track or a channel. */
export function pictureOf({
  channels,
  names,
  notes,
  range,
  rate,
}: {
  channels: readonly ArrayLike<number>[];
  names: readonly string[];
  /** Each row's notes, in the notes view. */
  notes?: (index: number) => readonly WaveformNote[];
  range: readonly [number, number];
  rate: number;
}): WaveformPicture {
  return {
    columns: PICTURE_COLUMNS,
    range,
    rows: channels.map((samples, index) => ({
      name: names[index] ?? `Channel ${index + 1}`,
      ...(notes ? { notes: notesSaid(notes(index), range) } : {}),
      peaks: peaksOf(samples, rate, range),
    })),
  };
}
