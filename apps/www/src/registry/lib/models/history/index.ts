import { createUndoStack, matchesShortcut } from "@ui-sdk/core";
import type { Model, ModelChange, Source } from "../model";

type Snapshot = Record<string, unknown>;

/** One committed change, as the history keeps it. */
export interface HistoryEntry {
  id: string;
  label: string;
  previous: unknown;
  reason: string;
  /** True once `undoSource` took it back. */
  reverted: boolean;
  source: Source;
  value: unknown;
}

/** A model the history can put a value back on: an agent need not reach it. */
type Restorable = Pick<Model, "id" | "label" | "subscribe"> & {
  get: () => unknown;
  set: (value: unknown, origin: { reason: string; source: Source }) => unknown;
};

/** A batch or a join going on: the models as it found them, where its commits begin in the log, and whether one came. */
interface Frame {
  before: Snapshot;
  heard: boolean;
  /** A join: its commits fold into the step just recorded. */
  joins: boolean;
  logged: number;
}

const refused = (result: unknown) =>
  (result as { ok?: unknown } | undefined)?.ok === false;

/**
 * Undo and redo over models, as `createHistory` does over a page's
 * components: each commit is one step (a whole drag, an agent's set), on
 * ui-sdk's `createUndoStack`, and `undoSource("agent")` takes back what one
 * source did and keeps what the others did after it. `batch` makes the
 * commits of several models one step: a time command's clips, markers, meter
 * and loop; `join` folds what follows a commit into the step it made. Each
 * batch and join is a frame on a stack: one refused, at any depth, puts back
 * what it changed and nothing else, and the outermost records the step.
 */
export function createModelHistory(options: { limit?: number } = {}) {
  const models = new Map<string, Restorable>();
  const stops = new Map<string, () => void>();
  const listeners = new Set<() => void>();
  const log: HistoryEntry[] = [];
  const stack = createUndoStack<Snapshot>({}, { limit: options.limit });
  let restoring = false;
  /** The batches and joins going on, the innermost last. */
  const frames: Frame[] = [];

  const snapshot = (): Snapshot =>
    Object.fromEntries([...models].map(([id, model]) => [id, model.get()]));
  const notify = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  /** Puts every model back to `state`, as `origin`, without recording it. */
  const restore = (
    state: Snapshot | undefined,
    origin: { reason: string; source: Source }
  ) => {
    if (!state) {
      return false;
    }
    restoring = true;
    try {
      for (const [id, value] of Object.entries(state)) {
        const model = models.get(id);
        if (model && model.get() !== value) {
          model.set(value, origin);
        }
      }
    } finally {
      restoring = false;
    }
    notify();
    return true;
  };

  const heard = (model: Restorable, change: ModelChange) => {
    if (change.type !== "commit" || restoring) {
      return;
    }
    log.push({
      id: model.id,
      label: model.label,
      previous: change.previous,
      reason: change.reason,
      reverted: false,
      source: change.source,
      value: change.value,
    });
    const open = frames.at(-1);
    if (open) {
      open.heard = true;
      return;
    }
    stack.record(snapshot());
    notify();
  };

  /**
   * Runs `change` in a frame of its own: refused (`ok: false`), what it
   * changed is put back and its commits forgotten; otherwise its commits go
   * to the frame around it, or, outermost, make a step, or join the step just
   * recorded.
   */
  const framed = <T>(change: () => T, joins: boolean): T => {
    const frame: Frame = {
      before: snapshot(),
      heard: false,
      joins,
      logged: log.length,
    };
    frames.push(frame);
    let result: T;
    try {
      result = change();
    } finally {
      frames.pop();
    }
    if (refused(result)) {
      log.splice(frame.logged);
      restore(frame.before, { reason: "cancel", source: "programmatic" });
      return result;
    }
    const outer = frames.at(-1);
    if (outer) {
      outer.heard ||= frame.heard;
    } else if (frame.heard) {
      if (frame.joins) {
        // The step just recorded, recorded again with what followed it.
        stack.undo();
      }
      stack.record(snapshot());
      notify();
    }
    return result;
  };

  return {
    /**
     * Runs `change`, every commit it makes, whatever the model, one step of
     * undo. When it answers `ok: false`, every model is put back as it was
     * and no step is left: a change refused halfway leaves nothing behind,
     * inside another batch too, whose other changes stay.
     */
    batch: <T>(change: () => T): T => framed(change, false),
    /**
     * Runs `change` as what follows the commit just recorded, whatever the
     * model: its commits join that step, so one undo takes back both, as
     * the points a clip's move takes with it. Inside a batch, it is part of
     * the batch's step. When it answers `ok: false`, what it changed is put
     * back, and the step it follows stays.
     */
    join: <T>(change: () => T): T => framed(change, true),
    canRedo: () => stack.canRedo(),
    canUndo: () => stack.canUndo(),
    /** Every commit, oldest first. */
    entries: (): readonly HistoryEntry[] => log,
    redo: (source: Source = "programmatic") =>
      restore(stack.redo(), { reason: "redo", source }),
    /**
     * Puts `to` in place of `from` as the value of the model `id` in every
     * step that holds it, a change of no step of its own: what a model keeps
     * with its value, as the step a script's sound is heard up to, follows it
     * back and forth through undo and redo.
     */
    replace: (id: string, from: unknown, to: unknown) => {
      stack.map((state) =>
        state[id] === from ? { ...state, [id]: to } : state
      );
    },
    /**
     * Puts `update`'s answer in place of each value of the model `id`: in
     * every step, in every commit `entries` lists, and the model's own, a
     * change of no step. The same value gets the same answer. What stands
     * for the same thing in another form, as a sound's samples once they are
     * kept in a file, takes its place back and forth through undo and redo.
     */
    rewrite: (id: string, update: (value: unknown) => unknown) => {
      const answers = new Map<unknown, unknown>();
      const answer = (value: unknown) => {
        if (!answers.has(value)) {
          answers.set(value, update(value));
        }
        return answers.get(value);
      };
      stack.map((state) =>
        id in state && answer(state[id]) !== state[id]
          ? { ...state, [id]: answer(state[id]) }
          : state
      );
      for (const entry of log) {
        if (entry.id === id) {
          entry.previous = answer(entry.previous);
          entry.value = answer(entry.value);
        }
      }
      const model = models.get(id);
      const now = model?.get();
      if (model && answer(now) !== now) {
        restoring = true;
        try {
          model.set(answer(now), { reason: "rewrite", source: "programmatic" });
        } finally {
          restoring = false;
        }
      }
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** Records `model`'s commits from now on; returns how to stop. */
    track: (model: Restorable) => {
      stops.get(model.id)?.();
      models.set(model.id, model);
      const value = model.get();
      stack.map((state) => ({ ...state, [model.id]: value }));
      stops.set(
        model.id,
        model.subscribe((change) => heard(model, change))
      );
      return () => {
        stops.get(model.id)?.();
        stops.delete(model.id);
        models.delete(model.id);
      };
    },
    undo: (source: Source = "programmatic") =>
      restore(stack.undo(), { reason: "undo", source }),
    /** Every value of the model `id` its steps hold, those undo and redo reach, the one it has now among them; once each. */
    values: (id: string): unknown[] => {
      const found = new Set<unknown>();
      stack.map((state) => {
        if (id in state) {
          found.add(state[id]);
        }
        return state;
      });
      return [...found];
    },
    /**
     * Takes back what `of` did: each model it changed goes back to the last
     * value another source gave it, or to where it started. One step, which
     * `undo` takes back in turn.
     */
    undoSource: (of: Source, source: Source = "programmatic") => {
      const target: Snapshot = {};
      for (const [index, entry] of log.entries()) {
        if (entry.source !== of || entry.reverted) {
          continue;
        }
        entry.reverted = true;
        const others = log
          .slice(0, index)
          .concat(log.slice(index + 1))
          .filter(
            (other) =>
              other.id === entry.id && other.source !== of && !other.reverted
          );
        const first = log.find((each) => each.id === entry.id);
        target[entry.id] = others.at(-1)?.value ?? first?.previous;
      }
      if (Object.keys(target).length === 0) {
        return false;
      }
      restore(target, { reason: "undo", source });
      stack.record(snapshot());
      notify();
      return true;
    },
  };
}

export type ModelHistory = ReturnType<typeof createModelHistory>;

/** The keys of undo and redo over the whole page, held down to go on; a text field keeps its own. */
export const historyShortcuts = {
  redo: "mod+shift+z mod+y",
  undo: "mod+z",
} as const;

/** Whether a key is for a field, which keeps its own undo. */
const inField = (target: EventTarget | null) =>
  target instanceof HTMLInputElement
    ? !["checkbox", "radio", "range", "button"].includes(target.type)
    : target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement ||
      (target instanceof HTMLElement && target.isContentEditable);

/** Whether an element is in a modal dialog open in front of `root`, one that closes left out: what is behind it answers no key. */
const behindModal = (target: EventTarget | null, root: Element) => {
  const modal =
    target instanceof Element
      ? target.closest('[aria-modal="true"]:not([inert])')
      : null;
  return modal !== null && !modal.contains(root);
};

/**
 * Undo and redo by their keys anywhere in the page `root` is in
 * (`historyShortcuts`), held down to go on, each with the source `keyboard`; a
 * text field keeps its own, and behind a modal dialog neither is made.
 * `shortcuts` gives them other keys. Returns how to stop.
 */
export function bindHistoryKeys(
  root: Element,
  history: ModelHistory,
  shortcuts: Readonly<
    Record<keyof typeof historyShortcuts, string>
  > = historyShortcuts
) {
  const page = root.ownerDocument;
  const down = (event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      inField(event.target) ||
      behindModal(event.target, root)
    ) {
      return;
    }
    if (matchesShortcut(event, shortcuts.undo) && history.canUndo()) {
      event.preventDefault();
      history.undo("keyboard");
    } else if (matchesShortcut(event, shortcuts.redo) && history.canRedo()) {
      event.preventDefault();
      history.redo("keyboard");
    }
  };
  page.addEventListener("keydown", down);
  return () => page.removeEventListener("keydown", down);
}
