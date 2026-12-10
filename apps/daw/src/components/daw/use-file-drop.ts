import { useCallback } from "react";
import { toast } from "sonner";
import type { ArrangementSession } from "@/lib/arrangement-session";
import { addTrack, type Decoded, layScores, laySound } from "@/lib/daw/lay";
import { isScoreFile, readScore, type Score, stemOf } from "@/lib/daw/scores";
import { decodeAudioChannels } from "@/lib/engine/files";
import type { DeviceChains } from "@/lib/models/chain";
import type { TrackKind } from "@/lib/models/sources";
import { webAudio } from "@/lib/web-audio";

/** A file a browser may decode as sound, by its type or its name. */
const AUDIO_NAME = /\.(aac|aiff?|caf|flac|m4a|mp3|mp4|oga|ogg|opus|wav|webm)$/i;

const isAudio = (file: File) =>
  file.type.startsWith("audio/") || AUDIO_NAME.test(file.name);

/** Files are being dragged, as a drop zone accepts them. */
const carriesFiles = (event: DragEvent) =>
  event.dataTransfer?.types.includes("Files") ?? false;

/** Where a drop lands: the track whose lane is under the pointer and its kind, and the beat under it on that lane, on the grid. */
function placeOf(
  session: ArrangementSession,
  event: DragEvent
): { at: number; kind?: TrackKind; track?: string } {
  const lane = (event.target as Element | null)?.closest<HTMLElement>(
    "[data-track]"
  );
  const track = lane?.getAttribute("data-track") ?? undefined;
  if (!(lane && track)) {
    return { at: 0 };
  }
  const { drawn, grid } = session.axis.state();
  // A lane runs the whole song from its left edge, scrolled with it.
  const beat = (event.clientX - lane.getBoundingClientRect().left) / drawn;
  return {
    at: Math.max(0, Math.round(beat / grid) * grid),
    kind: session.tracks.kindOf(track),
    track,
  };
}

/** The files a browser reads as sound, decoded; the others said, and left out. */
async function decodeAll(
  context: BaseAudioContext,
  files: readonly File[]
): Promise<Decoded[]> {
  const refused = files.filter((file) => !isAudio(file));
  if (refused.length > 0) {
    toast(`Not a sound: ${refused.map((file) => file.name).join(", ")}.`);
  }
  const decoded = await Promise.all(
    files.filter(isAudio).map(async (file) => {
      try {
        const channels = await decodeAudioChannels(
          context,
          await file.arrayBuffer()
        );
        return [{ channels, name: stemOf(file.name) }];
      } catch {
        toast(`${file.name} is a sound this browser cannot read.`);
        return [];
      }
    })
  );
  return decoded.flat();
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
  sounds: readonly Decoded[],
  place: ReturnType<typeof placeOf>,
  rate: number
) {
  const onto = place.kind === "audio" ? place.track : undefined;
  let { at } = place;
  for (const sound of sounds) {
    const track = onto ?? addTrack(session, sound.name, "audio");
    if (track) {
      const length = laySound(session, sound, track, at, rate);
      // On the track dropped on, the next file after this one; on tracks of their own, at the same place.
      at += onto ? length : 0;
    }
  }
}

/**
 * Files dropped on the arrangement, one step of undo. A sound is decoded on
 * the page's context, a sound of the project and a clip named after its
 * file: on an audio track they follow each other from the time under the
 * pointer (ARR-005); anywhere else each takes an audio track of its own,
 * from the start when no lane is under the pointer, as on the add-track row
 * (ARR-006). A MIDI file or a MusicXML score is read as parts and laid as
 * `layScores` does (MID-008): on a MIDI track, a clip of each, else a MIDI
 * track for each part; an audio track takes none. What it gives is a ref
 * for the element that takes the drops.
 */
export function useFileDrop(session: ArrangementSession, chains: DeviceChains) {
  return useCallback(
    (element: HTMLElement | null) => {
      if (!element) {
        return;
      }
      const over = (event: DragEvent) => {
        if (carriesFiles(event) && event.dataTransfer) {
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
        }
      };
      const drop = async (event: DragEvent) => {
        const context = webAudio.getContext();
        if (!(carriesFiles(event) && event.dataTransfer && context)) {
          return;
        }
        event.preventDefault();
        const place = placeOf(session, event);
        const files = [...event.dataTransfer.files];
        const scoreFiles = files.filter(isScoreFile);
        if (scoreFiles.length > 0 && place.kind === "audio") {
          toast("A MIDI file or a score goes on a MIDI track.");
        }
        const [sounds, scores] = await Promise.all([
          decodeAll(
            context,
            files.filter((file) => !isScoreFile(file))
          ),
          place.kind === "audio" ? [] : readScores(scoreFiles),
        ]);
        session.history.batch(() => {
          laySounds(session, sounds, place, context.sampleRate);
          layScores(session, chains, scores, {
            at: place.at,
            track: place.kind === "midi" ? place.track : undefined,
          });
        });
      };
      element.addEventListener("dragover", over);
      element.addEventListener("drop", drop);
      return () => {
        element.removeEventListener("dragover", over);
        element.removeEventListener("drop", drop);
      };
    },
    [chains, session]
  );
}
