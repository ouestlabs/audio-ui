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

/** A model the history can put a value back on: an agent need not reach it. */
type Restorable = Pick<Model, "id" | "label" | "subscribe"> & {
  get: () => unknown;
  set: (value: unknown, origin: { reason: string; source: Source }) => unknown;
};

/**
 * Undo and redo over models, as `createHistory` does over a page's
 * components: each commit is one step (a whole drag, an agent's set), on
 * ui-sdk's `createUndoStack`, and `undoSource("agent")` takes back what one
 * source did and keeps what the others did after it. `batch` makes the
 * commits of several models one step: a time command's clips, markers, meter
 * and loop; `join` folds what follows a commit into the step it made.
 */
export function createModelHistory(options: { limit?: number } = {}) {
  const models = new Map<string, Restorable>();
  const stops = new Map<string, () => void>();
  const listeners = new Set<() => void>();
  const log: HistoryEntry[] = [];
  const stack = createUndoStack<Snapshot>({}, { limit: options.limit });
  let restoring = false;
  /** How many batches are open, and whether one heard a commit. */
  let batching = 0;
  let held = false;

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
    if (batching > 0) {
      held = true;
      return;
    }
    stack.record(snapshot());
    notify();
  };

  return {
    /**
     * Runs `change`, every commit it makes, whatever the model, one step of
     * undo. When it answers `ok: false`, every model is put back as it was
     * and no step is left: a change refused halfway leaves nothing behind.
     */
    batch: <T>(change: () => T): T => {
      const before = batching === 0 ? snapshot() : undefined;
      const logged = log.length;
      batching += 1;
      let result: T;
      try {
        result = change();
      } finally {
        batching -= 1;
      }
      if (batching > 0) {
        return result;
      }
      const recorded = held;
      held = false;
      if ((result as { ok?: unknown } | undefined)?.ok === false) {
        log.splice(logged);
        restore(before, { reason: "cancel", source: "programmatic" });
      } else if (recorded) {
        stack.record(snapshot());
        notify();
      }
      return result;
    },
    /**
     * Runs `change` as what follows the commit just recorded, whatever the
     * model: its commits join that step, so one undo takes back both, as
     * the points a clip's move takes with it. Inside a batch, it is part of
     * the batch's step.
     */
    join: <T>(change: () => T): T => {
      batching += 1;
      let result: T;
      try {
        result = change();
      } finally {
        batching -= 1;
      }
      if (batching > 0) {
        return result;
      }
      const recorded = held;
      held = false;
      if (recorded) {
        // The step just recorded, recorded again with what followed it.
        stack.undo();
        stack.record(snapshot());
        notify();
      }
      return result;
    },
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
