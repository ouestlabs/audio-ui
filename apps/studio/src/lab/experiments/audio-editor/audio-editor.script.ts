import { wordsOfStep } from "@/lib/audio-editor";
import type { Sound } from "@/lib/audio-editor-sound";
import type { SoundStep } from "@/lib/engine/sound";
import type { Model, ModelCallResult, ModelChange } from "@/lib/models/model";

/** A step of the script, as the strip under the sound shows it. */
export interface ScriptStep {
  /** The call as the script writes it. */
  call: string;
  /** Whether it is heard: not turned off, nor after the step shown. */
  heard: boolean;
  /** Its place among the steps of the sound edited. */
  index: number;
  /** What it does, in words. */
  words: string;
}

/** What the strip reads of a sound: its script, and the marks of a step. */
type Pointed = Pick<Sound, "document" | "point">;

/** The steps of the sound edited, in the order they run. The markers have a strip of their own. */
export function stepsOf({ document }: Pick<Sound, "document">): ScriptStep[] {
  const text = document.text();
  const last = document.shown() ?? Number.POSITIVE_INFINITY;
  return document.steps().flatMap((step: SoundStep, index) =>
    step.call.name === "mark"
      ? []
      : [
          {
            call: text.slice(step.place.from, step.place.to),
            heard: step.on && index <= last,
            index,
            words: wordsOfStep(step),
          },
        ]
  );
}

/**
 * The step pointed at, for a person and an agent alike: its marks are over the
 * sound until another is, none is, or the script changes. The script itself is
 * the document's model, whose steps an agent adds, sets, moves and turns off.
 */
export function createStepsModel(sound: Pointed) {
  const { document } = sound;
  /** The step pointed at, and the script and the sound edited it is a step of: written again, the step may be another. */
  let at: { edited: number; index: number; state: unknown } | null = null;
  const pointed = () =>
    at && at.state === document.get() && at.edited === document.edited()
      ? at.index
      : null;
  const listeners = new Set<(change: ModelChange) => void>();
  const point = (index: number | null, source = "agent") => {
    const previous = pointed();
    const marked = sound.point(index);
    at =
      marked && index !== null
        ? { edited: document.edited(), index, state: document.get() }
        : null;
    for (const listener of listeners) {
      listener({
        previous,
        reason: "point",
        source,
        type: "commit",
        value: pointed(),
      });
    }
    return pointed();
  };
  const model: Model = {
    agent: {
      actions: ["point", "clearPoint"],
      call: (action, [index]): ModelCallResult => {
        if (action === "clearPoint") {
          point(null);
          return { ok: true };
        }
        const count = document.steps().length;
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
      component: "script-steps",
      read: () => ({ pointed: pointed(), steps: stepsOf(sound) }),
    },
    id: "steps",
    label: "Steps",
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return { model, point, pointed };
}
