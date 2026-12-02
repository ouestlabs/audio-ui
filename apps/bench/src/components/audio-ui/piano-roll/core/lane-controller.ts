import { bindDrag, type ChangeOptions } from "@ui-sdk/core";
import { clamp } from "@ui-sdk/core/number";

type ChangeEventDetails<Reason extends string, E extends Event> = Required<
  ChangeOptions<Reason>
> & { event: E };
type CommitEventDetails<Reason extends string, E extends Event> = Required<
  ChangeOptions<Reason>
> & { event: E };

/** What `onHeightChange` receives with each resize of a lane: the reason (`"drag"`, `"keyboard"`, `"input-change"` or `"double-click"`), the event, and `cancel()` to refuse it. */
export type LaneHeightChangeEventDetails =
  | ChangeEventDetails<"drag", PointerEvent>
  | ChangeEventDetails<"keyboard", KeyboardEvent>
  | ChangeEventDetails<"input-change", Event>
  | ChangeEventDetails<"double-click", MouseEvent>;
/** What `onHeightCommitted` receives once a resize ends: the reason and the event behind it. */
export type LaneHeightCommitEventDetails =
  | CommitEventDetails<"drag", PointerEvent>
  | CommitEventDetails<"keyboard", KeyboardEvent>
  | CommitEventDetails<"input-change", Event>
  | CommitEventDetails<"double-click", MouseEvent>;

/** The options of `createLaneController`: the height its parent holds, its bounds and steps, how to measure it, and the callbacks. */
export interface LaneOptions {
  /** The height in px, or `undefined` for the lane to take its natural height. */
  height?: number;
  largeStep: number;
  max: number;
  /** Measures the lane as drawn: what a lane without a height is, while it is resized. */
  measure: () => number;
  min: number;
  onHeightChange?: (
    height: number | undefined,
    details: LaneHeightChangeEventDetails
  ) => boolean | undefined;
  onHeightCommitted?: (
    height: number | undefined,
    details: LaneHeightCommitEventDetails
  ) => void;
  step: number;
}

/** What a view draws a lane's resize handle from: whether a resize is under way. */
export interface LaneSnapshot {
  /** Whether a pointer is resizing the lane. */
  resizing: boolean;
}

/** What `createLaneController` returns: the snapshot to draw from, and the presses, keys, typed values and reset that ask for a height. */
export interface LaneController {
  getSnapshot: () => LaneSnapshot;
  /** Handles a key on the handle's input: the arrows move by a step (Up is taller, as dragging up is), Page keys by a large one, Home and End go to the limits. Returns `true` when the handle takes the key. */
  keyDown: (event: KeyboardEvent) => boolean;
  /** Starts a drag from `handle`: the height moves with the pointer, measured from where it was taken. */
  press: (event: PointerEvent, handle: Element) => void;
  /** Gives the height up, so the lane takes its natural height again. */
  reset: (event: MouseEvent) => void;
  /** Asks for a new height: a drag, a key or an input. Returns `true` when the height is applied. */
  resize: (height: number, details: LaneHeightChangeEventDetails) => boolean;
  setOptions: (options: LaneOptions) => void;
  subscribe: (listener: () => void) => () => void;
  /** Sets the height from an input, committing it when it applies. */
  typeAt: (value: number, event: Event) => void;
}

/**
 * A velocity lane's height, with no view attached: what a drag, a key, an input or a
 * double click asks of it. The lane holds no height of its own: the parent
 * sets it, and the controller reports each request.
 */
export function createLaneController(initial: LaneOptions): LaneController {
  let options = initial;
  let stop: (() => void) | undefined;
  let resizing = false;
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  /** What the lane is now: the height it was given, or what it measures. */
  const current = () => options.height ?? options.measure();

  let snapshot: LaneSnapshot | null = null;
  const getSnapshot = (): LaneSnapshot => {
    if (snapshot?.resizing === resizing) {
      return snapshot;
    }
    snapshot = { resizing };
    return snapshot;
  };

  const resize: LaneController["resize"] = (height, details) => {
    const clamped = clamp(height, options.min, options.max);
    if (clamped === options.height) {
      return false;
    }
    return options.onHeightChange?.(clamped, details) !== false;
  };

  const commit = (
    height: number | undefined,
    details: LaneHeightCommitEventDetails
  ) => {
    options.onHeightCommitted?.(height, details);
  };

  const reset: LaneController["reset"] = (event) => {
    if (options.height === undefined) {
      return;
    }
    const details = {
      event,
      reason: "double-click",
    } as LaneHeightChangeEventDetails;
    if (options.onHeightChange?.(undefined, details) !== false) {
      commit(undefined, {
        event,
        reason: "double-click",
      } as LaneHeightCommitEventDetails);
    }
  };

  /** Asks for `to` from a key or an input, committing it when it applies. */
  const setHeight = (
    to: number,
    reason: "input-change" | "keyboard",
    event: Event
  ) => {
    const details = { event, reason } as LaneHeightChangeEventDetails;
    if (resize(to, details)) {
      commit(clamp(to, options.min, options.max), {
        event,
        reason,
      } as LaneHeightCommitEventDetails);
    }
  };

  const press: LaneController["press"] = (event, handle) => {
    if (event.button !== 0) {
      return;
    }
    stop?.();
    const from = current();
    const started: { changed: boolean; latest: number; startY: number } = {
      changed: false,
      latest: from,
      startY: event.clientY,
    };
    resizing = true;
    notify();
    stop = bindDrag(handle as HTMLElement, event, {
      onEnd: (end) => {
        resizing = false;
        notify();
        if (started.changed) {
          commit(started.latest, {
            event: end,
            reason: "drag",
          } as LaneHeightCommitEventDetails);
        }
      },
      onMove: ({ event: move }) => {
        const next = from + started.startY - move.clientY;
        const details = {
          event: move,
          reason: "drag",
        } as LaneHeightChangeEventDetails;
        if (resize(next, details)) {
          started.changed = true;
          started.latest = clamp(next, options.min, options.max);
        }
      },
    });
  };

  const keyDown: LaneController["keyDown"] = (event) => {
    const now = current();
    const targets: Record<string, number> = {
      ArrowDown: now - options.step,
      ArrowLeft: now - options.step,
      ArrowRight: now + options.step,
      ArrowUp: now + options.step,
      End: options.max,
      Home: options.min,
      PageDown: now - options.largeStep,
      PageUp: now + options.largeStep,
    };
    const to = targets[event.key];
    if (to === undefined) {
      return false;
    }
    setHeight(to, "keyboard", event);
    return true;
  };

  return {
    getSnapshot,
    keyDown,
    press,
    reset,
    resize,
    setOptions: (next) => {
      options = next;
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    typeAt: (value, event) => setHeight(value, "input-change", event),
  };
}
