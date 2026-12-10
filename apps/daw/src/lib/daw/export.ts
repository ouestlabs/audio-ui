/**
 * What an export renders and writes (EXP-002, EXP-003): the stretch of the
 * song, the formats a file comes in, and the take of the main output cut to
 * that stretch.
 */
import type { AudioFileFormat } from "@/lib/engine/files";
import type { Item } from "@/lib/models/sequence";

/** How an export is written: its format, and its bit depth or its bitrate. */
export interface ExportSettings {
  /** Bits a sample, for WAV, FLAC and AIFF: 32 is a WAV of floats. */
  bitDepth?: 16 | 24 | 32;
  /** An MP3's or an OGG's bitrate, in kbps. */
  bitrate?: number;
  format: AudioFileFormat;
}

/** The formats an export comes in, each with what its quality can be. */
export const EXPORT_FORMATS: readonly {
  bitDepths?: readonly (16 | 24 | 32)[];
  bitrates?: readonly number[];
  format: AudioFileFormat;
  label: string;
}[] = [
  { bitDepths: [16, 24, 32], format: "wav", label: "WAV" },
  { bitDepths: [16, 24], format: "flac", label: "FLAC" },
  { bitDepths: [16, 24], format: "aiff", label: "AIFF" },
  { bitrates: [128, 192, 256, 320], format: "mp3", label: "MP3" },
  { bitrates: [128, 192, 256, 320], format: "ogg", label: "OGG" },
];

export const DEFAULT_EXPORT: ExportSettings = { bitDepth: 24, format: "wav" };

/**
 * The stretch an export renders, in beats (EXP-002): a stretch of time
 * selected, or else the song from its start to the end of its last clip, or
 * its whole length when it has none.
 */
export function exportRange(
  clips: readonly Item[],
  length: number,
  selected: { from: number; to: number }
): { end: number; start: number } {
  if (selected.to > selected.from) {
    return { end: selected.to, start: selected.from };
  }
  const last = Math.max(0, ...clips.map((clip) => clip.start + clip.length));
  return { end: last > 0 ? last : length, start: 0 };
}

/** The blocks of a take put end to end, cut or filled with silence to `frames` a channel. */
export function assembleTake(
  blocks: readonly { channels: readonly Float32Array[] }[],
  frames: number
): Float32Array[] {
  const count = Math.max(1, ...blocks.map((block) => block.channels.length));
  const channels = Array.from(
    { length: count },
    () => new Float32Array(frames)
  );
  let at = 0;
  for (const block of blocks) {
    if (at >= frames) {
      break;
    }
    const size = block.channels[0]?.length ?? 0;
    for (const [index, channel] of channels.entries()) {
      const from = block.channels[index] ?? block.channels[0];
      if (from) {
        channel.set(from.subarray(0, Math.min(size, frames - at)), at);
      }
    }
    at += size;
  }
  return channels;
}
