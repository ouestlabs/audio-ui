import { formatTime } from "@/components/audio-ui/waveform/core";
import { describeEdit } from "@/components/audio-ui/waveform/core/edits";
import { stepOf } from "@/lab/experiments/audio-editor/audio-editor.edits";
import type { Sound } from "@/lab/experiments/audio-editor/audio-editor.sound";
import type { Model, ModelCallResult, ModelChange } from "@/models/model";

/** A step of the script: the call audio.js makes, and what it does in words. */
export interface ScriptStep {
  call: string;
  /** Its own while it is made, whatever comes before it. */
  id: number;
  words: string;
}

const ids = new WeakMap<object, number>();
let lastId = 0;
const idOf = (edit: object) => {
  const known = ids.get(edit);
  if (known !== undefined) {
    return known;
  }
  lastId += 1;
  ids.set(edit, lastId);
  return lastId;
};

/** The steps of the script, in the order they were made. */
export const stepsOf = (sound: Pick<Sound, "edits">): ScriptStep[] =>
  sound.edits.get().map((edit) => ({
    call: stepOf(edit),
    id: idOf(edit),
    words: describeEdit(edit, (seconds) => formatTime(seconds, 0.01)),
  }));

/**
 * The script of the edits as an agent reads it, beside the waveform: its
 * steps, and the one pointed at, whose marks are over the sound as a person
 * pointing at it sees them.
 */
export function createScriptModel(sound: Pick<Sound, "edits" | "point">) {
  let pointed: number | null = null;
  const listeners = new Set<(change: ModelChange) => void>();
  const point = (index: number | null, source = "agent") => {
    const previous = pointed;
    pointed = index !== null && sound.point(index) ? index : null;
    if (index === null) {
      sound.point(null);
    }
    for (const listener of listeners) {
      listener({
        previous,
        reason: "point",
        source,
        type: "commit",
        value: pointed,
      });
    }
    return pointed;
  };
  // Made again or taken back, the step pointed at is another.
  sound.edits.subscribe(() => {
    pointed = null;
  });
  const model: Model = {
    agent: {
      actions: ["point", "clearPoint"],
      call: (action, [index]): ModelCallResult => {
        if (action === "clearPoint") {
          point(null);
          return { ok: true };
        }
        const count = sound.edits.get().length;
        if (
          action !== "point" ||
          !Number.isInteger(index) ||
          (index as number) < 0 ||
          (index as number) >= count
        ) {
          return {
            error: count
              ? `A step is from 0 to ${count - 1}.`
              : "The script has no step: make an edit first.",
            ok: false,
          };
        }
        return { ok: true, pointed: point(index as number) };
      },
      component: "script",
      read: () => ({ pointed, steps: stepsOf(sound) }),
    },
    id: "script",
    label: "Script",
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return { model, point, pointed: () => pointed };
}
