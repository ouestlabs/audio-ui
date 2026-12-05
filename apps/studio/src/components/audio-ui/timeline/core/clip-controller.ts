import { bindDrag } from "@ui-sdk/core";
import {
  type ClipLimits,
  type ClipValue,
  clipEnd,
  type FadeShape,
  moveClip,
  nextFadeShape,
  setClipFadeIn,
  setClipFadeOut,
  setClipFadeShape,
  trimClipEnd,
  trimClipStart,
} from "./clip";
import {
  createEdgeScroll,
  screenScale,
  scrollParent,
  seenRows,
} from "./edge-scroll";
import { MIDDLE_SHAPES, shapeAt, shapeIndex } from "./fade-curve";
import {
  bypassesGrid,
  type Grid,
  SNAP_RADIUS_PX,
  snapMove,
  snapSpanMove,
  withoutSnapPoints,
  withSnapRadius,
} from "./grid";
import type { ChangeEventDetails, CommitEventDetails } from "./position";

/** How far a pointer goes, in px, before a press on a handle is a drag rather than a click. */
const CLICK_SLOP = 3;
/** What a change to the clip moves. */
export type ClipTarget =
  | "fade-in"
  | "fade-out"
  | "move"
  | "trim-end"
  | "trim-start";

type WithTarget<Details> = Details & {
  /** Whether Alt was held when the drag began: the clip is meant to be copied to where it lands. */
  copy?: boolean;
  /** For a move: how far the clip moved from where it was when the drag began, in the timeline's units. */
  delta?: number;
  /** For a move: the lane the clip goes to, the one at the pointer's height or, past them all, the nearest. The clip is drawn there. */
  lane?: Element | null;
  /** What moved. */
  target: ClipTarget;
};

/** What `onValueChange` receives with each change to a clip: what moved (`target`), for a move how far and over which lane, whether Alt asks for a copy, the reason (`"drag"`, `"keyboard"`, `"input-change"` or `"click"`, a fade's handle only clicked), the event, and `cancel()` to refuse the change. */
export type ClipChangeEventDetails = WithTarget<
  | ChangeEventDetails<"drag", PointerEvent>
  | ChangeEventDetails<"keyboard", KeyboardEvent>
  | ChangeEventDetails<"input-change", Event>
  | ChangeEventDetails<"click", MouseEvent>
>;
/** What `onValueCommit` receives once a gesture on a clip ends: what moved, the reason and the event behind it. */
export type ClipCommitEventDetails = WithTarget<
  | CommitEventDetails<"drag", PointerEvent>
  | CommitEventDetails<"keyboard", KeyboardEvent>
  | CommitEventDetails<"input-change", Event>
  | CommitEventDetails<"click", MouseEvent>
>;

/** How far an edge is searched, in the timeline's units: far enough to reach any limit. */
const FAR = 1e12;

/** The options of `createClipController`: the clip and its selection, each held or controlled, the timeline's length, grid, steps and zoom, the shortest length, the source's length, and the callbacks. */
export interface ClipOptions {
  /** Whether additive selection reports every press, as one with Shift, Cmd or Ctrl does. */
  additive?: boolean;
  defaultSelected?: boolean;
  /** Uncontrolled starting clip. Defaults to the whole timeline. */
  defaultValue?: ClipValue;
  disabled?: boolean;
  duration: number;
  grid: Grid;
  largeStep: number;
  /** The shortest the clip can be trimmed to, in the timeline's units. */
  minLength: number;
  /** Whether the header, or the keys, can move the clip. */
  movable: boolean;
  /** Fires when a drag of the clip, an edge or a fade ends, let go or canceled. */
  onDragEnd?: () => void;
  onDragOffsetChange?: (offset: number) => void;
  /** Fires when Delete or Backspace is pressed on the clip. */
  onRemove?: (event: KeyboardEvent) => void;
  onSelectedChange?: (
    selected: boolean,
    details: ChangeEventDetails<"press", PointerEvent>
  ) => boolean | undefined;
  onValueChange?: (
    value: ClipValue,
    details: ClipChangeEventDetails
  ) => boolean | undefined;
  onValueCommit?: (value: ClipValue, details: ClipCommitEventDetails) => void;
  /** Whether it plays its source backwards: its edges trim the other end of what it plays. */
  reversed?: boolean;
  /** The controlled selection. */
  selected?: boolean;
  sourceLength?: number;
  step: number;
  /** The controlled clip. */
  value?: ClipValue;
  /** Whether the timeline's zoom is set: px per unit, or null while it fits its lane. */
  zoom: number | null;
}

/** What a view draws a clip from: its value, whether it is selected, and what a drag is moving and by how much. */
export interface ClipSnapshot {
  /** Whether the move of another clip carries this one: drawn on the lane it would go to with it. */
  carried: boolean;
  disabled: boolean;
  /** Whether a pointer is moving, trimming or fading the clip. */
  dragging: boolean;
  /** The height of the lane the clip is drawn on while a move takes it, or carries it, to another, in px. */
  dragHeight: number | undefined;
  /** px from the clip's lane to the one a move has taken it, or carries it, to, up or down. */
  dragOffset: number;
  /** What a pointer is dragging: the clip, an edge or a fade; null between drags. */
  dragTarget: ClipTarget | null;
  selected: boolean;
  /** The clip as displayed: the dragged one while a pointer moves it. */
  value: ClipValue;
}

/** The clip as the timeline holds it: finite, on the timeline, fades within its length. */
export function normalizeClip(clip: ClipValue, duration: number): ClipValue {
  const finite = (value: number, fallback = 0) =>
    Number.isFinite(value) ? value : fallback;
  const start = Math.min(duration, Math.max(0, finite(clip.start)));
  const length = Math.min(duration - start, Math.max(0, finite(clip.length)));
  const fadeIn = Math.min(length, Math.max(0, finite(clip.fadeIn)));
  const fadeOut = Math.min(length - fadeIn, Math.max(0, finite(clip.fadeOut)));
  return {
    fadeIn,
    fadeInShape: clip.fadeInShape,
    fadeOut,
    fadeOutShape: clip.fadeOutShape,
    length,
    offset: Math.max(0, finite(clip.offset)),
    start,
  };
}

/** The clip a timeline without one starts with: the whole of it, from the source's start. */
export function wholeClip(duration: number): ClipValue {
  return { fadeIn: 0, fadeOut: 0, length: duration, offset: 0, start: 0 };
}

/** The keys' targets for an edge or a clip, moved by the keyboard. */
export function keyTargets(
  current: number,
  step: number,
  largeStep: number,
  shiftKey: boolean,
  bounds: readonly [number, number]
): Record<string, number> {
  const arrowStep = shiftKey ? largeStep : step;
  return {
    ArrowDown: current - arrowStep,
    ArrowLeft: current - arrowStep,
    ArrowRight: current + arrowStep,
    ArrowUp: current + arrowStep,
    End: bounds[1],
    Home: bounds[0],
    PageDown: current - largeStep,
    PageUp: current + largeStep,
  };
}

/**
 * The lane a moved clip goes to: the one at the pointer's height, whatever is
 * beside it, or the nearest past the ends. Only a lane that is seen, so none of
 * the rows that stay over the others, the ruler's or the time's, and none an
 * app marks as refusing the clip held (`data-refuses-drop`): it is passed
 * over, the clip going to the nearest that takes it.
 */
function laneAt(
  event: PointerEvent,
  view: HTMLElement | null,
  own: HTMLElement | null
): HTMLElement | null {
  let nearest = own;
  let best = Number.POSITIVE_INFINITY;
  const [top, bottom] = view ? seenRows(view) : [0, 0];
  for (const lane of view?.querySelectorAll<HTMLElement>(
    "[data-timeline-lane]:not([data-refuses-drop])"
  ) ?? []) {
    const box = lane.getBoundingClientRect();
    const distance = Math.max(
      box.top - event.clientY,
      event.clientY - box.bottom,
      0
    );
    if (box.bottom > top && box.top < bottom && distance < best) {
      best = distance;
      nearest = lane;
    }
  }
  return nearest;
}

/**
 * The views a drag from `handle` scrolls near their edges: the timeline's own
 * across, its edge zone starting after the track headers that stay at its
 * start, and, for a move, the nearest view that scrolls down.
 */
function edgeViews(
  view: HTMLElement | null,
  handle: HTMLElement,
  lane: Element | null,
  vertical: boolean
) {
  const across =
    view && view.scrollWidth > view.clientWidth
      ? {
          // Where the lanes begin in what scrolls, in client px: the headers cover what is before.
          covered: lane
            ? Math.max(
                0,
                lane.getBoundingClientRect().left -
                  view.getBoundingClientRect().left +
                  view.scrollLeft * screenScale(view)
              )
            : 0,
          element: view,
        }
      : null;
  const down = vertical ? scrollParent(handle, "y") : null;
  return {
    x: across,
    y: down
      ? {
          covered: seenRows(down)[0] - down.getBoundingClientRect().top,
          element: down,
        }
      : null,
  };
}

/** The new clip a drag of `target` makes, when the pointer has moved by `delta` units. */
function draggedClip(
  target: ClipTarget,
  origin: ClipValue,
  delta: number,
  grid: Grid,
  limits: ClipLimits
): ClipValue {
  if (target === "move") {
    return moveClip(
      origin,
      snapSpanMove(origin.start + delta, origin.start, origin.length, grid),
      limits
    );
  }
  if (target === "trim-start") {
    return trimClipStart(
      origin,
      snapMove(origin.start + delta, origin.start, grid),
      limits
    );
  }
  if (target === "trim-end") {
    const end = clipEnd(origin);
    return trimClipEnd(origin, snapMove(end + delta, end, grid), limits);
  }
  if (target === "fade-in") {
    return setClipFadeIn(origin, origin.fadeIn + delta);
  }
  return setClipFadeOut(origin, origin.fadeOut - delta);
}

/** The value of an edge of the clip, by the target that moves it. */
function edgeOf(clip: ClipValue, target: EdgeTarget): number {
  if (target === "fade-in") {
    return clip.fadeIn;
  }
  if (target === "fade-out") {
    return clip.fadeOut;
  }
  return target === "trim-start" ? clip.start : clipEnd(clip);
}

/** The clip with an edge set to `to`, as the target moves it, within its limits. */
function clipWithEdge(
  clip: ClipValue,
  target: EdgeTarget,
  to: number,
  limits: ClipLimits
): ClipValue {
  if (target === "trim-start") {
    return trimClipStart(clip, to, limits);
  }
  if (target === "trim-end") {
    return trimClipEnd(clip, to, limits);
  }
  if (target === "fade-in") {
    return setClipFadeIn(clip, to);
  }
  return setClipFadeOut(clip, to);
}

/** Where an edge can go: a fade stops where the other fade meets it, a trim where the source or the timeline does. */
function edgeBounds(
  clip: ClipValue,
  target: EdgeTarget,
  limits: ClipLimits
): readonly [number, number] {
  if (target === "fade-in") {
    return [0, Math.max(0, clip.length - clip.fadeOut)];
  }
  if (target === "fade-out") {
    return [0, Math.max(0, clip.length - clip.fadeIn)];
  }
  if (target === "trim-start") {
    return [
      trimClipStart(clip, -FAR, limits).start,
      trimClipStart(clip, FAR, limits).start,
    ];
  }
  const low = trimClipEnd(clip, -FAR, limits);
  return [low.start + low.length, clipEnd(trimClipEnd(clip, FAR, limits))];
}

/** Whether two clips hold the same values. */
export function sameClip(a: ClipValue, b: ClipValue): boolean {
  return (
    a.start === b.start &&
    a.length === b.length &&
    a.offset === b.offset &&
    a.fadeIn === b.fadeIn &&
    a.fadeOut === b.fadeOut &&
    a.fadeInShape === b.fadeInShape &&
    a.fadeOutShape === b.fadeOutShape
  );
}

interface ClipGesture {
  changed: boolean;
  copy: boolean;
  /** The clip when the pointer went down: the drag is measured from it. */
  origin: ClipValue;
  startX: number;
  startY: number;
  /** What the gesture drags. */
  target: ClipTarget;
}

/** The edges a fade or a trim moves. */
type EdgeTarget = "fade-in" | "fade-out" | "trim-start" | "trim-end";

/** What `createClipController` returns: the snapshot to draw from, and the presses, keys, typed values and fade shapes that move, trim and fade the clip, and select it. */
export interface ClipController {
  /** Draws the clip `offset` px from its lane, as tall as `height`, while the move of another clip carries it; `carry(0)` draws it back on its lane. Asked of the clip held, it is drawn there in place of the lane under the pointer. */
  carry: (offset: number, height?: number) => void;
  /** Steps a fade to its next shape, from a click on its handle or the keys. */
  cycleFadeShape: (
    edge: "in" | "out",
    reason: "click" | "keyboard",
    event: Event
  ) => void;
  /** Keys on a fade or trim handle: arrows and Page keys move the edge, Home and End go to its limits, and Delete takes a fade away. Returns `true` when the handle takes the key. */
  edgeKeyDown: (
    target: "fade-in" | "fade-out" | "trim-start" | "trim-end",
    event: KeyboardEvent
  ) => boolean;
  /** The range an edge can take, found by trimming it as far as it goes. */
  edgeRange: (target: EdgeTarget) => readonly [number, number];
  /** An input moves an edge to a position. */
  edgeTypeAt: (
    target: "fade-in" | "fade-out" | "trim-start" | "trim-end",
    to: number,
    event: Event
  ) => void;
  /** Keys on a fade's curve handle: the arrows step the shape, Home and End go to the ends. Returns `true` when the handle takes the key. */
  fadeCurveKeyDown: (edge: "in" | "out", event: KeyboardEvent) => boolean;
  /** Starts a drag from a fade's curve handle: where the pointer is under the clip's header picks the shape, a faster one the higher it goes. */
  fadeCurvePress: (
    edge: "in" | "out",
    event: PointerEvent,
    handle: HTMLElement
  ) => void;
  /** Gives a fade the shape `index` of the shapes the curve handle picks from, from an input. */
  fadeCurveTypeAt: (edge: "in" | "out", index: number, event: Event) => void;
  getSnapshot: () => ClipSnapshot;
  /** Keys on the clip itself: Delete removes, arrows move it. Returns `true` when the clip takes the key. */
  keyDown: (event: KeyboardEvent) => boolean;
  /** An input moves the clip to a start. */
  moveTypeAt: (start: number, event: Event) => void;
  /** Starts a drag of `target` from `handle`; `lane` is the one the clip sits on, which turns px into units, and which a move takes it from. */
  press: (
    target: ClipTarget,
    event: PointerEvent,
    handle: HTMLElement,
    lane: HTMLElement | null
  ) => void;
  /** Marks the clip selected, from a press on it. */
  select: (event: PointerEvent) => void;
  setOptions: (options: ClipOptions) => void;
  subscribe: (listener: () => void) => () => void;
}

/**
 * A clip's behavior with no view attached: its span, held or controlled,
 * moved, trimmed or faded by the pointer or the keys, and selected.
 */
export function createClipController(initial: ClipOptions): ClipController {
  let options = initial;
  let stop: (() => void) | undefined;
  const limits = (): ClipLimits => ({
    duration: options.duration,
    minLength: options.minLength,
    reversed: options.reversed,
    sourceLength: options.sourceLength,
  });

  let uncontrolled: ClipValue | undefined;
  // The clip as the gesture under way left it; reset on every render, unless a drag is under way.
  let latest: ClipValue | null = null;
  let dragging = false;
  let carried = false;
  let dragOffset = 0;
  let dragHeight: number | undefined;
  let gesture: ClipGesture | null = null;
  let uncontrolledSelected = options.defaultSelected ?? false;
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  const held = (): ClipValue =>
    normalizeClip(
      options.value ??
        uncontrolled ??
        options.defaultValue ??
        wholeClip(options.duration),
      options.duration
    );
  const current = (): ClipValue => latest ?? held();
  const isSelected = () => options.selected ?? uncontrolledSelected;

  let snapshot: ClipSnapshot | null = null;
  const getSnapshot = (): ClipSnapshot => {
    const value = dragging && latest !== null ? latest : held();
    const dragTarget = dragging ? (gesture?.target ?? null) : null;
    const disabled = options.disabled ?? false;
    const selected = isSelected();
    if (
      snapshot &&
      sameClip(snapshot.value, value) &&
      snapshot.carried === carried &&
      snapshot.dragging === dragging &&
      snapshot.disabled === disabled &&
      snapshot.selected === selected &&
      snapshot.dragHeight === dragHeight &&
      snapshot.dragOffset === dragOffset &&
      snapshot.dragTarget === dragTarget
    ) {
      return snapshot;
    }
    snapshot = {
      carried,
      disabled,
      dragging,
      dragHeight,
      dragOffset,
      dragTarget,
      selected,
      value,
    };
    return snapshot;
  };

  /** Reports a change; keeps it unless canceled. */
  const change = (next: ClipValue, details: ClipChangeEventDetails) => {
    if (sameClip(next, current())) {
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

  const commit = (value: ClipValue, details: ClipCommitEventDetails) => {
    options.onValueCommit?.(value, details);
  };

  const setDragOffset = (pixels: number, height?: number) => {
    dragHeight = height;
    dragOffset = pixels;
    options.onDragOffsetChange?.(pixels);
    notify();
  };

  const setDragging = (next: boolean) => {
    dragging = next;
    if (!next) {
      latest = null;
      carried = false;
      setDragOffset(0);
      options.onDragEnd?.();
    }
    notify();
  };

  const carry: ClipController["carry"] = (pixels, height) => {
    carried = pixels !== 0 || height !== undefined;
    setDragOffset(pixels, height);
  };

  const select = (event: PointerEvent) => {
    // A selected clip is not reported again, unless the press carries Shift,
    // Cmd or Ctrl, or the clip is additive: that is how a selection is built.
    if (
      isSelected() &&
      !(options.additive || event.shiftKey || event.metaKey || event.ctrlKey)
    ) {
      return;
    }
    const details = { event, reason: "press" as const };
    if (
      options.onSelectedChange?.(true, details) !== false &&
      options.selected === undefined
    ) {
      uncontrolledSelected = true;
      notify();
    }
  };

  /** Draws the clip on the lane the pointer has taken it to, as tall as it: where it goes once let go. */
  const drawOn = (over: HTMLElement | null, own: HTMLElement | null) => {
    if (!(over && own) || over === own) {
      setDragOffset(0);
      return;
    }
    const by =
      over.getBoundingClientRect().top - own.getBoundingClientRect().top;
    setDragOffset(by / screenScale(own), over.clientHeight);
  };

  const unitsPerPixel = (lane: Element | null) => {
    if (options.zoom !== null) {
      return 1 / options.zoom;
    }
    const width = lane?.getBoundingClientRect().width ?? 0;
    return options.duration / Math.max(width, 1);
  };

  const press: ClipController["press"] = (target, event, handle, lane) => {
    if (options.disabled || event.button !== 0) {
      return;
    }
    if (target === "move" && !options.movable) {
      return;
    }
    handle.setPointerCapture?.(event.pointerId);
    const started: ClipGesture = {
      changed: false,
      copy: target === "move" && event.altKey,
      target,
      origin: current(),
      startX: event.clientX,
      startY: event.clientY,
    };
    gesture = started;
    select(event);
    dragging = true;
    notify();
    // The timeline's own view holds every lane of it: where a clip moved off them finds the nearest.
    const view = handle.closest<HTMLElement>("[data-timeline-viewport]");
    let last = event;
    let travelled = false;
    // The lane the move last told: taken to another one, the move is told again, its value the same or not.
    let told: Element | null | undefined = lane;
    // The fade a press on its handle is on: only clicked, it takes the next curve.
    let fade: "in" | "out" | undefined;
    if (target === "fade-in") {
      fade = "in";
    } else if (target === "fade-out") {
      fade = "out";
    }
    /** Puts the clip where the pointer is, the views' scroll since the press counted in: it stays under the pointer while they scroll. */
    const place = (move: PointerEvent) => {
      const units = unitsPerPixel(lane);
      const delta = (move.clientX - started.startX + edges.shift().x) * units;
      // The clip's own edges are not places for it to snap to.
      const grid = bypassesGrid(move)
        ? { offset: 0, step: 0 }
        : withSnapRadius(
            withoutSnapPoints(options.grid, [
              started.origin.start,
              clipEnd(started.origin),
            ]),
            units * SNAP_RADIUS_PX
          );
      const next = draggedClip(target, started.origin, delta, grid, limits());
      const over = target === "move" ? laneAt(move, view, lane) : undefined;
      // Drawn again only on another lane: where a move carries the clip, it stays till then.
      if (over !== undefined && over !== told) {
        drawOn(over, lane);
      }
      const details = {
        event: move,
        reason: "drag",
        copy: started.copy,
        delta:
          target === "move" ? next.start - started.origin.start : undefined,
        lane: over,
        target,
      } as ClipChangeEventDetails;
      const same = sameClip(next, current());
      if (change(next, details)) {
        started.changed = true;
      } else if (same && over !== undefined && over !== told) {
        options.onValueChange?.(next, details);
      }
      told = over;
    };
    // A move or a trim taken near an edge of the view scrolls it, and a move scrolls down to the lanes below too.
    const edges = createEdgeScroll(
      target === "move" || target === "trim-start" || target === "trim-end"
        ? edgeViews(view, handle, lane, target === "move")
        : {},
      () => place(last)
    );
    stop?.();
    stop = bindDrag(handle, event, {
      onEnd: (end, canceled) => {
        edges.stop();
        const finished = gesture;
        gesture = null;
        // Read before settling: the clip falls back to the known value after.
        const committed = current();
        const dropLane =
          target === "move" ? laneAt(end, view, lane) : undefined;
        setDragging(false);
        const didChange = finished?.changed ?? false;
        if (fade && !(travelled || canceled)) {
          cycleFadeShape(fade, "click", end);
          return;
        }
        if (didChange || (dropLane && dropLane !== lane)) {
          commit(committed, {
            copy: started.copy,
            delta:
              target === "move"
                ? committed.start - started.origin.start
                : undefined,
            event: end,
            lane: dropLane,
            reason: "drag",
            target,
          } as ClipCommitEventDetails);
        }
      },
      onMove: ({ event: move }) => {
        last = move;
        travelled ||=
          Math.abs(move.clientX - started.startX) > CLICK_SLOP ||
          Math.abs(move.clientY - started.startY) > CLICK_SLOP;
        // A fade's handle waits to know a click from a drag, so a click leaves its length as it was.
        if (fade && !travelled) {
          return;
        }
        edges.follow(move.clientX, move.clientY);
        place(move);
      },
    });
  };

  /** Moves the whole clip so it starts at `start`, from an input or the keys. */
  const moveTo = (
    start: number,
    reason: "input-change" | "keyboard",
    event: Event
  ) => {
    if (options.disabled || !options.movable) {
      return;
    }
    const next = moveClip(current(), start, limits());
    const details = {
      event,
      reason,
      target: "move" as const,
    } as ClipChangeEventDetails;
    if (change(next, details)) {
      commit(current(), {
        event,
        reason,
        target: "move",
      } as ClipCommitEventDetails);
    }
  };

  const keyDown: ClipController["keyDown"] = (event) => {
    if (options.disabled) {
      return false;
    }
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      options.onRemove?.(event);
      return true;
    }
    if (!options.movable) {
      return false;
    }
    const latestClip = current();
    const targets = keyTargets(
      latestClip.start,
      options.step,
      options.largeStep,
      event.shiftKey,
      [0, Math.max(0, options.duration - latestClip.length)]
    );
    const to = targets[event.key];
    if (to === undefined) {
      return false;
    }
    moveTo(to, "keyboard", event);
    return true;
  };

  const edgeRange: ClipController["edgeRange"] = (target) =>
    edgeBounds(current(), target, limits());

  /** Sets a fade or trims an edge to `to`, reporting the change as `reason`. */
  const setEdge = (
    target: EdgeTarget,
    to: number,
    reason: "input-change" | "keyboard",
    event: Event
  ) => {
    const next = clipWithEdge(current(), target, to, limits());
    const details = { event, reason, target } as ClipChangeEventDetails;
    if (change(next, details)) {
      commit(current(), { event, reason, target } as ClipCommitEventDetails);
    }
  };

  const edgeKeyDown: ClipController["edgeKeyDown"] = (target, event) => {
    if (options.disabled) {
      return false;
    }
    const clip = current();
    // Delete takes a fade away.
    const removes =
      (target === "fade-in" || target === "fade-out") &&
      (event.key === "Delete" || event.key === "Backspace");
    const to = removes
      ? 0
      : keyTargets(
          edgeOf(clip, target),
          options.step,
          options.largeStep,
          event.shiftKey,
          edgeBounds(clip, target, limits())
        )[event.key];
    if (to === undefined) {
      return false;
    }
    event.preventDefault();
    setEdge(target, to, "keyboard", event);
    return true;
  };

  const cycleFadeShape: ClipController["cycleFadeShape"] = (
    edge,
    reason,
    event
  ) => {
    if (options.disabled) {
      return;
    }
    const latestClip = current();
    const shape: FadeShape = nextFadeShape(
      edge === "in" ? latestClip.fadeInShape : latestClip.fadeOutShape
    );
    const next = setClipFadeShape(latestClip, edge, shape);
    const target = edge === "in" ? "fade-in" : "fade-out";
    const details = { event, reason, target } as ClipChangeEventDetails;
    if (change(next, details)) {
      commit(current(), { event, reason, target } as ClipCommitEventDetails);
    }
  };

  /** Gives a fade a shape, reporting the change as `reason`: whether it applied. */
  const setFadeShape = (
    edge: "in" | "out",
    shape: FadeShape,
    reason: "drag" | "input-change" | "keyboard",
    event: Event
  ) => {
    if (options.disabled) {
      return false;
    }
    const target = edge === "in" ? "fade-in" : "fade-out";
    const details = { event, reason, target } as ClipChangeEventDetails;
    return change(setClipFadeShape(current(), edge, shape), details);
  };

  const shapeFromCurve = (
    edge: "in" | "out",
    shape: FadeShape,
    reason: "input-change" | "keyboard",
    event: Event
  ) => {
    if (setFadeShape(edge, shape, reason, event)) {
      commit(current(), {
        event,
        reason,
        target: edge === "in" ? "fade-in" : "fade-out",
      } as ClipCommitEventDetails);
    }
  };

  const shapeOf = (edge: "in" | "out") =>
    edge === "in" ? current().fadeInShape : current().fadeOutShape;

  let stopCurve: (() => void) | undefined;
  const fadeCurvePress: ClipController["fadeCurvePress"] = (
    edge,
    event,
    handle
  ) => {
    const clip = handle.closest<HTMLElement>("[data-timeline-clip]");
    if (options.disabled || event.button !== 0 || !clip) {
      return;
    }
    stopCurve?.();
    const header = clip.querySelector<HTMLElement>(
      "[data-timeline-clip-header]"
    );
    const box = clip.getBoundingClientRect();
    const headerHeight = header?.offsetHeight ?? 0;
    const top = box.top + headerHeight;
    const room = Math.max(1, box.height - headerHeight);
    let changed = false;
    stopCurve = bindDrag(handle, event, {
      onEnd: (end) => {
        if (changed) {
          commit(current(), {
            event: end,
            reason: "drag",
            target: edge === "in" ? "fade-in" : "fade-out",
          } as ClipCommitEventDetails);
        }
      },
      onMove: ({ event: move }) => {
        const next = shapeAt(1 - (move.clientY - top) / room);
        if (setFadeShape(edge, next, "drag", move)) {
          changed = true;
        }
      },
    });
  };

  const fadeCurveKeyDown: ClipController["fadeCurveKeyDown"] = (
    edge,
    event
  ) => {
    const index = shapeIndex(shapeOf(edge));
    const step =
      { ArrowDown: -1, ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1 }[event.key] ??
      0;
    const jump = { End: 2, Home: 0 }[event.key as "End" | "Home"];
    const to = jump ?? index + step;
    const shape = MIDDLE_SHAPES[to];
    if (!shape || to === index) {
      return false;
    }
    shapeFromCurve(edge, shape, "keyboard", event);
    return true;
  };

  return {
    carry,
    cycleFadeShape,
    fadeCurveKeyDown,
    fadeCurvePress,
    fadeCurveTypeAt: (edge, index, event) => {
      const shape = MIDDLE_SHAPES[Math.round(index)];
      if (shape) {
        shapeFromCurve(edge, shape, "input-change", event);
      }
    },
    edgeKeyDown,
    edgeRange,
    edgeTypeAt: (target, to, event) => {
      if (!options.disabled) {
        setEdge(target, to, "input-change", event);
      }
    },
    getSnapshot,
    keyDown,
    moveTypeAt: (start, event) => moveTo(start, "input-change", event),
    press,
    select,
    setOptions: (next) => {
      options = next;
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
