import { notes, track } from "@audio/pitch-pyin";

/** A note a voice holds: its span, its pitch, and its pitch and level as it goes. */
export interface FoundNote {
  /** How long it is, in seconds. */
  duration: number;
  /** Its pitch frame by frame, in hertz, 0 where it has none. */
  f0: readonly number[];
  /** Its pitch, in hertz. */
  freq: number;
  /** How far apart its frames are, in seconds. */
  hop: number;
  /** Its RMS level frame by frame, from 0 to 1. */
  level: readonly number[];
  /** Where its first frame is, in seconds. */
  t0: number;
  /** Where it starts, in seconds. */
  time: number;
}

/** How far apart the frames of a note's pitch and level are, in seconds. */
const HOP = 0.01;

/** The channels averaged into one. */
function monoOf(channels: readonly ArrayLike<number>[]) {
  const length = channels[0]?.length ?? 0;
  const mono = new Float32Array(length);
  for (const channel of channels) {
    for (let index = 0; index < length; index += 1) {
      mono[index] =
        (mono[index] ?? 0) + (channel[index] ?? 0) / channels.length;
    }
  }
  return mono;
}

/** The notes a voice holds in the samples, monophonic, each with its pitch and level frame by frame. */
export function findNotes(
  channels: readonly ArrayLike<number>[],
  sampleRate: number
): FoundNote[] {
  const mono = monoOf(channels);
  if (!mono.length) {
    return [];
  }
  const range = {
    fs: sampleRate,
    maxFreq: Math.min(4200, sampleRate / 4),
    minFreq: 60,
  };
  const hopSize = Math.max(1, Math.round(sampleRate * HOP));
  const hop = hopSize / sampleRate;
  const { f0 } = track(mono, { ...range, hopSize });
  return notes(mono, range).map((note) => {
    const first = Math.ceil(note.time / hop);
    const last = Math.floor((note.time + note.duration) / hop);
    const frames = Array.from(
      { length: Math.max(0, last - first + 1) },
      (_, index) => first + index
    );
    return {
      duration: note.duration,
      f0: frames.map((frame) => f0[frame] ?? 0),
      freq: note.freq,
      hop,
      level: frames.map((frame) => {
        const from = Math.max(0, Math.round((frame - 0.5) * hopSize));
        const to = Math.min(mono.length, from + hopSize);
        let energy = 0;
        for (let index = from; index < to; index += 1) {
          energy += (mono[index] ?? 0) ** 2;
        }
        return Math.sqrt(energy / Math.max(1, to - from));
      }),
      t0: first * hop,
      time: note.time,
    };
  });
}
