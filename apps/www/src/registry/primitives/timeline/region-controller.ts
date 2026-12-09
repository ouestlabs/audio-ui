import { bindDrag } from "@ui-sdk/core";
import {
  bypassesGrid,
  type Grid,
  normalizeRange,
  type RangeEdge,
  type RangeValue,
  SNAP_RADIUS_PX,
  snapRangeMove,
  snapToGrid,
  withoutSnapPoints,
  withSnapRadius,
} from "../grid";
import { keyTargets } from "./clip-controller";
import type { ChangeEventDetails, CommitEventDetails } from "./position";
import { valueAtLane } from "./position";

type Edged<Details> = Details & {
  /** What moved: one edge, or the whole region with `"both"`. */
  edge: RangeEdge;
};

/** What `onValueChange` receives with each change to a region: which `edge` moved, or `"both"`, the reason (`"drag"`, `"draw"`, `"keyboard"` or `"input-change"`), the event, and `cancel()` to refuse the change. */
export type RegionChangeEventDetails = Edged<
  | ChangeEventDetails<"drag" | "draw", PointerEvent>
  | ChangeEventDetails<"keyboard", KeyboardEvent>
  | ChangeEventDetails<"input-change", Event>
>;
/** What `onValueCommit` receives once a gesture on a region ends: which edge moved, the reason and the event behind it. */
export type RegionCommitEventDetails = Edged<
  | CommitEventDetails<"drag" | "draw", PointerEvent>
  | CommitEventDetails<"keyboard", KeyboardEvent>
  | CommitEventDetails<"input-change", Event>
>;

/** The options of `createRegionController`: the region, held or controlled, the timeline's length, grid, steps and zoom, the shortest length, whether it can be moved or drawn, and the callbacks. */
export interface RegionOptions {
  defaultValue?: RangeValue;
  disabled?: boolean;
  /** Whether dragging across empty lane draws a new region. */
  drawable?: boolean;
  duration: number;
  grid: Grid;
  largeStep: number;
  /** The least room it is drawn with, in px, as `drawnRangeWidth` draws it: a drag of its end follows what is drawn. @default 0 */
  minDrawnWidth?: number;
  /** The shortest the region can be, in the timeline's units. */
  minLength: number;
  /** Whether dragging the body, or its keys, moves the region. */
  movable: boolean;
  onValueChange?: (
    value: RangeValue,
    details: RegionChangeEventDetails
  ) => boolean | undefined;
  onValueCommit?: (
    value: RangeValue,
    details: RegionCommitEventDetails
  ) => void;
  step: number;
  /** The controlled region. */
  value?: RangeValue;
  /** The timeline's px per unit, or null while it fits its lane. */
  zoom: number | null;
}

/** What a view draws a region from. */
export interface RegionSnapshot {
  disabled: boolean;
  /** Whether a pointer is moving, resizing or drawing the region. */
  dragging: boolean;
  /** The region as displayed: the dragged one while a pointer moves it. */
  value: RangeValue;
}

/** What `createRegionController` returns: the snapshot to draw from, and the presses, draws, keys and typed values that move and resize the region. */
export interface RegionController {
  /** Keys on a handle's input: arrows and Page keys move the edge, Home and End go to its limits. Returns `true` when the handle takes the key. */
  edgeKeyDown: (edge: "end" | "start", event: KeyboardEvent) => boolean;
  /** How far an edge can go, before it meets the other one. */
  edgeRange: (edge: "end" | "start") => readonly [number, number];
  /** An input moves an edge to a position. */
  edgeTypeAt: (edge: "end" | "start", position: number, event: Event) => void;
  getSnapshot: () => RegionSnapshot;
  /**
   * Keys on the region's own input. Left and Right move it by a step, Up and
   * Down by its own length, Page keys by a large step, Home and End to the
   * ends of the timeline. With Cmd/Ctrl, Left and Right shorten or lengthen
   * it by a step and Up and Down double or halve it, its start in place.
   * Returns `true` when the region takes the key.
   */
  keyDown: (event: KeyboardEvent) => boolean;
  /** An input moves the region to a start, keeping its length. */
  moveTypeAt: (start: number, event: Event) => void;
  /**
   * Starts a drag of `edge` (or the whole region, `"both"`) from `handle`. The
   * drag is measured on the lane the region sits on, `lane`, in px.
   */
  press: (
    edge: RangeEdge,
    event: PointerEvent,
    handle: HTMLElement,
    lane: Element | null
  ) => void;
  /**
   * Starts drawing a new region from a press on `lane` itself, where no region is:
   * the drag runs from where the press began to where the pointer is.
   */
  pressDraw: (event: PointerEvent, lane: HTMLElement) => void;
  setOptions: (options: RegionOptions) => void;
  subscribe: (listener: () => void) => () => void;
}

/**
 * How wide a region `width` px long is drawn, so that it keeps `least` px of
 * room for its handles: from `2 * least` px up, as long as it is, and under
 * that it still grows with its length, at half the rate.
 */
export function drawnRangeWidth(width: number, least: number): number {
  return Math.max(width, least + width / 2);
}

/** How long a region is, in px, when it is drawn `drawn` px wide. */
export function rangeWidthOfDrawn(drawn: number, least: number): number {
  return drawn >= 2 * least ? drawn : Math.max(0, 2 * (drawn - least));
}

/** One drag, from press to release. */
interface RegionGesture {
  changed: boolean;
  /** The region when the pointer went down: the drag is measured from it. */
  origin: RangeValue;
  startX: number;
}

/**
 * A region's behavior with no view attached: its span on the timeline, held or
 * controlled, moved or resized by its body or its edges, drawn across empty
 * lane, and moved by the keys and inputs.
 */
export function createRegionController(
  initial: RegionOptions
): RegionController {
  let options = initial;
  let stop: (() => void) | undefined;
  const limits = () => ({
    duration: options.duration,
    minLength: options.minLength,
  });

  let uncontrolled: RangeValue | undefined;
  // The region as the gesture under way left it: a controlled region that lags
  // behind must not pull it back mid-drag.
  let latest: RangeValue | null = null;
  let dragging = false;
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  const held = (): RangeValue =>
    normalizeRange(
      options.value ??
        uncontrolled ??
        options.defaultValue ?? [0, options.duration],
      options.duration
    );
  const current = (): RangeValue => latest ?? held();

  let snapshot: RegionSnapshot | null = null;
  const getSnapshot = (): RegionSnapshot => {
    const value = dragging && latest !== null ? latest : held();
    const disabled = options.disabled ?? false;
    if (
      snapshot &&
      snapshot.value[0] === value[0] &&
      snapshot.value[1] === value[1] &&
      snapshot.dragging === dragging &&
      snapshot.disabled === disabled
    ) {
      return snapshot;
    }
    snapshot = { disabled, dragging, value };
    return snapshot;
  };

  /** Proposes a region; keeps it unless canceled. */
  const change = (next: RangeValue, details: RegionChangeEventDetails) => {
    const [start, end] = current();
    if (next[0] === start && next[1] === end) {
      return false;
    }
    if (options.onValueChange?.(next, details) === false) {
      return false;
    }
    latest = next;
    if (options.value === undefined) {
      uncontrolled = next;
    }
    notify();
    return true;
  };

  const commit = (value: RangeValue, details: RegionCommitEventDetails) => {
    options.onValueCommit?.(value, details);
  };

  /** The limits of an edge: how far it can go before it meets the other one. */
  const edgeRange = (edge: "end" | "start"): readonly [number, number] => {
    const [start, end] = current();
    if (edge === "start") {
      return [0, Math.max(0, end - options.minLength)];
    }
    return [
      Math.min(options.duration, start + options.minLength),
      options.duration,
    ];
  };

  /** Moves the whole region so it starts at `target`, keeping its length. */
  const moveTo = (
    target: number,
    reason: "input-change" | "keyboard",
    event: Event
  ) => {
    if (options.disabled) {
      return;
    }
    const [start, end] = current();
    const span = end - start;
    const from = Math.min(Math.max(0, target), options.duration - span);
    const details = {
      event,
      reason,
      edge: "both" as const,
    } as RegionChangeEventDetails;
    const next: RangeValue = [from, from + span];
    if (change(next, details)) {
      // The region just proposed: telling a view of it can redraw it from its own props before this reads `current()`.
      commit(next, {
        edge: "both",
        event,
        reason,
      } as RegionCommitEventDetails);
    }
  };

  /** Cmd/Ctrl + arrows: the end moves, the start stays, so the region grows or shrinks. */
  const resizeKey = (event: KeyboardEvent) => {
    const [start, end] = current();
    const length = end - start;
    const lengths: Record<string, number> = {
      ArrowDown: length / 2,
      ArrowLeft: length - options.step,
      ArrowRight: length + options.step,
      ArrowUp: length * 2,
    };
    const next = lengths[event.key];
    if (next === undefined) {
      return false;
    }
    setEdge("end", start + next, "keyboard", event);
    return true;
  };

  const keyDown: RegionController["keyDown"] = (event) => {
    if (options.disabled) {
      return false;
    }
    if (event.metaKey || event.ctrlKey) {
      return resizeKey(event);
    }
    const [start, end] = current();
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      moveTo(
        start + (event.key === "ArrowUp" ? 1 : -1) * (end - start),
        "keyboard",
        event
      );
      return true;
    }
    const target = keyTargets(
      start,
      options.step,
      options.largeStep,
      event.shiftKey,
      [0, options.duration - (end - start)]
    )[event.key];
    if (target === undefined) {
      return false;
    }
    moveTo(target, "keyboard", event);
    return true;
  };

  const setEdge = (
    edge: "end" | "start",
    position: number,
    reason: "input-change" | "keyboard",
    event: Event
  ) => {
    const [min, max] = edgeRange(edge);
    const clamped = Math.min(max, Math.max(min, position));
    const [start, end] = current();
    const next: RangeValue =
      edge === "start" ? [clamped, end] : [start, clamped];
    const details = { event, reason, edge } as RegionChangeEventDetails;
    if (change(next, details)) {
      commit(next, { edge, event, reason } as RegionCommitEventDetails);
    }
  };

  const edgeKeyDown: RegionController["edgeKeyDown"] = (edge, event) => {
    if (options.disabled) {
      return false;
    }
    const [start, end] = current();
    const at = edge === "start" ? start : end;
    const target = keyTargets(
      at,
      options.step,
      options.largeStep,
      event.shiftKey,
      edgeRange(edge)
    )[event.key];
    if (target === undefined) {
      return false;
    }
    setEdge(edge, target, "keyboard", event);
    return true;
  };

  const edgeTypeAt: RegionController["edgeTypeAt"] = (
    edge,
    position,
    event
  ) => {
    if (!options.disabled) {
      setEdge(edge, position, "input-change", event);
    }
  };

  /** How many units a pixel is along `lane`. */
  const perPixel = (lane: Element | null) => {
    if (options.zoom !== null) {
      return 1 / options.zoom;
    }
    const width = lane?.getBoundingClientRect().width ?? 0;
    return options.duration / Math.max(width, 1);
  };

  /** The grid applies unless Cmd/Ctrl is held: read from the pointer's own keys. */
  const valueAt = (lane: Element, event: PointerEvent) => {
    const raw = valueAtLane(
      lane,
      event.clientX,
      options.zoom,
      options.duration
    );
    return bypassesGrid(event)
      ? raw
      : snapToGrid(
          raw,
          withSnapRadius(options.grid, perPixel(lane) * SNAP_RADIUS_PX)
        );
  };

  const press: RegionController["press"] = (edge, event, handle, lane) => {
    if (options.disabled || event.button !== 0) {
      return;
    }
    if (edge === "both" && !options.movable) {
      return;
    }
    handle.setPointerCapture?.(event.pointerId);
    const gesture: RegionGesture = {
      changed: false,
      origin: current(),
      startX: event.clientX,
    };
    dragging = true;
    notify();
    stop?.();
    stop = bindDrag(handle, event, {
      onEnd: (end) => {
        // Read before settling: the region falls back to the known value after.
        const committed = current();
        dragging = false;
        latest = null;
        notify();
        if (gesture.changed) {
          commit(committed, {
            edge,
            event: end,
            reason: "drag",
          } as RegionCommitEventDetails);
        }
      },
      onMove: ({ event: move }) => {
        // Pixels become units along the lane, the same way a drag reads them.
        const units = perPixel(lane);
        const moved = move.clientX - gesture.startX;
        // Its end follows the pointer as drawn: a region drawn wider than it is changes faster than its handle moves.
        const least = options.minDrawnWidth ?? 0;
        const length = (gesture.origin[1] - gesture.origin[0]) / units;
        const delta =
          edge === "end" && least > 0 && units > 0
            ? (rangeWidthOfDrawn(
                drawnRangeWidth(length, least) + moved,
                least
              ) -
                length) *
              units
            : moved * units;
        // Its own edges are not places for the region to snap to.
        const grid: Grid = bypassesGrid(move)
          ? { offset: 0, step: 0 }
          : withSnapRadius(
              withoutSnapPoints(options.grid, gesture.origin),
              units * SNAP_RADIUS_PX
            );
        const next = snapRangeMove(gesture.origin, edge, delta, limits(), grid);
        const details = {
          event: move,
          reason: "drag",
          edge,
        } as RegionChangeEventDetails;
        if (change(next, details)) {
          gesture.changed = true;
        }
      },
    });
  };

  const pressDraw: RegionController["pressDraw"] = (event, lane) => {
    if (
      options.disabled ||
      !options.drawable ||
      event.button !== 0 ||
      event.target !== lane
    ) {
      return;
    }
    lane.setPointerCapture?.(event.pointerId);
    const anchor = valueAt(lane, event);
    const drawTo = (pointer: PointerEvent, at: number) => {
      const from = Math.min(anchor, at);
      const to = Math.max(from + options.minLength, Math.max(anchor, at));
      const next = normalizeRange(
        [Math.min(from, options.duration - options.minLength), to],
        options.duration
      );
      return change(next, {
        event: pointer,
        reason: "draw",
        edge: "both" as const,
      } as RegionChangeEventDetails);
    };
    dragging = true;
    notify();
    const gesture = { changed: drawTo(event, anchor) };
    stop?.();
    stop = bindDrag(lane, event, {
      onEnd: (end) => {
        const committed = current();
        dragging = false;
        latest = null;
        notify();
        if (gesture.changed) {
          commit(committed, {
            edge: "both",
            event: end,
            reason: "draw",
          } as RegionCommitEventDetails);
        }
      },
      onMove: ({ event: move }) => {
        if (drawTo(move, valueAt(lane, move))) {
          gesture.changed = true;
        }
      },
    });
  };

  return {
    edgeKeyDown,
    edgeRange,
    edgeTypeAt,
    getSnapshot,
    keyDown,
    moveTypeAt: (start, event) => moveTo(start, "input-change", event),
    press,
    pressDraw,
    setOptions: (next) => {
      options = next;
      // The props take over again on every render, unless a gesture is under way.
      if (!dragging) {
        latest = null;
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
