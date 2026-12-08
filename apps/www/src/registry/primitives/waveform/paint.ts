/**
 * What the waveform asks of the painters that draw its sound: the rows it
 * lays out, the edit being made, and the two painters an app gives it in
 * `paint`, one for the wave and one for the spectrogram. The primitive draws
 * no picture of the sound itself: `@/lib/webgl/editor` paints both on the
 * GPU, and a painter of an app's own works as well.
 */

import type { WaveformBox } from "./boxes";
import type { WaveformPiece } from "./edits";
import type { WaveformFrequencyScale } from "./frequencies";
import type { WaveformSpectrogramLook, WaveformWaveLook } from "./look";

/** The samples a waveform is drawn from: a channel each, as the decoder gives them. */
export type WaveformChannels = readonly ArrayLike<number>[];

/** The pixels between two channels, which hold no sound. */
export const ROW_GAP = 4;

/** The rows in a canvas so many pixels high. */
export type RowsAt = (height: number) => readonly (readonly [number, number])[];

/** The rows a canvas of `height` px is divided into, one for each of `count` channels, as `[y, height]` in CSS px, apart by a gap and each with `head` px over it: the rounding gives each row the pixel its neighbour does not. */
export function laneRows(height: number, count: number, head = 0) {
  const room = Math.max(0, height - ROW_GAP * (count - 1) - head * count);
  return Array.from({ length: count }, (_, index) => {
    const top = Math.round((room * index) / count);
    return [
      top + ROW_GAP * index + head * (index + 1),
      Math.round((room * (index + 1)) / count) - top,
    ] as const;
  });
}

/** An edit drawn before the engine made it: the row it is in, or every one, as pieces of the sound. */
export interface WaveformDraft {
  /** Boxes at another level, over the pieces: a spectrogram's alone. */
  boxes?: { gain: number; of: readonly WaveformBox[] } | null;
  pieces: readonly WaveformPiece[];
  row: number | null;
  /** Every row it is in, for an edit through several tracks. */
  rows?: readonly number[];
}

/** What the wave's painter is given. */
export interface WavePaintOptions {
  /** The samples, one array for each channel. */
  channels: WaveformChannels;
  /** The colour of a row's sound, any CSS one, in place of the text's. */
  color?: (row: number) => string | undefined;
  /** An edit being made, drawn in place of the sound it is made of. */
  draft?: WaveformDraft | null;
  /** How long the audio is, in the unit `range` is in. */
  duration: number;
  /** The sample values at the bottom and the top of each row. @default [-1, 1] */
  levels?: readonly [number, number];
  look: WaveformWaveLook;
  /** The stretch shown, `[start, end]` in `duration` units. */
  range: readonly [number, number];
  /** The rows of tracks, as `[y, height]`, when they are not channels of one sound. */
  rows?: RowsAt;
}

/** A canvas being painted: told what to show, and stopped. */
export interface WaveformPainter {
  destroy: () => void;
  /** Shows another stretch, other levels and an edit being made, drawn on the next frame: the samples are not read again. */
  show: (
    range: readonly [number, number],
    levels: readonly [number, number],
    draft?: WaveformDraft | null
  ) => void;
  /** Draws in another look, on the next frame. */
  wear: (look: WaveformWaveLook) => void;
}

/** What the spectrogram's painter is given. */
export interface SpectrogramPaintOptions {
  channels: WaveformChannels;
  draft?: WaveformDraft | null;
  /** How long the audio is, in the unit `range` is in. */
  duration: number;
  /** The shares of the frequency axis shown, `[low, high]`, 0 at its floor and 1 at half the sample rate. */
  frequencies: readonly [number, number];
  look: WaveformSpectrogramLook;
  range: readonly [number, number];
  /** The rows of tracks, as `[y, height]`, when they are not channels of one sound. */
  rows?: RowsAt;
  scale: WaveformFrequencyScale;
}

/** A spectrogram being painted: told what to show, and stopped. */
export interface SpectrogramPainter {
  destroy: () => void;
  /** The loudness drawn at `time` and `hz` in row `row`, in dB; `null` off the picture, before it is drawn, or while an edit is drawn. */
  read: (time: number, hz: number, row: number) => number | null;
  show: (
    range: readonly [number, number],
    frequencies: readonly [number, number],
    draft?: WaveformDraft | null
  ) => void;
  wear: (look: WaveformSpectrogramLook) => void;
}

/**
 * The painters of the sound: `wave` draws the `wave` part's canvas and
 * `spectrogram` the `spectrogram` part's. Each is called when the samples
 * change, and the painter it returns is told what to show next. Left out,
 * that view stays empty.
 */
export interface WaveformPaint {
  spectrogram?: (
    canvas: HTMLCanvasElement,
    options: SpectrogramPaintOptions
  ) => SpectrogramPainter;
  wave?: (
    canvas: HTMLCanvasElement,
    options: WavePaintOptions
  ) => WaveformPainter;
}
