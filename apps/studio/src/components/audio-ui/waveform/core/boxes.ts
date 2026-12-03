/** Boxes of a spectrogram, each a time range with a band of frequencies: pure. */

import type { Stretch } from "./cues";
import { bandText } from "./frequencies";

/** A box of a spectrogram: a time range, `[start, end]`, and a band of frequencies, `[low, high]` in Hz. */
export interface WaveformBox {
  band: readonly [number, number];
  range: Stretch;
}

export const sameBoxes = (
  a: readonly WaveformBox[],
  b: readonly WaveformBox[]
) =>
  a.length === b.length &&
  a.every(
    ({ band, range }, index) =>
      String([band, range]) === String([b[index]?.band, b[index]?.range])
  );

/** The boxes with `active` the last: one drawn anew, or the one there was as it is now. */
export const withActive = (
  boxes: readonly WaveformBox[],
  active: WaveformBox | null
): readonly WaveformBox[] => (active ? [...boxes.slice(0, -1), active] : []);

/** The box a time and a frequency are in, the last one drawn first. */
export const boxAt = (
  boxes: readonly WaveformBox[],
  time: number,
  hz: number
) =>
  boxes.findLast(
    ({ band, range }) =>
      time >= range[0] && time <= range[1] && hz >= band[0] && hz <= band[1]
  );

/** The time from the first one's start to the last one's end. */
export const spanOf = (boxes: readonly WaveformBox[]): Stretch => [
  Math.min(...boxes.map(({ range }) => range[0])),
  Math.max(...boxes.map(({ range }) => range[1])),
];

/** Boxes in words: one by its band, several by how many they are. */
export const boxesText = (boxes: readonly WaveformBox[]) => {
  const [only] = boxes;
  return only && boxes.length === 1
    ? bandText(only.band)
    : `${boxes.length} boxes`;
};
