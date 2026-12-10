import { useCallback } from "react";
import { toast } from "sonner";
import type { ArrangementSession } from "@/lib/arrangement-session";
import { decodeAudioChannels } from "@/lib/engine/files";
import { lengthenTo } from "@/lib/models/meter";
import type { AudioSource } from "@/lib/models/sources";
import { webAudio } from "@/lib/web-audio";

/** A file a browser may decode as sound, by its type or its name. */
const AUDIO_NAME = /\.(aac|aiff?|caf|flac|m4a|mp3|mp4|oga|ogg|opus|wav|webm)$/i;
const EXTENSION = /\.[^.]+$/;

const BY_POINTER = { source: "pointer" } as const;

const isAudio = (file: File) =>
  file.type.startsWith("audio/") || AUDIO_NAME.test(file.name);

/** Files are being dragged, as a drop zone accepts them. */
const carriesFiles = (event: DragEvent) =>
  event.dataTransfer?.types.includes("Files") ?? false;

interface Decoded {
  channels: Float32Array[];
  name: string;
}

/** Where a drop lands: the audio track whose lane is under the pointer, and the beat under it on that lane, on the grid. */
function placeOf(session: ArrangementSession, event: DragEvent) {
  const lane = (event.target as Element | null)?.closest<HTMLElement>(
    "[data-track]"
  );
  const track = lane?.getAttribute("data-track") ?? undefined;
  const { drawn, grid } = session.axis.state();
  // A lane runs the whole song from its left edge, scrolled with it.
  const beat = lane
    ? (event.clientX - lane.getBoundingClientRect().left) / drawn
    : 0;
  return {
    at: Math.max(0, Math.round(beat / grid) * grid),
    track:
      track && session.tracks.kindOf(track) === "audio" ? track : undefined,
  };
}

/** The track a sound goes on: the one it was dropped on, or a new audio track named after it. */
function trackFor(
  session: ArrangementSession,
  dropped: string | undefined,
  name: string
): string | undefined {
  if (dropped) {
    return dropped;
  }
  const added = session.tracks.add(name, undefined, BY_POINTER, "audio");
  return added.ok
    ? session.tracks.get()[Number(added.place) - 1]?.id
    : undefined;
}

/** A sound of the project, and its clip from `at` on `track`; what the clip lasts, in beats. */
function placeSound(
  session: ArrangementSession,
  sound: Decoded,
  track: string,
  at: number,
  rate: number
): number {
  const { bpm } = session.transport.state();
  const source: AudioSource = {
    channels: sound.channels,
    id: `sound-${crypto.randomUUID().slice(0, 8)}`,
    kind: "audio",
    name: sound.name,
    rate,
    // Counted at the song's tempo: a second of it is as many beats as a second of the song.
    tempo: bpm,
  };
  const length = ((sound.channels[0]?.length ?? 0) / rate) * (bpm / 60);
  session.sources.add(source, BY_POINTER);
  session.sequence.edit(
    [
      {
        item: {
          lane: track,
          length,
          name: sound.name,
          source: source.id,
          start: at,
        },
        type: "add",
      },
    ],
    BY_POINTER
  );
  lengthenTo(session.meter, at + length, BY_POINTER);
  return length;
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
        return [{ channels, name: file.name.replace(EXTENSION, "") }];
      } catch {
        toast(`${file.name} is a sound this browser cannot read.`);
        return [];
      }
    })
  );
  return decoded.flat();
}

/**
 * Audio files dropped on the arrangement: each decoded on the page's context,
 * a sound of the project, and a clip named after its file. On an audio track
 * they follow each other from the time under the pointer (ARR-005); anywhere
 * else each takes an audio track of its own, from the start when no lane is
 * under the pointer, as on the add-track row (ARR-006). One drop is one step
 * of undo. What it gives is a ref for the element that takes the drops.
 */
export function useFileDrop(session: ArrangementSession) {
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
        const sounds = await decodeAll(context, [...event.dataTransfer.files]);
        let { at } = place;
        session.history.batch(() => {
          for (const sound of sounds) {
            const track = trackFor(session, place.track, sound.name);
            if (track) {
              const length = placeSound(
                session,
                sound,
                track,
                at,
                context.sampleRate
              );
              // On the track dropped on, the next file after this one; on tracks of their own, at the same place.
              at += place.track ? length : 0;
            }
          }
        });
      };
      element.addEventListener("dragover", over);
      element.addEventListener("drop", drop);
      return () => {
        element.removeEventListener("dragover", over);
        element.removeEventListener("drop", drop);
      };
    },
    [session]
  );
}
