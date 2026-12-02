import { createUndoStack } from "@ui-sdk/core";
import type { WaveformEdit } from "@/components/audio-ui/waveform/core";

/** A time as a script has it: to the microsecond, finer than a sample. */
const time = (seconds: number) => Number(seconds.toFixed(6));

/** What joins two sides of a cut without a click, in seconds. */
const SPLICE = 0.01;

/** A stretch moved, put in or over what is there, or a copy of it. */
function moveOf(
  { copy, over, to: landing }: Extract<WaveformEdit, { type: "move" }>,
  at: number,
  length: number
) {
  const to = time(landing);
  if (over) {
    return copy
      ? `.copy({ at: ${at}, d: ${length} }).paste(${to}).remove({ at: ${time(to + length)}, d: ${length} })`
      : `.move({ at: ${at}, d: ${length}, to: ${to}, xfade: ${SPLICE} })`;
  }
  return copy
    ? `.copy({ at: ${at}, d: ${length} }).paste(${to}, ${SPLICE})`
    : `.cut({ at: ${at}, d: ${length}, xfade: ${SPLICE} }).paste(${to}, ${SPLICE})`;
}

/** An edit asked on the picture, as audio.js makes it. */
function callOf(edit: WaveformEdit) {
  const at = time(edit.range[0]);
  const length = time(edit.range[1] - edit.range[0]);
  if (edit.type === "gain") {
    return `.gain(${edit.db}, { at: ${at}, d: ${length} })`;
  }
  if (edit.type === "gain-line") {
    const { points } = edit;
    return points.length
      ? `.gain({ t: [${points.map((point) => time(point[0])).join(", ")}], v: [${points.map((point) => point[1]).join(", ")}] })`
      : "";
  }
  if (edit.type === "move") {
    return moveOf(edit, at, length);
  }
  return edit.type === "crossfade"
    ? `.crossfade({ at: ${at}, d: ${length} })`
    : `.fade(${edit.edge === "in" ? length : -length}, { at: ${at}, curve: '${edit.curve}' })`;
}

/** The gain line a track has, while nothing was made over it since: an edit after it holds its gains, and a line begins again. */
export function gainLineOf(
  edits: readonly WaveformEdit[],
  track: string | null
) {
  const last = edits.findLast((edit) => edit.track === track);
  return last?.type === "gain-line" ? last.points : [];
}

/** The script of a sound with the edits of `track` made, in the order they were asked. */
export const edited = (
  script: string,
  edits: readonly WaveformEdit[],
  track: string | null
) =>
  script +
  edits
    .filter((edit) => edit.track === track)
    // A line has all its points: the next takes its place.
    .filter(
      (edit, index, all) =>
        edit.type !== "gain-line" || all[index + 1]?.type !== "gain-line"
    )
    .map(callOf)
    .join("");

/** The edits made to the sound, which an undo takes back and a redo makes again. */
export function createEdits() {
  const stack = createUndoStack<readonly WaveformEdit[]>([]);
  let edits: readonly WaveformEdit[] = [];
  const listeners = new Set<() => void>();
  const put = (next: readonly WaveformEdit[] | undefined) => {
    if (next) {
      edits = next;
      for (const listener of listeners) {
        listener();
      }
    }
  };
  return {
    add: (edit: WaveformEdit) => {
      const next = [...edits, edit];
      stack.record(next);
      put(next);
    },
    canRedo: () => stack.canRedo(),
    canUndo: () => stack.canUndo(),
    get: () => edits,
    redo: () => put(stack.redo()),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    undo: () => put(stack.undo()),
  };
}

export type Edits = ReturnType<typeof createEdits>;
