import type { ModelChange, Source } from "../model";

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

/**
 * A change a view reports to the models it shows: a step of their gesture, as
 * `dragStep` takes it, or the gesture given up (reason `"cancel"`: Escape, a
 * pointercancel, the view gone in the middle of a drag), the models back as
 * they were at its start with no commit. Says whether the view keeps what it
 * shows: `false` when the guard refused the step.
 */
export function viewStep(
  models: Gestured | readonly Gestured[],
  origin: { reason?: string; source?: Source },
  step: () => { ok: boolean }
): boolean {
  if (origin.reason === "cancel") {
    for (const model of "begin" in models ? [models] : models) {
      model.cancel();
    }
    return true;
  }
  return dragStep(models, origin, step).ok;
}

/** A model whose gesture is closed with a commit as well: the tracks, a track's chains, a parameter. */
export interface Holdable extends Gestured {
  /** Closes the gesture with one commit of what it changed. */
  end: () => void;
}

/**
 * The gesture of a model carried to the one its changes are written to, such
 * as a channel's volume to the tracks: opened by the gesture's first change,
 * closed by its commit or by its last change when it ends where it began, and
 * put back with no commit when it is given up. Several models may share one, as
 * the points of an envelope do.
 */
export function createRelay(to: Holdable) {
  let open = false;
  const close = (how: "cancel" | "end") => {
    if (open) {
      open = false;
      to[how]();
    }
  };
  return {
    /** Carries a change the model told: `write` writes it, as its origin. */
    change: (
      change: ModelChange,
      write: (origin: { reason: string; source: Source }) => void
    ) => {
      if (change.type === "commit") {
        close("end");
        return;
      }
      if (change.reason === "cancel" && open) {
        close("cancel");
        return;
      }
      const origin = { reason: change.reason, source: change.source };
      if (change.gesture && !open) {
        open = to.begin(origin);
      }
      write(origin);
      if (!change.gesture) {
        close("end");
      }
    },
    /** Closes the gesture going on with what it changed. */
    stop: () => close("end"),
  };
}

/** A run of the wheel ends this long after its last notch, in ms: a control that commits its own run has by then. */
const WHEEL_RUN_MS = 400;

/**
 * What the user holds: nothing, a pointer, a key or the wheel that changed
 * nothing yet (`held`), or one that turns the model, whose gesture is open
 * (`turning`).
 */
type Holding =
  | { by: "keyboard" | "pointer" | "wheel"; kind: "held" | "turning" }
  | { kind: "free" };

/** One turn of a control as one gesture of a model: `createHold`. */
export interface Hold {
  /** Makes a change: of the turn going on when something is held, else a step of its own. */
  change: <T extends { ok: boolean }>(step: () => T) => T;
  /** Follows what a page's user holds, until the function returned is called. */
  watch: (view?: EventTarget) => () => void;
}

/**
 * The turn of a control that says what it changes and never when it is let
 * go, such as a device's panel: what changes while a pointer or a key is
 * held, or during a run of the wheel, is one gesture of the model, so one
 * commit and one step of undo. Escape during a drag, a pointercancel or the
 * window left gives it up: the model back as it was, with no commit.
 */
export function createHold(model: Holdable): Hold {
  let holding: Holding = { kind: "free" };
  const pointers = new Set<number>();
  /** How the turn ends, and when: after what the control itself does of the same event. */
  let ending:
    | { how: "cancel" | "end"; timer: ReturnType<typeof setTimeout> }
    | undefined;

  const finish = () => {
    clearTimeout(ending?.timer);
    const how = ending?.how ?? "end";
    ending = undefined;
    const { kind } = holding;
    holding =
      pointers.size > 0 ? { by: "pointer", kind: "held" } : { kind: "free" };
    if (kind === "turning") {
      model[how]();
    }
  };
  const finishIn = (how: "cancel" | "end", ms = 0) => {
    // A turn given up stays so, whatever is let go after.
    if (ending?.how === "cancel") {
      return;
    }
    clearTimeout(ending?.timer);
    ending = { how, timer: setTimeout(finish, ms) };
  };
  const letGo = (event: Event, how: "cancel" | "end") => {
    if (
      pointers.delete((event as PointerEvent).pointerId) &&
      pointers.size === 0
    ) {
      finishIn(how);
    }
  };

  const listeners: Record<string, (event: Event) => void> = {
    blur: ({ currentTarget, target }) => {
      // A control's own, heard on its way: the focus moves as another is pressed.
      if (target !== currentTarget) {
        return;
      }
      if (pointers.size > 0) {
        pointers.clear();
        finishIn("cancel");
      } else {
        finish();
      }
    },
    keydown: (event) => {
      const { key, repeat } = event as KeyboardEvent;
      if (pointers.size > 0) {
        if (key === "Escape") {
          finishIn("cancel");
        }
      } else if (!repeat) {
        finish();
        holding = { by: "keyboard", kind: "held" };
      }
    },
    keyup: () => {
      if (holding.kind !== "free" && holding.by === "keyboard") {
        finishIn("end");
      }
    },
    pointercancel: (event) => letGo(event, "cancel"),
    pointerdown: (event) => {
      const { pointerId } = event as PointerEvent;
      // The same pointer again: the page never saw it let go.
      pointers.delete(pointerId);
      if (pointers.size === 0) {
        finish();
        holding = { by: "pointer", kind: "held" };
      }
      pointers.add(pointerId);
    },
    pointermove: (event) => {
      const { buttons, pointerType } = event as PointerEvent;
      if (pointerType === "mouse" && buttons === 0) {
        letGo(event, "end");
      }
    },
    pointerup: (event) => letGo(event, "end"),
    wheel: () => {
      if (pointers.size > 0) {
        return;
      }
      if (holding.kind === "free" || holding.by !== "wheel") {
        finish();
        holding = { by: "wheel", kind: "held" };
      }
      finishIn("end", WHEEL_RUN_MS);
    },
  };

  return {
    change: (step) => {
      if (holding.kind !== "held") {
        return step();
      }
      const { by } = holding;
      const opened = model.begin({ reason: "drag", source: by });
      if (opened) {
        holding = { by, kind: "turning" };
      }
      const done = step();
      if (opened && !done.ok) {
        holding = { by, kind: "held" };
        model.cancel();
      }
      return done;
    },
    watch: (view = window) => {
      const heard = { capture: true, passive: true };
      for (const [type, listener] of Object.entries(listeners)) {
        view.addEventListener(type, listener, heard);
      }
      return () => {
        for (const [type, listener] of Object.entries(listeners)) {
          view.removeEventListener(type, listener, heard);
        }
        // Its control is gone: a drag is given up, as the control gives it up.
        if (pointers.size > 0) {
          pointers.clear();
          finishIn("cancel");
        }
        finish();
      };
    },
  };
}
