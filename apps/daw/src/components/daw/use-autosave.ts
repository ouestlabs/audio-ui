import { useEffect, useState } from "react";
import type { ArrangementSession } from "@/lib/arrangement-session";
import { writeProject } from "@/lib/daw/project-file";
import {
  canStore,
  pruneSamples,
  saveDocument,
  saveSamples,
} from "@/lib/daw/storage";
import type { ModelChange } from "@/lib/models/model";
import type { Parameter } from "@/lib/models/parameter";
import type { AudioSource } from "@/lib/models/sources";

/** How long after the last edit the project is written: a drag writes once it is let go. */
const WAIT = 500;

const sounds = (session: ArrangementSession) =>
  (session.data().sources ?? []).filter(
    (source): source is AudioSource => source.kind === "audio"
  );

/**
 * Keeps the project in the browser's storage (PRJ-001): once it opens, then
 * half a second after each edit, its document, and the samples of a sound
 * that changed. `stored` are the sounds whose samples the storage already
 * holds as they are. What it says is the engine line's: saved, saving, or why
 * it cannot.
 */
export function useAutosave(
  session: ArrangementSession,
  volume: Parameter,
  stored: readonly string[]
): string {
  const [said, setSaid] = useState(
    canStore() ? "Saved" : "Not saved: this browser keeps no files for the page"
  );
  useEffect(() => {
    if (!canStore()) {
      return;
    }
    // The samples kept, by sound: written again only once they change.
    const written = new Map<string, readonly Float32Array[]>(
      sounds(session)
        .filter((sound) => stored.includes(sound.id))
        .map((sound) => [sound.id, sound.channels])
    );
    let timer: ReturnType<typeof setTimeout> | undefined;
    let queue = Promise.resolve();
    /** How many saves were asked for: the last one alone can say all is saved. */
    let asked = 0;
    const save = async () => {
      const writing = asked;
      const kept = sounds(session);
      const changed = kept.filter(
        (sound) => written.get(sound.id) !== sound.channels
      );
      await Promise.all(
        changed.map((sound) => saveSamples(sound.id, sound.channels))
      );
      for (const sound of changed) {
        written.set(sound.id, sound.channels);
      }
      await saveDocument(writeProject(session.data(), Number(volume.get())));
      await pruneSamples(new Set(kept.map((sound) => sound.id)));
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
