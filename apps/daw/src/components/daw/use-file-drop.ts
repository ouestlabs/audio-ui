import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { ArrangementSession } from "@/lib/arrangement-session";
import {
  addTrack,
  type Decoded,
  type Laid,
  layScores,
  laySound,
  laySoundOnPad,
  soundTiming,
} from "@/lib/daw/lay";
import { isScoreFile, readScore, type Score, stemOf } from "@/lib/daw/scores";
import { readSettings } from "@/lib/daw/settings";
import { decodeAudioChannels } from "@/lib/engine/files";
import type { DeviceChains } from "@/lib/models/chain";
import {
  type KeptSound,
  playsNotes,
  type TrackKind,
} from "@/lib/models/sources";
import { webAudio } from "@/lib/web-audio";

/** A file a browser may decode as sound, by its type or its name. */
const AUDIO_NAME = /\.(aac|aiff?|caf|flac|m4a|mp3|mp4|oga|ogg|opus|wav|webm)$/i;

const isAudio = (file: File) =>
  file.type.startsWith("audio/") || AUDIO_NAME.test(file.name);

/** Files are being dragged, as a drop zone accepts them. */
const carriesFiles = (event: DragEvent) =>
  event.dataTransfer?.types.includes("Files") ?? false;

/** Files let go where nothing takes them are refused: the browser would open them, in place of the workstation (ARR-025). */
function refuseElsewhere(event: DragEvent) {
  if (event.defaultPrevented || !carriesFiles(event)) {
    return;
  }
  event.preventDefault();
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = "none";
  }
}

/** Where a drop would land, drawn over the arrangement: a line at its time on the lane under the pointer, in px from the element that takes the drops. */
export interface DropLine {
  height: number;
  left: number;
  /** Its time, in bars, beats and sixteenths. */
  time: string;
  top: number;
}

/** Files being read, drawn where they will land: on the lane from their time, or on the add-track row for tracks of their own. */
export interface DropReading {
  height: number;
  /** Its drop's, among those of the page. */
  id: number;
  /** The file's name, or how many files there are. */
  label: string;
  left: number;
  top: number;
  width: number;
}

/** Where a drop lands: the track whose lane is under the pointer and its kind, and the beat under it on that lane. */
interface Place {
  at: number;
  kind?: TrackKind;
  lane?: HTMLElement;
  track?: string;
}

/** How wide a file being read is drawn on a lane, its length not known yet, in px. */
const READING_WIDTH = 96;

/** Where a drop lands: on the lane under the pointer, at the beat there, on the grid while snapping is on; elsewhere, from the start. */
function placeOf(session: ArrangementSession, event: DragEvent): Place {
  const lane = (event.target as Element | null)?.closest<HTMLElement>(
    "[data-track]"
  );
  const track = lane?.getAttribute("data-track") ?? undefined;
  if (!(lane && track)) {
    return { at: 0 };
  }
  const { drawn, grid } = session.axis.state();
  // A lane runs the whole song from its left edge, scrolled with it.
  const beat = Math.max(
    0,
    (event.clientX - lane.getBoundingClientRect().left) / drawn
  );
  return {
    at:
      session.axis.grid().snap && grid > 0
        ? Math.round(beat / grid) * grid
        : beat,
    kind: session.tracks.kindOf(track),
    lane,
    track,
  };
}

/** The line a place on a lane draws, in px from `element`; none off the lanes. */
function lineOf(
  session: ArrangementSession,
  element: HTMLElement,
  place: Place
): DropLine | null {
  if (!place.lane) {
    return null;
  }
  const box = element.getBoundingClientRect();
  const lane = place.lane.getBoundingClientRect();
  return {
    height: lane.height,
    left: lane.left - box.left + place.at * session.axis.state().drawn,
    time: session.transport.nameOf(place.at),
    top: lane.top - box.top,
  };
}

const sameLine = (a: DropLine | null, b: DropLine | null) =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.left === b.left &&
    a.top === b.top &&
    a.height === b.height);

/** Where files being read are drawn: from the line on the lane they land on, or over the add-track row (ARR-026). */
function readingOf(
  element: HTMLElement,
  line: DropLine | null,
  files: readonly File[]
): Omit<DropReading, "id"> | null {
  const [only] = files;
  const label =
    files.length === 1 && only ? stemOf(only.name) : `${files.length} files`;
  if (line) {
    return { ...line, label, width: READING_WIDTH };
  }
  const row = element
    .querySelector("[data-add-track]")
    ?.getBoundingClientRect();
  if (!row) {
    return null;
  }
  const box = element.getBoundingClientRect();
  return {
    height: row.height,
    label,
    left: row.left - box.left,
    top: row.top - box.top,
    width: row.width,
  };
}

/** Keeps a long sound's samples in a file, not in memory (CLP-025): what is known of them then, or `null` when it stays in memory. */
export type KeepSound = (
  channels: Float32Array[],
  rate: number
) => Promise<KeptSound | null>;

/** Keeps every sound in memory. */
const KEEP_NONE: KeepSound = () => Promise.resolve(null);

/**
 * The files a browser reads as sound, decoded, each made `ready` before the
 * next is read: one long sound in memory at a time. The others are said, and
 * left out.
 */
async function decodeEach<T>(
  context: BaseAudioContext,
  files: readonly File[],
  ready: (sound: Decoded) => T | Promise<T>
): Promise<T[]> {
  const refused = files.filter((file) => !isAudio(file));
  if (refused.length > 0) {
    toast(`Not a sound: ${refused.map((file) => file.name).join(", ")}.`);
  }
  return await files
    .filter(isAudio)
    .reduce<Promise<T[]>>(async (before, file) => {
      const done = await before;
      let channels: Float32Array[];
      try {
        channels = await decodeAudioChannels(context, await file.arrayBuffer());
      } catch {
        toast(`${file.name} is a sound this browser cannot read.`);
        return done;
      }
      return [...done, await ready({ channels, name: stemOf(file.name) })];
    }, Promise.resolve([]));
}

/** Files dropped on a drum rack's pad: the first sound read plays there, one step of undo. */
export async function dropOnPad(
  session: ArrangementSession,
  chains: DeviceChains,
  context: BaseAudioContext,
  pad: { note: number; rack: string; track: string },
  files: readonly File[]
) {
  const [sound] = await decodeEach(context, files, (each) => each);
  if (sound) {
    laySoundOnPad(session, chains, sound, pad, context.sampleRate);
  }
}

/** MIDI files and scores read as parts; the ones with no note to read said, and left out. */
export async function readScores(files: readonly File[]): Promise<Score[]> {
  const read = await Promise.all(files.map(readScore));
  const unread = files.filter((_, index) => !read[index]);
  if (unread.length > 0) {
    toast(`No notes to read in ${unread.map((file) => file.name).join(", ")}.`);
  }
  return read.filter((score) => score !== null);
}

/** Sounds laid where they were dropped: on the audio track dropped on, one after the other, else each on an audio track of its own. */
function laySounds(
  session: ArrangementSession,
  sounds: readonly { sound: Laid; timing: ReturnType<typeof soundTiming> }[],
  place: Place,
  rate: number
) {
  const onto = place.kind === "audio" ? place.track : undefined;
  let { at } = place;
  for (const { sound, timing } of sounds) {
    const track = onto ?? addTrack(session, sound.name, "audio");
    if (track) {
      const length = laySound(session, sound, track, at, rate, timing);
      // On the track dropped on, the next file after this one; on tracks of their own, at the same place.
      at += onto ? length : 0;
    }
  }
}

/** Reads the files dropped and lays them where they landed, one step of undo. */
async function layFiles(
  session: ArrangementSession,
  chains: DeviceChains,
  context: BaseAudioContext,
  files: readonly File[],
  place: Place,
  keep: KeepSound
) {
  const scoreFiles = files.filter(isScoreFile);
  if (scoreFiles.length > 0 && place.kind === "audio") {
    toast("A MIDI file or a score goes on a MIDI track.");
  }
  // In time with the song where its tempo can be told, read before anything is laid: one step of undo after.
  const song = {
    beatsPerBar: session.meter.get().signatures[0]?.beatsPerBar ?? 4,
    bpm: session.transport.state().bpm,
  };
  const { warpOnImport } = readSettings();
  const rate = context.sampleRate;
  const [sounds, scores] = await Promise.all([
    decodeEach(
      context,
      files.filter((file) => !isScoreFile(file)),
      async ({ channels, name }) => {
        const timing = soundTiming(
          { channels, name },
          rate,
          song,
          warpOnImport
        );
        // A long sound goes to its file once timed, before the next is read.
        const kept = await keep(channels, rate);
        return { sound: kept ? { kept, name } : { channels, name }, timing };
      }
    ),
    place.kind === "audio" ? [] : readScores(scoreFiles),
  ]);
  session.history.batch(() => {
    laySounds(session, sounds, place, rate);
    layScores(session, chains, scores, {
      at: place.at,
      track: playsNotes(place.kind) ? place.track : undefined,
    });
  });
}

/**
 * Files dropped on the arrangement, one step of undo. A sound is decoded on
 * the page's context, a sound of the project and a clip named after its
 * file: on an audio track they follow each other from the time under the
 * pointer, which a line shows while they are carried over it (ARR-005);
 * anywhere else each takes an audio track of its own, from the start when
 * no lane is under the pointer, as on the add-track row (ARR-006). A MIDI
 * file or a MusicXML score is read as parts and laid as `layScores` does
 * (MID-008): on a MIDI track, a clip of each, else a MIDI track for each
 * part; an audio track takes none. While they are read, an outline says so
 * where they will land (ARR-026), one for each drop still read. Let go anywhere else on the page, they are
 * refused (ARR-025). A long sound `keep` takes is kept in a file once read,
 * not in memory (CLP-025). What it gives: a ref for the element that
 * takes the drops, and the line and the outlines to draw over it.
 */
export function useFileDrop(
  session: ArrangementSession,
  chains: DeviceChains,
  keep: KeepSound = KEEP_NONE
) {
  const [line, setLine] = useState<DropLine | null>(null);
  const [readings, setReadings] = useState<readonly DropReading[]>([]);
  const dropped = useRef(0);
  const dropsOn = useCallback(
    (element: HTMLElement | null) => {
      if (!element) {
        return;
      }
      const over = (event: DragEvent) => {
        if (!(carriesFiles(event) && event.dataTransfer)) {
          return;
        }
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        const next = lineOf(session, element, placeOf(session, event));
        setLine((current) => (sameLine(current, next) ? current : next));
      };
      const leave = (event: DragEvent) => {
        // Into an element inside it is no leaving.
        if (!element.contains(event.relatedTarget as Node | null)) {
          setLine(null);
        }
      };
      const drop = async (event: DragEvent) => {
        setLine(null);
        const context = webAudio.getContext();
        if (!(carriesFiles(event) && event.dataTransfer && context)) {
          return;
        }
        event.preventDefault();
        const place = placeOf(session, event);
        const files = [...event.dataTransfer.files];
        const outline = readingOf(
          element,
          lineOf(session, element, place),
          files
        );
        dropped.current += 1;
        const id = dropped.current;
        if (outline) {
          setReadings((current) => [...current, { ...outline, id }]);
        }
        try {
          await layFiles(session, chains, context, files, place, keep);
        } finally {
          setReadings((current) => current.filter((each) => each.id !== id));
        }
      };
      element.addEventListener("dragover", over);
      element.addEventListener("dragleave", leave);
      element.addEventListener("drop", drop);
      return () => {
        element.removeEventListener("dragover", over);
        element.removeEventListener("dragleave", leave);
        element.removeEventListener("drop", drop);
      };
    },
    [chains, keep, session]
  );
  useEffect(() => {
    document.addEventListener("dragover", refuseElsewhere);
    document.addEventListener("drop", refuseElsewhere);
    return () => {
      document.removeEventListener("dragover", refuseElsewhere);
      document.removeEventListener("drop", refuseElsewhere);
    };
  }, []);
  return { dropsOn, line, readings };
}
