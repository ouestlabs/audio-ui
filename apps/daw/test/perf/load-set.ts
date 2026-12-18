/**
 * The sets the performance measures play, made here: stereo audio tracks,
 * each through the same devices, playing clips of one generated take back to
 * back, and the return tracks they send to. Nothing comes from another
 * program's sets. Each is a project's document, as the app keeps one in the
 * browser.
 */
import type { ArrangementData } from "@/lib/arrangement-session";
import { deviceAt } from "@/lib/daw/project";
import {
  PROJECT_FORMAT,
  PROJECT_VERSION,
  type ProjectDocument,
  type SavedSound,
} from "@/lib/daw/project-file";
import type { WarpMode } from "@/lib/engine/playback";
import { sendId, type Track } from "@/lib/models/tracks";

/** The one recording every clip of a load set plays, and how long it is, in seconds. */
export const TAKE = "take";
export const TAKE_SECONDS = 10;
export const RATE = 48_000;
const BPM = 120;
/** How much each track sends to each return, in dB. */
const SEND = -14;
/** How much slower than it was recorded a stretched clip plays. */
const STRETCH = 1.12;

const beats = (seconds: number) => (seconds * BPM) / 60;

/** A stereo sound as a document holds it, its samples kept beside it. */
const soundOf = (id: string, seconds: number, tempo = BPM): SavedSound => ({
  channels: 2,
  frames: seconds * RATE,
  id,
  kind: "audio",
  name: id,
  rate: RATE,
  tempo,
});

const documentOf = (data: ProjectDocument["data"]): ProjectDocument => ({
  data,
  format: PROJECT_FORMAT,
  main: { volume: 0 },
  version: PROJECT_VERSION,
});

export interface LoadSetOptions {
  /** The devices on each track's chain, by library id, first to last. */
  devices: readonly string[];
  /** Whether playback loops over the whole set, so it plays as long as it is let. */
  looping?: boolean;
  /** A return track per device, by library id, that every track sends to. */
  returns?: readonly string[];
  seconds: number;
  tracks: number;
  /** Plays each clip 1.12 times slower than it was recorded, in this mode. */
  warp?: WarpMode;
}

/** A project of `tracks` audio tracks, `seconds` long. */
export function loadSet({
  devices,
  looping = false,
  returns = [],
  seconds,
  tracks,
  warp,
}: LoadSetOptions): ProjectDocument {
  const returnTracks = returns.map(
    (device, index): Track => ({
      devices: [deviceAt(`return-device-${index + 1}`, device)],
      id: `return-${index + 1}`,
      kind: "return",
      name: `${String.fromCharCode(65 + index)} Return`,
    })
  );
  const values = Object.fromEntries(
    returnTracks.map((track) => [sendId(track.id), SEND])
  );
  const audioTracks = Array.from(
    { length: tracks },
    (_, index): Track => ({
      devices: devices.map((device, place) =>
        deviceAt(`device-${index + 1}-${place + 1}`, device)
      ),
      id: `track-${index + 1}`,
      kind: "audio",
      name: `${index + 1} Audio`,
      ...(returnTracks.length > 0 ? { values } : {}),
    })
  );
  // Stretched, a clip plays less of its take in the same time.
  const tempo = warp ? BPM * STRETCH : BPM;
  const take = beats(TAKE_SECONDS);
  const clips = audioTracks.flatMap((track) =>
    Array.from({ length: Math.ceil(seconds / TAKE_SECONDS) }, (_, index) => ({
      id: `${track.id}-clip-${index + 1}`,
      lane: track.id,
      length: Math.min(take, beats(seconds) - index * take),
      name: "Take",
      source: TAKE,
      start: index * take,
      ...(warp ? { warp } : {}),
    }))
  );
  return documentOf({
    bpm: BPM,
    clips,
    length: beats(seconds),
    loop: { end: beats(seconds), on: looping, start: 0 },
    sources: [soundOf(TAKE, TAKE_SECONDS, tempo)],
    tracks: [...audioTracks, ...returnTracks],
  });
}

/** A project of `tracks` stems of `seconds` each, every one its own recording from the start, with no device. */
export function stemSet({
  seconds,
  tracks,
}: {
  seconds: number;
  tracks: number;
}): ProjectDocument {
  const stems = Array.from(
    { length: tracks },
    (_, index): Track => ({
      id: `track-${index + 1}`,
      kind: "audio",
      name: `${index + 1} Stem`,
    })
  );
  return documentOf({
    bpm: BPM,
    clips: stems.map((track) => ({
      id: `${track.id}-stem`,
      lane: track.id,
      length: beats(seconds),
      name: "Stem",
      source: `stem-${track.id}`,
      start: 0,
    })),
    length: beats(seconds),
    sources: stems.map((track) => soundOf(`stem-${track.id}`, seconds)),
    tracks: stems,
  });
}

/** A project of one MIDI track with the synth and an empty clip: what a key of the piano roll is pressed over. */
export function keysSet(): ProjectDocument {
  const data: ArrangementData = {
    bpm: BPM,
    clips: [
      { id: "clip-1", lane: "track-1", length: 16, source: "notes", start: 0 },
    ],
    length: 64,
    tracks: [
      {
        devices: [deviceAt("device-1", "audioui.pocket-synth")],
        id: "track-1",
        kind: "midi",
        name: "1 MIDI",
      },
    ],
  };
  return documentOf({
    ...data,
    sources: [
      { id: "notes", kind: "midi", length: 16, name: "Notes", notes: [] },
    ],
  });
}
