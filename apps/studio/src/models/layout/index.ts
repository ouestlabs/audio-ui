import type {
  AgentFace,
  ModelCallResult,
  ModelChange,
  Source,
} from "@/models/model";
import type { ChangeOrigin } from "@/models/parameter";

/** The heights set by hand, in px, by track id: a track with none keeps its default. */
export type Heights = Readonly<Record<string, number>>;

export interface Layout {
  readonly agent: AgentFace;
  /** Opens a gesture, a drag: its changes are told as they come, and it commits once, at `end`. */
  begin: (origin?: ChangeOrigin) => void;
  readonly confirm?: string;
  /** Closes the gesture, committing what it changed from where it began. */
  end: () => void;
  get: () => Heights;
  /** A track's height now, set or default. */
  heightOf: (track: string) => number;
  readonly id: string;
  readonly label: string;
  /** Gives a track a height, kept within the limits and on the step, or its default with `undefined`. */
  resize: (
    track: unknown,
    height: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Puts the heights back, as a history does. */
  set: (value: unknown, origin?: ChangeOrigin) => ModelCallResult;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
}

/**
 * How tall each track is, with no framework and no DOM: a person drags an
 * edge, an agent says a number, and both are kept within the same limits and
 * recorded as the same change.
 */
export function createLayout(options: {
  confirm?: string;
  defaultHeight: number;
  id?: string;
  label?: string;
  maxHeight: number;
  minHeight: number;
  step: number;
  /** The tracks that can be resized: a list, or what gives the tracks there are now. */
  tracks: readonly string[] | (() => readonly string[]);
}): Layout {
  const { defaultHeight, maxHeight, minHeight, step } = options;
  const tracksNow = () =>
    typeof options.tracks === "function" ? options.tracks() : options.tracks;
  const listeners = new Set<(change: ModelChange) => void>();
  let heights: Heights = {};
  let gesture:
    | { origin: { reason: string; source: Source }; start: Heights }
    | undefined;

  const clamp = (value: number) =>
    Math.min(
      maxHeight,
      Math.max(
        minHeight,
        minHeight + Math.round((value - minHeight) / step) * step
      )
    );

  const replace = (next: Heights, origin: ChangeOrigin, reason: string) => {
    const previous = heights;
    heights = next;
    const change = {
      previous,
      reason: origin.reason ?? reason,
      source: origin.source ?? ("programmatic" as Source),
      value: heights,
    };
    for (const listener of listeners) {
      listener({ ...change, gesture: gesture !== undefined, type: "change" });
      if (!gesture) {
        listener({ ...change, type: "commit" });
      }
    }
  };

  const resize: Layout["resize"] = (track, height, origin = {}) => {
    if (typeof track !== "string" || !tracksNow().includes(track)) {
      return {
        error: `No track is ${JSON.stringify(track)}. There are ${tracksNow().join(", ")}.`,
        ok: false,
      };
    }
    const { [track]: _, ...rest } = heights;
    if (height === undefined || height === "default") {
      if (!(track in heights)) {
        return { height: defaultHeight, ok: true };
      }
      replace(rest, origin, "resize");
      return { height: defaultHeight, ok: true };
    }
    if (typeof height !== "number" || !Number.isFinite(height)) {
      return {
        error: `A height is a number of px from ${minHeight} to ${maxHeight}, or "default", not ${JSON.stringify(height)}.`,
        ok: false,
      };
    }
    const next = clamp(height);
    if ((heights[track] ?? defaultHeight) === next) {
      return { height: next, ok: true };
    }
    replace({ ...rest, [track]: next }, origin, "resize");
    return { height: next, ok: true };
  };

  const set: Layout["set"] = (value, origin = {}) => {
    if (typeof value !== "object" || value === null) {
      return { error: "Heights are an object of track and px.", ok: false };
    }
    replace(
      Object.fromEntries(
        Object.entries(value).filter(
          ([track, height]) =>
            tracksNow().includes(track) && typeof height === "number"
        )
      ) as Heights,
      origin,
      "set"
    );
    return { ok: true };
  };

  const sameHeights = (a: Heights, b: Heights) => {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].every((key) => a[key] === b[key]);
  };

  return {
    begin: (origin = {}) => {
      gesture ??= {
        origin: {
          reason: origin.reason ?? "drag",
          source: origin.source ?? "programmatic",
        },
        start: heights,
      };
    },
    end: () => {
      const ended = gesture;
      gesture = undefined;
      if (ended && !sameHeights(ended.start, heights)) {
        for (const listener of listeners) {
          listener({
            ...ended.origin,
            previous: ended.start,
            type: "commit",
            value: heights,
          });
        }
      }
    },
    agent: {
      actions: ["resize"],
      call: (action, args, origin) =>
        action === "resize"
          ? resize(args[0], args[1], origin)
          : { error: `No action is ${action}.`, ok: false },
      component: "layout",
      read: () => ({
        heights: Object.fromEntries(
          tracksNow().map((track) => [track, heights[track] ?? defaultHeight])
        ),
        limits: `${minHeight} to ${maxHeight} px, by ${step}`,
      }),
    },
    confirm: options.confirm,
    get: () => heights,
    heightOf: (track) => heights[track] ?? defaultHeight,
    id: options.id ?? "layout",
    label: options.label ?? "Layout",
    resize,
    set,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
