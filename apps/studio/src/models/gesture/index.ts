import type { Source } from "@/models/model";

/**
 * A model whose changes a gesture holds as one: a drag's, opened by its first
 * step and ended by the commit a primitive reports at its end.
 */
export interface Gestured {
  /** Opens a gesture: says whether it opened one, `false` when one was open already. */
  begin: (origin?: { reason?: string; source?: Source }) => boolean;
  /** Closes the gesture with no commit, what it changed put back. */
  cancel: () => void;
}

/**
 * One step of a drag a primitive reports, on the models whose gesture its
 * first step opens and its commit ends. A primitive commits a drag only once
 * a step of it was taken: a step refused closes the gesture it opened, so a
 * drag refused from its start leaves none open, and the next change, whoever
 * makes it, is its own commit and its own step of undo. A step refused once
 * a step was taken leaves the gesture to the commit.
 */
export function dragStep<T extends { ok: boolean }>(
  models: Gestured | readonly Gestured[],
  origin: { reason?: string; source?: Source },
  step: () => T
): T {
  const all = "begin" in models ? [models] : models;
  const opened = all.filter((model) => model.begin(origin));
  const done = step();
  if (!done.ok) {
    for (const model of opened) {
      model.cancel();
    }
  }
  return done;
}
