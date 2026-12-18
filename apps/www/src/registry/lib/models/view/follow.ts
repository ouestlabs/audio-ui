import type { ModelCallResult, ModelChange, Source } from "../model";
import type { ChangeOrigin } from "../parameter";
import type { View } from ".";

/** Whether the view follows the playhead, and whether it waits for playback to start or stop to follow it again. */
export interface FollowState {
  on: boolean;
  /** A scroll by hand or an edit made while it followed: it waits for playback to start or stop. */
  paused: boolean;
}

/** The view following the playhead: a switch an agent reads and turns too. */
export interface Follow {
  readonly agent: {
    readonly actions: readonly string[];
    call: (
      action: string,
      args: unknown[],
      origin: { reason: string; source: Source }
    ) => ModelCallResult;
    readonly component: string;
    read: () => Record<string, unknown>;
  };
  /** Stops following and listening. */
  dispose: () => void;
  get: () => FollowState;
  readonly id: string;
  readonly label: string;
  /** Follows the playhead (`true`) or not; none given, the other way round. */
  set: (on?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
}

/** What can be edited while it follows: an edit made by hand pauses it. */
interface Edited {
  subscribe: (listener: (change: ModelChange) => void) => () => void;
}

/**
 * The view following the playhead (TRN-014), with no DOM: while it is on and
 * the transport plays, each frame the playhead leaves the window shown, the
 * window turns to put it near its start, as long as it was. A scroll by hand
 * (the view's `"user"` changes) or an edit by hand of what `edited` holds
 * pauses it, and it follows again once playback starts or stops.
 */
export function createFollow(options: {
  /** What an edit of pauses it: the clips, the automation. */
  edited?: readonly Edited[];
  /** Runs `step` on the next frame; returns how to cancel it. @default requestAnimationFrame */
  frame?: (step: () => void) => () => void;
  id?: string;
  label?: string;
  /** Whether it follows at first. @default false */
  on?: boolean;
  transport: {
    beat: () => number;
    state: () => { playing: boolean };
    subscribe: (listener: (change: ModelChange) => void) => () => void;
  };
  view: Pick<View, "scrollTo" | "shown" | "subscribe">;
}): Follow {
  const { transport, view } = options;
  const frame =
    options.frame ??
    ((next: () => void) => {
      const id = requestAnimationFrame(next);
      return () => cancelAnimationFrame(id);
    });
  let state: FollowState = { on: options.on === true, paused: false };
  const listeners = new Set<(change: ModelChange) => void>();
  const change = (next: FollowState, origin: ChangeOrigin, reason: string) => {
    if (next.on === state.on && next.paused === state.paused) {
      return;
    }
    const previous = state;
    state = next;
    const told = {
      previous,
      reason: origin.reason ?? reason,
      source: origin.source ?? ("programmatic" as Source),
      value: state,
    };
    for (const listener of listeners) {
      listener({ ...told, gesture: false, type: "change" });
      listener({ ...told, type: "commit" });
    }
    run();
  };

  /** Turns the window to the playhead when it is out of it: near its start, a twentieth of the window before it. */
  const reveal = () => {
    const beat = transport.beat();
    const [from, to] = view.shown();
    if (beat < from || beat >= to) {
      const length = to - from;
      view.scrollTo(Math.max(0, beat - length / 20), {
        reason: "follow",
        source: "programmatic",
      });
    }
  };

  let cancel: (() => void) | undefined;
  const step = () => {
    cancel = undefined;
    if (state.on && !state.paused && transport.state().playing) {
      reveal();
      cancel = frame(step);
    }
  };
  /** Each frame while it follows a playing transport, and not otherwise. */
  function run() {
    const wanted = state.on && !state.paused && transport.state().playing;
    if (wanted && !cancel) {
      cancel = frame(step);
    } else if (!wanted && cancel) {
      cancel();
      cancel = undefined;
    }
  }

  const pause = (origin: ChangeOrigin) => {
    if (state.on && !state.paused) {
      change({ ...state, paused: true }, origin, "pause");
    }
  };
  let { playing } = transport.state();
  const stops = [
    // Playback started or stopped: it follows again, and shows where the playhead is.
    transport.subscribe(() => {
      const now = transport.state().playing;
      if (now === playing) {
        return;
      }
      playing = now;
      change({ ...state, paused: false }, {}, "resume");
      if (state.on) {
        reveal();
      }
      run();
    }),
    view.subscribe((told) => {
      if (told.type === "commit" && told.source === "user") {
        pause({ source: "user" });
      }
    }),
    ...(options.edited ?? []).map((each) =>
      each.subscribe((told) => {
        if (told.type === "commit" && told.source !== "programmatic") {
          pause({ source: told.source });
        }
      })
    ),
  ];

  const set: Follow["set"] = (on, origin = {}) => {
    if (on !== undefined && typeof on !== "boolean") {
      return {
        error: `set takes true, false or nothing. ${JSON.stringify(on)} is not.`,
        ok: false,
      };
    }
    const next = on ?? !state.on;
    change({ on: next, paused: false }, origin, "follow");
    if (next) {
      reveal();
    }
    return { ok: true, on: next };
  };

  return {
    agent: {
      actions: ["set"],
      call: (_action, args, origin) => set(args[0], origin),
      component: "follow",
      read: () => ({ ...state }),
    },
    dispose: () => {
      cancel?.();
      cancel = undefined;
      for (const stop of stops) {
        stop();
      }
      listeners.clear();
    },
    get: () => state,
    id: options.id ?? "follow",
    label: options.label ?? "Follow",
    set,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
