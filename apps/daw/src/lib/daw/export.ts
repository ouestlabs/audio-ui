/**
 * What an export renders and writes (EXP-002 to EXP-005, EXP-010): the
 * stretch of the song, the formats a file comes in, its normalization and
 * dither, and how loud it came out.
 */
import { type Loudness, measureLoudness } from "@/lib/engine/analysis";
import {
  type AudioFileFormat,
  ditherChannels,
  type NormalizeTarget,
  normalizeChannels,
} from "@/lib/engine/files";
import type { Item } from "@/lib/models/sequence";

/** What an export is brought to (EXP-005): nothing, its peak to 0 dBFS, or a loudness in LUFS. */
export type Normalize = "-14" | "-16" | "-23" | "off" | "peak";

/** How an export is written: its format, its bit depth or its bitrate, its normalization and its dither. */
export interface ExportSettings {
  /** Bits a sample, for WAV, FLAC and AIFF: 32 is a WAV of floats. */
  bitDepth?: 16 | 24 | 32;
  /** An MP3's or an OGG's bitrate, in kbps. */
  bitrate?: number;
  /** Below 32 bits, the samples dithered with triangular noise (EXP-004). @default true */
  dither?: boolean;
  format: AudioFileFormat;
  /** @default "off" */
  normalize?: Normalize;
}

/** The normalizations an export offers, as its dialog lists them. */
export const NORMALIZATIONS: readonly { label: string; value: Normalize }[] = [
  { label: "No normalization", value: "off" },
  { label: "Peak to 0 dBFS", value: "peak" },
  { label: "-14 LUFS, streaming", value: "-14" },
  { label: "-16 LUFS, podcasts", value: "-16" },
  { label: "-23 LUFS, broadcast", value: "-23" },
];

/** The true peak a loudness target stays under, in dBTP. */
const CEILING = -1;

/** What a normalization brings the render to, or nothing. */
export function normalizeTarget(
  normalize: Normalize | undefined
): NormalizeTarget | undefined {
  if (!normalize || normalize === "off") {
    return;
  }
  return normalize === "peak"
    ? { peak: 0 }
    : { ceiling: CEILING, lufs: Number(normalize) };
}

/** Whether a file of these settings is dithered: below 32 bits, in a format of samples, unless dither is off. */
export const dithers = (settings: ExportSettings) =>
  settings.dither !== false &&
  settings.bitDepth !== undefined &&
  settings.bitDepth < 32 &&
  settings.bitrate === undefined;

/**
 * The render as the file holds it: normalized as asked (EXP-005), then
 * dithered to its bit depth, once, at the very end (EXP-004).
 */
export function finishedChannels(
  channels: readonly Float32Array[],
  sampleRate: number,
  settings: ExportSettings
): Float32Array[] {
  const target = normalizeTarget(settings.normalize);
  const normalized = target
    ? normalizeChannels(channels, sampleRate, target)
    : [...channels];
  return dithers(settings) && settings.bitDepth
    ? ditherChannels(normalized, settings.bitDepth, "tpdf")
    : normalized;
}

const said = (value: number) =>
  Number.isFinite(value) ? value.toFixed(1) : "-inf";

/** How loud a file came out, as its notice says (EXP-010): its integrated loudness and its true peak. */
export function loudnessSaid(
  channels: readonly Float32Array[],
  sampleRate: number
): string {
  const { lufs, truePeak }: Loudness = measureLoudness(channels, sampleRate);
  return `${said(lufs)} LUFS, ${said(truePeak)} dBTP`;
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
