import { useEffect, useState } from "react";
import type { ArrangementSession } from "@/lib/arrangement-session";
import { namesOf } from "@/lib/clip-editor";
import { writeProject } from "@/lib/daw/project-file";
import {
  canStore,
  keepsInFile,
  pruneSamples,
  type StoredSounds,
  saveDocument,
  saveLeaves,
  saveSamples,
} from "@/lib/daw/storage";
import type { ModelChange } from "@/lib/models/model";
import type { Parameter } from "@/lib/models/parameter";
import {
  type AudioSource,
  framesOf,
  type KeptSound,
  keptOf,
} from "@/lib/models/sources";

/** How long after the last edit the project is written: a drag writes once it is let go. */
const WAIT = 500;

/** The saves of the page, one after the other: the first of a project waits for the last of the one before it. */
let queue = Promise.resolve();

const sounds = (session: ArrangementSession) =>
  (session.data().sources ?? []).filter(
    (source): source is AudioSource => source.kind === "audio"
  );

/**
 * Keeps the project in the browser's storage (PRJ-001): once it opens, then
 * half a second after each edit, its document, and the samples of a sound
 * that changed, in a file of their own, those an undo can bring back too, and
 * the first sound of each sound edited, by the name its edits open it with. A
 * long sound written is kept in its file from then on, its samples let go.
 * A save under way stops where it is once another project takes this one's
 * place: the storage is that one's.
 * `stored` knows the file of each sound's samples the storage already holds.
 * What it says is the engine line's: saved, saving, or why it cannot.
 */
export function useAutosave(
  session: ArrangementSession,
  volume: Parameter,
  stored: StoredSounds
): string {
  const [said, setSaid] = useState(
    canStore() ? "Saved" : "Not saved: this browser keeps no files for the page"
  );
  useEffect(() => {
    if (!canStore()) {
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    /** Aborted once another project has taken this one's place. */
    const place = new AbortController();
    /** How many saves were asked for: the last one alone can say all is saved. */
    let asked = 0;
    /** What is known of the samples of each long sound written, made as they were. */
    const written = new WeakMap<readonly Float32Array[], KeptSound>();
    /**
     * Lets go of the samples of each long sound written to its file, a take
     * or an edit, now and in every step of undo: it is read from its file
     * from then on (CLP-025). Not while the transport plays: what plays a
     * sound goes on with it.
     */
    const letGo = () => {
      const { counting, playing } = session.transport.state();
      if (counting || playing) {
        return;
      }
      const done = new Set<readonly Float32Array[]>();
      for (const sound of session.soundsHeld()) {
        const { channels } = sound;
        const file = channels && stored.fileOf(sound);
        if (
          !(channels && file) ||
          done.has(channels) ||
          !keepsInFile(channels.length, framesOf(sound), sound.rate)
        ) {
          continue;
        }
        done.add(channels);
        const kept = written.get(channels) ?? keptOf(channels);
        stored.hold({ kept }, file);
        session.keep(channels, kept);
      }
    };
    const save = async () => {
      place.signal.throwIfAborted();
      const writing = asked;
      const current = sounds(session);
      // What an undo or a redo can bring back is kept too.
      const held = session.soundsHeld();
      // Samples not written as they are, once each: sounds may share them. A
      // sound kept in a file is always written already.
      const fresh = new Map(
        held.flatMap((sound) =>
          sound.channels && !stored.fileOf(sound)
            ? [[sound.channels, { ...sound, channels: sound.channels }]]
            : []
        )
      );
      // One after the other, so one piece at a time is copied to be written.
      await [...fresh.values()].reduce(async (before, sound) => {
        await before;
        place.signal.throwIfAborted();
        const file = stored.nameOf(sound.id);
        await saveSamples(file, sound.channels);
        // What draws a long sound once it is kept in its file.
        if (keepsInFile(sound.channels.length, framesOf(sound), sound.rate)) {
          const kept = keptOf(sound.channels);
          written.set(sound.channels, kept);
          await saveLeaves(file, kept.leaves);
        }
        stored.hold(sound, file);
      }, Promise.resolve());
      // The first sounds the edits open by name, once each: most are samples of a sound written already.
      await Object.entries(session.editor.names).reduce(
        async (before, [name, { channels, sampleRate }]) => {
          await before;
          place.signal.throwIfAborted();
          if (stored.namedOf(name)) {
            return;
          }
          let path = stored.fileOf({ channels });
          if (!path) {
            path = stored.nameOf(name);
            await saveSamples(path, channels);
          }
          stored.holdName({
            channels: channels.length,
            frames: channels[0]?.length ?? 0,
            name,
            path,
            rate: sampleRate,
          });
        },
        Promise.resolve()
      );
      place.signal.throwIfAborted();
      // The document as it is now: an edit made while the files were written is in it, with the first sound it opens.
      const data = session.data();
      const opened = new Set(
        (data.sources ?? []).flatMap((source) =>
          source.kind === "audio" ? namesOf(source) : []
        )
      );
      const samples = current.flatMap((sound) => {
        const path = stored.fileOf(sound);
        return path ? [{ id: sound.id, path }] : [];
      });
      await saveDocument(
        writeProject(
          data,
          Number(volume.get()),
          samples,
          stored.named().filter((saved) => opened.has(saved.name))
        )
      );
      place.signal.throwIfAborted();
      // A first sound stays while the page is open: an undo can bring back an edit over it.
      stored.only(
        new Set([
          ...held.flatMap((sound) => stored.fileOf(sound) ?? []),
          ...stored.named().map((saved) => saved.path),
        ])
      );
      await pruneSamples((file) => place.signal.aborted || stored.keeps(file));
      letGo();
      session.editor.letGo();
      // A change made meanwhile waits for its own save.
      if (writing === asked) {
        setSaid("Saved");
      }
    };
    const schedule = () => {
      asked += 1;
      setSaid("Saving…");
      clearTimeout(timer);
      timer = setTimeout(() => {
        queue = queue
          .then(save)
          .catch((error: unknown) =>
            setSaid(
              `Not saved: ${error instanceof Error ? error.message : String(error)}`
            )
          );
      }, WAIT);
    };
    const committed = (change: ModelChange) => {
      if (change.type === "commit") {
        schedule();
      }
    };
    // A project opened from elsewhere, or new, is kept at once.
    schedule();
    const stops = [
      session.history.subscribe(schedule),
      // What was written while it played is let go once it stops.
      session.transport.subscribe(letGo),
      session.transport.tempo.subscribe(committed),
      volume.subscribe(committed),
    ];
    return () => {
      place.abort();
      clearTimeout(timer);
      for (const stop of stops) {
        stop();
      }
    };
  }, [session, stored, volume]);
  return said;
}
