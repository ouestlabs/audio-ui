import { createUndoStack } from "@ui-sdk/core";
import type { Model, ModelChange, Source } from "@/models/model";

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

/** A model the history can put a value back on. */
type Restorable = Model & {
  get: () => unknown;
  set: (value: unknown, origin: { reason: string; source: Source }) => unknown;
};

/**
 * Undo and redo over models, as `createHistory` does over a page's
 * components: each commit is one step (a whole drag, an agent's set), on
 * ui-sdk's `createUndoStack`, and `undoSource("agent")` takes back what one
 * source did and keeps what the others did after it.
 */
export function createModelHistory(options: { limit?: number } = {}) {
  const models = new Map<string, Restorable>();
  const stops = new Map<string, () => void>();
  const listeners = new Set<() => void>();
  const log: HistoryEntry[] = [];
  const stack = createUndoStack<Snapshot>({}, { limit: options.limit });
  let restoring = false;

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
    stack.record(snapshot());
    notify();
  };

  return {
    canRedo: () => stack.canRedo(),
    canUndo: () => stack.canUndo(),
    /** Every commit, oldest first. */
    entries: (): readonly HistoryEntry[] => log,
    redo: (source: Source = "programmatic") =>
      restore(stack.redo(), { reason: "redo", source }),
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
