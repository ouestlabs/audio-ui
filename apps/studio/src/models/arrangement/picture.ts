import { pitchName } from "@/components/audio-ui/piano-roll/core/pitch";
import type { TimelineWindow } from "@/components/audio-ui/timeline/core/window";
import type { WarpMarker } from "@/lib/engine/time";
import {
  audioClipsOf,
  type HeardClip,
  notesOfTrack,
  type TimeMap,
} from "@/models/arrangement/playback";
import type { Item } from "@/models/sequence";
import type { Sources } from "@/models/sources";
import { playedLane, type Track } from "@/models/tracks";

/** A track as an agent reads it in the window: its name and kind, whether it is heard, its clips there and how loud it is across it. */
export interface ArrangementPictureRow {
  /** The take lane it plays in place of its own, by name, when one is auditioned: what its clips, notes and peaks are of. */
  audition?: string;
  /** The clips in the window, by name and span: `Beat 1.1.1 to 9.1.1`, `(off)` after a deactivated one. */
  clips: readonly string[];
  /** Whether it sounds: not muted, and no other track soloed. */
  heard: boolean;
  kind: NonNullable<Track["kind"]>;
  name: string;
  /** A MIDI track's notes in the window, `C4 2.1.1 to 2.2.1`. */
  notes?: readonly string[];
  /** The loudest of each column, a digit from 0 (silence) to 9 (full scale): an audio track's sound with its fades, a MIDI track's velocities. */
  peaks: string;
}

/** The window shown as an agent reads it: where it runs, cut in `columns`, and a row a track. */
export interface ArrangementPicture {
  columns: number;
  range: string;
  rows: readonly ArrangementPictureRow[];
}

/** How many columns the window is read in: the waveform's picture's. */
export const PICTURE_COLUMNS = 64;
/** The most samples read in a column of a clip: a long one is read every so many. */
const SAMPLES_READ = 256;
/** The most notes a row says. */
const MOST_NOTES = 32;

const digitOf = (level: number) =>
  String(Math.min(9, Math.ceil(Math.max(0, level) * 9)));

/** The source's seconds a warp plays at its own time `own`: between its markers, or on from the nearest two. */
function unwarp(warp: readonly WarpMarker[], own: number) {
  let index = 0;
  while (index < warp.length - 2 && (warp[index + 1]?.target ?? 0) < own) {
    index += 1;
  }
  const a = warp[index];
  const b = warp[index + 1];
  if (!(a && b) || b.target === a.target) {
    return own;
  }
  return (
    a.source +
    ((own - a.target) * (b.source - a.source)) / (b.target - a.target)
  );
}

/** The source's seconds a clip plays at its own time `own`: mirrored when reversed, through its warp. */
function sourceAt({ clip }: HeardClip, own: number) {
  const { warp } = clip;
  const span = warp?.at(-1)?.target ?? clip.sourceLength;
  const read = clip.reversed ? span - own : own;
  return warp ? unwarp(warp, read) : read;
}

/** How much of a clip's level its fades leave at `at` seconds of the arrangement, as straight lines. */
function fadedAt({ clip }: HeardClip, at: number) {
  const { fadeIn = 0, fadeOut = 0, length, start } = clip.value;
  const sinceStart = at - start;
  const toEnd = start + length - at;
  const into = fadeIn > 0 && sinceStart < fadeIn ? sinceStart / fadeIn : 1;
  const out = fadeOut > 0 && toEnd < fadeOut ? toEnd / fadeOut : 1;
  return Math.max(0, Math.min(into, out));
}

/** The loudest `heard` plays in `[from, to]` seconds of the arrangement, its fades taken at the middle of what it plays there. */
function loudestIn(heard: HeardClip, from: number, to: number) {
  const { length, offset, start } = heard.clip.value;
  const first = Math.max(from, start);
  const last = Math.min(to, start + length);
  if (last <= first) {
    return 0;
  }
  const a = sourceAt(heard, offset + first - start);
  const b = sourceAt(heard, offset + last - start);
  const { channels, rate } = heard.source;
  const size = channels[0]?.length ?? 0;
  const low = Math.max(0, Math.floor(Math.min(a, b) * rate));
  const high = Math.min(size, Math.ceil(Math.max(a, b) * rate));
  const step = Math.max(1, Math.floor((high - low) / SAMPLES_READ));
  let peak = 0;
  for (const samples of channels) {
    for (let index = low; index < high; index += step) {
      peak = Math.max(peak, Math.abs(samples[index] ?? 0));
    }
  }
  return peak * fadedAt(heard, (first + last) / 2);
}

/**
 * The window `[from, to]` (in beats) as an agent reads it, as the waveform's
 * picture is read: each track's name, kind and whether it is heard, the clips
 * there named with their span, and how loud it is across the window cut in
 * 64 columns, a digit each: an audio track's sound as its clips play it
 * (stretched, reversed, joined, faded), a MIDI track's notes by their
 * velocity, which it lists too. Pure.
 */
export function arrangementPictureOf({
  heard,
  items,
  nameOf,
  sources,
  time,
  tracks,
  window: [from, to],
}: {
  heard: (track: string) => boolean;
  items: readonly Item[];
  nameOf: (beats: number) => string;
  sources: Pick<Sources, "notesOf" | "source">;
  time: TimeMap;
  tracks: readonly Pick<Track, "audition" | "id" | "kind" | "name" | "takes">[];
  window: TimelineWindow;
}): ArrangementPicture {
  const width = (to - from) / PICTURE_COLUMNS;
  const columns = Array.from({ length: PICTURE_COLUMNS }, (_, column) => [
    from + column * width,
    from + (column + 1) * width,
  ]) as [number, number][];
  const span = (start: number, end: number) =>
    `${nameOf(start)} to ${nameOf(end)}`;
  const rows = tracks.map((track): ArrangementPictureRow => {
    // What it plays: a take auditioned, else its own lane.
    const lane = playedLane(track);
    const alone = track.takes?.find((take) => take.id === lane);
    const clips = items
      .filter(
        (item) =>
          item.lane === lane &&
          item.start < to &&
          item.start + item.length > from
      )
      .toSorted((a, b) => a.start - b.start)
      .map(
        (item) =>
          `${item.name ?? "Clip"} ${span(item.start, item.start + item.length)}${item.muted ? " (off)" : ""}`
      );
    const base = {
      ...(alone ? { audition: alone.name } : {}),
      clips,
      heard: heard(track.id),
      kind: track.kind ?? "audio",
      name: track.name,
    };
    if (track.kind === "midi") {
      const notes = notesOfTrack(items, lane, sources);
      return {
        ...base,
        notes: notes
          .filter((note) => note.start < to && note.end > from)
          .slice(0, MOST_NOTES)
          .map(
            (note) => `${pitchName(note.pitch)} ${span(note.start, note.end)}`
          ),
        peaks: columns
          .map(([start, end]) =>
            digitOf(
              Math.max(
                0,
                ...notes
                  .filter((note) => note.start < end && note.end > start)
                  .map((note) => note.velocity)
              )
            )
          )
          .join(""),
      };
    }
    const played = audioClipsOf(items, lane, sources.source, time);
    return {
      ...base,
      peaks: columns
        .map(([start, end]) => {
          const a = time.seconds(start);
          const b = time.seconds(end);
          return digitOf(
            Math.max(0, ...played.map((each) => loudestIn(each, a, b)))
          );
        })
        .join(""),
    };
  });
  return { columns: PICTURE_COLUMNS, range: span(from, to), rows };
}
