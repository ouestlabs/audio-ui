import { useEffect, useState } from "react";
import type { ArrangementSession } from "@/lib/arrangement-session";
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
import { type AudioSource, framesOf, keptOf } from "@/lib/models/sources";

/** How long after the last edit the project is written: a drag writes once it is let go. */
const WAIT = 500;

const sounds = (session: ArrangementSession) =>
  (session.data().sources ?? []).filter(
    (source): source is AudioSource => source.kind === "audio"
  );

/**
 * Keeps the project in the browser's storage (PRJ-001): once it opens, then
 * half a second after each edit, its document, and the samples of a sound
 * that changed, in a file of their own. `stored` knows the file of each
 * sound's samples the storage already holds. What it says is the engine
 * line's: saved, saving, or why it cannot.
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
    let queue = Promise.resolve();
    /** How many saves were asked for: the last one alone can say all is saved. */
    let asked = 0;
    const save = async () => {
      const writing = asked;
      const kept = sounds(session);
      // Samples not written as they are, once each: sounds may share them. A
      // sound kept in a file is always written already.
      const fresh = new Map(
        kept.flatMap((sound) =>
          sound.channels && !stored.fileOf(sound)
            ? [[sound.channels, { ...sound, channels: sound.channels }]]
            : []
        )
      );
      // One after the other: each is copied whole as it is written.
      await [...fresh.values()].reduce(async (before, sound) => {
        await before;
        const file = stored.nameOf(sound.id);
        await saveSamples(file, sound.channels);
        // What draws a long sound once it opens kept in its file.
        if (keepsInFile(sound.channels.length, framesOf(sound), sound.rate)) {
          await saveLeaves(file, keptOf(sound.channels).leaves);
        }
        stored.hold(sound, file);
      }, Promise.resolve());
      const samples = kept.flatMap((sound) => {
        const path = stored.fileOf(sound);
        return path ? [{ id: sound.id, path }] : [];
      });
      await saveDocument(
        writeProject(session.data(), Number(volume.get()), samples)
      );
      stored.only(new Set(samples.map((sample) => sample.path)));
      await pruneSamples(stored.keeps);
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
      session.transport.tempo.subscribe(committed),
      volume.subscribe(committed),
    ];
    return () => {
      clearTimeout(timer);
      for (const stop of stops) {
        stop();
      }
    };
  }, [session, stored, volume]);
  return said;
}
