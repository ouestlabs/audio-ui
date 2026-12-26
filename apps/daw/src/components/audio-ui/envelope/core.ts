import type { ChangeDetails, CommitDetails } from "@ui-sdk/core";
import {
  bindDrag,
  createChange,
  createRovingFocus,
  css,
  definePrimitive,
  dispatch,
  type PointerSample,
  type PrimitiveContext,
  type PrimitiveInstance,
  type PropSpec,
  type SlotDefinition,
  selects,
} from "@ui-sdk/core";
import { clamp, numberFormatter } from "@ui-sdk/core/number";
import { measuredBox } from "../measured-box";
import { bindPageLocale, localeOf } from "../page-locale";
import {
  type Breakpoint,
  CURVE_EPSILON,
  clampToNeighbors,
  curveForMidpoint,
  curveKeyDelta,
  type EnvelopeSnap,
  insertPoint,
  levelAt,
  polylinePoints,
  samePoints,
  sanitizePoints,
  segmentNear,
  snapPoint,
} from "./geometry";

/** A change or a commit's details: the reason, the event, and who caused it when the event says. */
function detailsOf(reason: string, event?: Event, extra?: object) {
  return {
    event,
    reason,
    ...extra,
  };
}

/**
 * How a primitive whose state holds a `value` reports it: `report` fires
 * `onValueChange` and keeps the value unless an app refused it, `commit`
 * fires `onValueCommit`, and `setAtOnce` does both, for a change that is
 * over as soon as it is made (a key, a typed value, the wheel, a reset). It
 * skips a value `same` finds equal to the one `displayed` shows; with no
 * `same`, every value is reported, even an unchanged one. `extra` goes into
 * the details, such as the `index` of the point that moved.
 */
function createReporter<State extends { value: Value }, Value>(
  context: PrimitiveContext<object, State, string>,
  shown: (current: State) => Value,
  same?: (a: Value, b: Value) => boolean
) {
  const change = createChange(context);
  const state = () => context.store.get() as State;
  const commit = (
    value: Value,
    reason: string,
    event?: Event,
    extra?: object
  ) => {
    dispatch(context, "onValueCommit", value, detailsOf(reason, event, extra));
  };
  const report = (
    value: Value,
    reason: string,
    event?: Event,
    extra?: object
  ) => change("value", value, detailsOf(reason, event, extra));
  const setAtOnce = (
    value: Value,
    reason: string,
    event?: Event,
    extra?: object
  ) => {
    if (same?.(value, shown(state()))) {
      return;
    }
    if (report(value, reason, event, extra)) {
      commit(value, reason, event, extra);
    }
  };
  return { commit, report, setAtOnce, state };
}

/** What a gesture hears, from the press that started it to its release. */
interface GestureHandlers<Data> {
  /** The pointer lifted, or the browser took it over (`canceled`). */
  onEnd: (event: PointerEvent, data: Data, canceled: boolean) => void;
  /** At most once per frame, with the latest pointer event. */
  onMove: (event: PointerEvent, data: Data, sample: PointerSample) => void;
}

/**
 * A primitive's pointer gestures, one at a time. Call `accepts` first, before
 * the primitive's own guards: another pointer pressing while a gesture runs
 * is refused, so a second finger does not take the gesture over, and the
 * same pointer pressing again means its release was missed, so its gesture
 * ends there, through `onStale`. A gesture carries `data` of its own, read
 * back by `active`, and stops when the primitive is destroyed.
 */
function createGestures<Data>(context: {
  onDestroy: (cleanup: () => void) => void;
}) {
  type Running = { data: Data; pointerId: number; stop: () => void };
  let running: Running | null = null;
  context.onDestroy(() => running?.stop());
  return {
    /** Whether `event` may start a gesture, ending a stale one of the same pointer first. */
    accepts(event: PointerEvent, onStale?: (data: Data) => void) {
      const stale = running;
      if (!stale) {
        return true;
      }
      if (stale.pointerId !== event.pointerId) {
        return false;
      }
      running = null;
      stale.stop();
      onStale?.(stale.data);
      return true;
    },
    /** The data of the gesture that runs, if any. */
    active: () => running?.data ?? null,
    /** Follows the press on `el` until it lifts. */
    start(
      el: HTMLElement,
      event: PointerEvent,
      data: Data,
      handlers: GestureHandlers<Data>
    ) {
      running?.stop();
      const entry: Running = {
        data,
        pointerId: event.pointerId,
        stop: () => undefined,
      };
      running = entry;
      entry.stop = bindDrag(el, event, {
        onEnd: (end, canceled) => {
          if (running === entry) {
            running = null;
          }
          handlers.onEnd(end, data, canceled);
        },
        onMove: (sample) => handlers.onMove(sample.event, data, sample),
      });
    },
  };
}

/** The details of a change and of a commit, as the envelope reports them. */
export type { ChangeDetails, CommitDetails } from "@ui-sdk/core";
export {
  type Breakpoint,
  type EnvelopeSnap,
  levelAt,
  polylinePoints,
} from "./geometry";

/**
 * The breakpoint envelope: points to drag, segments to bend, keys, a grid,
 * additions and removals within the least and most points.
 *
 * The points are `{ x, y, curve? }`, each normalized to 0 to 1 on both axes
 * and kept sorted by `x`. A point and a segment are keyed by their `index`, as
 * the items of a collection: the app writes one part for each.
 */

/** Shift with the arrows moves this many steps at once. */
const LARGE_STEP_MULTIPLIER = 10;
/** With Shift held a drag moves this share of the pointer's distance. */
const FINE_RATIO = 0.25;
/** How long a refused action is signalled, long enough for a feedback animation to play. */
const BLOCKED_DURATION_MS = 320;
/** ADSR-shaped: attack to peak, decay to a sustain plateau, release. */
const DEFAULT_VALUE: Breakpoint[] = [
  { x: 0, y: 0.05 },
  { x: 0.15, y: 1 },
  { x: 0.35, y: 0.6 },
  { x: 0.7, y: 0.6 },
  { x: 1, y: 0.05 },
];

export interface EnvelopePrimitiveOptions {
  /** Uncontrolled starting points. Defaults to an ADSR-like shape. */
  defaultValue?: Breakpoint[];
  disabled?: boolean;
  /** How point coordinates are written, e.g. `{ maximumFractionDigits: 2 }`. */
  format?: Intl.NumberFormatOptions;
  locale?: Intl.LocalesArgument;
  /** Ceiling on the number of points; adding is blocked at this count. */
  maxPoints?: number;
  /** Floor on the number of points; removal is blocked at this count. @default 2 */
  minPoints?: number;
  /**
   * Where the points go when a person moves the one at `index`, by a drag or
   * a key, to `to`: the points to hold, as many and in order, or null to leave
   * them as they are. By default the point goes to `to`, between its
   * neighbors. Points that stand for values, such as an ADSR's times and its
   * level, keep a point on its line, put it on its value's step and take the
   * ones after it along.
   */
  movePoint?: (
    points: Breakpoint[],
    index: number,
    to: { x: number; y: number }
  ) => Breakpoint[] | null;
  onValueChange?: (value: Breakpoint[], details: ChangeDetails) => void;
  onValueCommit?: (value: Breakpoint[], details: CommitDetails) => void;
  /** Grid points snap to, in normalized units, one step for both axes or one for each; 0 is no grid. @default 0 */
  snap?: EnvelopeSnap;
  /** Keyboard step on both axes, in normalized units. @default 0.01 */
  step?: number;
  /** The controlled points; leave it out for the envelope to hold its own. */
  value?: Breakpoint[];
}

export interface EnvelopeState {
  /** The point whose removal was just refused, for a short feedback signal. */
  blockedIndex: number | null;
  disabled: boolean;
  /** Where a drag has taken the points, held until release so a controlled value that lags cannot pull them back. */
  draft: Breakpoint[] | null;
  /** The point being dragged, if any. */
  draggingIndex: number | null;
  /** The segment being bent, if any. */
  draggingSegmentIndex: number | null;
  /** The roving tab stop among the points: the key of the point holding it. */
  focused: string | null;
  /** The roving tab stop among the segments' handles. */
  focusedSegment: string | null;
  format: Intl.NumberFormatOptions | undefined;
  /** Whether an addition was just refused, for a short feedback signal. */
  isAddBlocked: boolean;
  locale: Intl.LocalesArgument | undefined;
  maxPoints: number;
  minPoints: number;
  movePoint: EnvelopePrimitiveOptions["movePoint"];
  /** The page's language, once the root is on it: what values are written in when `locale` is not given. */
  pageLocale: string | null;
  snap: EnvelopeSnap;
  step: number;
  /** The points the app holds, or the envelope's own. */
  value: Breakpoint[];
}

/** What a view draws an envelope from. */
export interface EnvelopeSnapshot {
  blockedIndex: number | null;
  disabled: boolean;
  /** Whether a point or a segment is being dragged. */
  dragging: boolean;
  draggingIndex: number | null;
  draggingSegmentIndex: number | null;
  isAddBlocked: boolean;
  minPoints: number;
  /** The `points` of the line's polyline. */
  points: string;
  /** The points as displayed: the dragged ones while a pointer moves them. */
  value: Breakpoint[];
}

const views = new WeakMap<EnvelopeState, EnvelopeSnapshot>();

/** What the parts draw from `state`, worked out once per state. */
export function viewOf(state: EnvelopeState): EnvelopeSnapshot {
  const cached = views.get(state);
  if (cached) {
    return cached;
  }
  const value = state.draft ?? sanitizePoints(state.value);
  const view: EnvelopeSnapshot = {
    blockedIndex: state.blockedIndex,
    disabled: state.disabled,
    dragging:
      state.draggingIndex !== null || state.draggingSegmentIndex !== null,
    draggingIndex: state.draggingIndex,
    draggingSegmentIndex: state.draggingSegmentIndex,
    isAddBlocked: state.isAddBlocked,
    minPoints: state.minPoints,
    points: polylinePoints(value),
    value,
  };
  views.set(state, view);
  return view;
}

const displayed = (state: EnvelopeState) => viewOf(state).value;

/** The state attributes every part carries. */
const stateAttrs = (state: EnvelopeState) => ({
  "data-disabled": state.disabled ? "" : undefined,
  "data-dragging": viewOf(state).dragging ? "" : undefined,
});

/** What a part's className, style and children functions read. */
export interface EnvelopePublicState {
  /** Briefly true after an addition was refused at `maxPoints`. */
  blocked: boolean;
  disabled: boolean;
  /** Whether a point or a segment is being dragged. */
  dragging: boolean;
  /** The points, sorted by `x`. */
  value: Breakpoint[];
}

/** What the line and the fill read: the state and the `points` of their polyline. */
export interface ShapeState extends EnvelopePublicState {
  points: string;
}

/** What a point reads of itself. */
export interface PointState {
  /** Briefly true after a removal was refused at `minPoints`. */
  blocked: boolean;
  disabled: boolean;
  dragging: boolean;
  /** Whether it is part of the line and no handle: hidden, and out of the tab order. */
  fixed: boolean;
  index: number;
  /** Whether the point can be removed now. */
  removable: boolean;
  value: Breakpoint[];
}

/** What a segment reads of itself. */
export interface SegmentState {
  /** The bend, from -1 to 1. */
  curve: number;
  disabled: boolean;
  dragging: boolean;
  /** Whether it joins two points of the same level, so there is nothing to bend. */
  flat: boolean;
  index: number;
  value: Breakpoint[];
}

const publicState = (state: EnvelopeState): EnvelopePublicState => {
  const view = viewOf(state);
  return {
    blocked: view.isAddBlocked,
    disabled: view.disabled,
    dragging: view.dragging,
    value: view.value,
  };
};

const pointState = (state: EnvelopeState, index: number): PointState => {
  const view = viewOf(state);
  const fixed = view.value[index]?.fixed === true;
  return {
    blocked: view.blockedIndex === index,
    disabled: view.disabled,
    dragging: view.draggingIndex === index,
    fixed,
    index,
    removable: !fixed && view.value.length > view.minPoints,
    value: view.value,
  };
};

const segmentState = (state: EnvelopeState, index: number): SegmentState => {
  const view = viewOf(state);
  const from = view.value[index];
  const to = view.value[index + 1];
  return {
    curve: from?.curve ?? 0,
    disabled: view.disabled,
    dragging: view.draggingSegmentIndex === index,
    flat: from && to ? Math.abs(to.y - from.y) < 1e-6 : true,
    index,
    value: view.value,
  };
};

/** What an envelope's `api` gives an adapter. */
export interface EnvelopeApi {
  /** Adds a point at `at`, 0 to 1 of the graph, snapped unless Cmd or Ctrl is held, and moves the tab stop to it; blocked at `maxPoints`. */
  addPoint: (at: { x: number; y: number }, event?: MouseEvent) => void;
  focusPoint: (index: number) => void;
  focusSegment: (index: number) => void;
  /** Handles a key on a point: arrows move it, Delete or Backspace removes it. Returns whether the point took the key. */
  keyPoint: (index: number, event: KeyboardEvent) => boolean;
  /** Handles a key on a segment's handle: Up and Down bend it, Delete or Backspace straightens it. Returns whether it took the key. */
  keySegment: (index: number, event: KeyboardEvent) => boolean;
  /** The element of each point, to move the focus to. */
  points: Map<number, HTMLElement>;
  /** One tab stop among the points, from `createRovingFocus`. */
  pointsRoving: ReturnType<typeof createRovingFocus>;
  /** Starts an Alt press on the graph: a drag bends the segment under the pointer. */
  pressBend: (event: PointerEvent, graph: HTMLElement) => void;
  /** Starts a press on a point: a drag moves it. */
  pressPoint: (
    index: number,
    event: PointerEvent,
    handle: HTMLElement,
    graph: HTMLElement
  ) => void;
  /** Starts a press on a segment's handle: a drag bends it. */
  pressSegment: (
    index: number,
    event: PointerEvent,
    handle: HTMLElement,
    graph: HTMLElement
  ) => void;
  /** Removes a point, and moves the tab stop to the one that takes its place; blocked at `minPoints`. */
  removePoint: (index: number, event: MouseEvent | KeyboardEvent) => void;
  segments: Map<number, HTMLElement>;
  /** One tab stop among the segments' handles. */
  segmentsRoving: ReturnType<typeof createRovingFocus>;
  /** Moves the points from outside, as a property does: no change is reported. */
  set: (points: Breakpoint[]) => void;
  /** Straightens the segment under `at`, if there is one. */
  straightenAt: (at: { x: number; y: number }, event: MouseEvent) => void;
  /** Straightens a segment, as a double click or Delete on its handle does. */
  straightenSegment: (index: number, event: MouseEvent | KeyboardEvent) => void;
  /** The points as displayed. */
  value: () => Breakpoint[];
}

/** The props every part takes. */
interface PartProps {
  id?: string;
}

/** The props of a point. */
interface PointProps extends PartProps {
  getAriaValueText?: (point: Breakpoint, index: number) => string;
  index: number;
}

/** The props of a segment's handle: the index of the point it leaves from. */
interface SegmentProps extends PartProps {
  getAriaValueText?: (curve: number, index: number) => string;
  index: number;
}

/** The props of a drawing part. */
interface ShapeProps extends PartProps {
  strokeWidth?: number;
}

/** The envelope's slots, by name, with the props and the public state of each. */
export type EnvelopeSlots = {
  fill: SlotDefinition<EnvelopeState, EnvelopeApi, ShapeProps, ShapeState>;
  graph: SlotDefinition<
    EnvelopeState,
    EnvelopeApi,
    PartProps,
    EnvelopePublicState
  >;
  line: SlotDefinition<EnvelopeState, EnvelopeApi, ShapeProps, ShapeState>;
  point: SlotDefinition<EnvelopeState, EnvelopeApi, PointProps, PointState>;
  root: SlotDefinition<
    EnvelopeState,
    EnvelopeApi,
    PartProps,
    EnvelopePublicState
  >;
  segment: SlotDefinition<
    EnvelopeState,
    EnvelopeApi,
    SegmentProps,
    SegmentState
  >;
};

/**
 * The type of `envelope`, written out: the kernel's own types its inferred type
 * would name are not exported, so a declaration could not print it.
 */
export interface EnvelopePrimitive {
  options: Record<string, PropSpec> | undefined;
  slots: EnvelopeSlots;
  (
    initialOptions: EnvelopePrimitiveOptions & { id: string }
  ): Omit<PrimitiveInstance, "api" | "get" | "types"> & {
    api: EnvelopeApi;
    get: () => EnvelopeState;
    types: {
      api: EnvelopeApi;
      options: EnvelopePrimitiveOptions;
      slots: EnvelopeSlots;
      state: EnvelopeState;
    };
  };
}

const GRAPH = '[data-slot="envelope-graph"]';

/** The graph a point or a segment is dragged over, found from the point's element. */
const graphOf = (el: HTMLElement | undefined) =>
  el?.closest('[data-slot="envelope"]')?.querySelector<HTMLElement>(GRAPH) ??
  undefined;

/** A pointer's place in the graph, 0 to 1 from the left and from the bottom, from the graph's box as the gesture measured it, or null while it has no size. */
function pointOf(event: MouseEvent, rect: DOMRect) {
  if (rect.width <= 0 || rect.height <= 0) {
    return null;
  }
  return {
    x: (event.clientX - rect.left) / rect.width,
    y: 1 - (event.clientY - rect.top) / rect.height,
  };
}

/** What a drawing part is: an `<svg>` over the graph, stretched to it, holding one polyline. */
const shapeAttrs = (state: EnvelopeState) => ({
  ...stateAttrs(state),
  "aria-hidden": "true",
  preserveAspectRatio: "none",
  style: css({
    height: "100%",
    inset: "0",
    position: "absolute",
    width: "100%",
  }),
  viewBox: "0 0 100 100",
});

/** One pointer gesture: a point moved, a segment bent by its handle, or one bent by an Alt drag on the graph. */
interface Gesture {
  changed: boolean;
  /** While Shift is held: where the pointer and the point were when it went down. */
  fine: { pointer: { x: number; y: number }; point: Breakpoint } | null;
  index: number;
  kind: "bend" | "point" | "segment";
  /** For a bend: where the segment's midpoint and the pointer were at the press. */
  startLevel: number;
  startY: number;
}

/** The state an options object asks for, with the defaults of the envelope. */
const stateOf = (options: EnvelopePrimitiveOptions) => ({
  disabled: options.disabled ?? false,
  format: options.format,
  locale: options.locale,
  maxPoints: options.maxPoints ?? Number.POSITIVE_INFINITY,
  minPoints: options.minPoints ?? 2,
  movePoint: options.movePoint,
  snap: options.snap ?? 0,
  step: options.step ?? 0.01,
});

export const envelope: EnvelopePrimitive = definePrimitive({
  agent: { actions: ["addPoint", "removePoint"] },
  api: (context) => {
    const { commit, report, state } = createReporter(context, displayed);
    const set = (next: Partial<EnvelopeState>) => context.store.set(next);
    const gestures = createGestures<Gesture>(context);
    const points = new Map<number, HTMLElement>();
    const segments = new Map<number, HTMLElement>();
    const pointsRoving = createRovingFocus(context, {
      // A fixed point has no handle to focus.
      focusable: (item) => !displayed(state())[Number(item.props.index)]?.fixed,
      key: "focused",
      // Home, End and Page Up and Down move between the handles: the arrows move the point.
      move: (event, { from, items }) => {
        const at = items.findIndex((item) => item.key === from.key);
        const target = {
          End: items.at(-1),
          Home: items[0],
          PageDown: items[Math.max(0, at - 1)],
          PageUp: items[Math.min(items.length - 1, at + 1)],
        }[event.key];
        return target?.key;
      },
      slot: "point",
    });
    const segmentsRoving = createRovingFocus(context, {
      key: "focusedSegment",
      orientation: () => "horizontal",
      slot: "segment",
    });

    /** Proposes the points; keeps them unless refused, and says whether they changed. */
    const propose = (
      next: Breakpoint[],
      reason: string,
      event: Event,
      index: number
    ) => {
      if (
        samePoints(next, displayed(state())) ||
        !report(next, reason, event, { index })
      ) {
        return false;
      }
      if (gestures.active()) {
        set({ draft: next });
      }
      return true;
    };
    /** A change that is over as soon as it is made: keys, additions, removals, straightening. */
    const settle = (
      next: Breakpoint[],
      reason: string,
      event: Event,
      index: number
    ) => {
      if (propose(next, reason, event, index)) {
        commit(next, reason, event, { index });
        return true;
      }
      return false;
    };

    /** The points with one moved where `movePoint` puts it, by default clamped between its neighbors, or null: a fixed point does not move. */
    const moved = (index: number, target: { x: number; y: number }) => {
      const current = state();
      const base = displayed(current);
      if (base[index]?.fixed) {
        return null;
      }
      if (current.movePoint) {
        const next = current.movePoint(base, index, target);
        return next ? sanitizePoints(next) : null;
      }
      const clamped = clampToNeighbors(base, index, target);
      if (!clamped) {
        return null;
      }
      const next = [...base];
      next[index] = { ...base[index], ...clamped };
      return next;
    };

    /** The points with the segment leaving `index` bent, or null. */
    const bent = (index: number, curve: number) => {
      const base = displayed(state());
      const point = base[index];
      if (!(point && base[index + 1])) {
        return null;
      }
      const { curve: _previous, ...rest } = point;
      const next = [...base];
      const value = clamp(curve, -1, 1);
      next[index] =
        Math.abs(value) < CURVE_EPSILON ? rest : { ...rest, curve: value };
      return next;
    };

    // A refused action is cleared, then signalled on the next frame, so a
    // feedback animation replays even when it is refused twice in a row.
    const timers = { add: 0, point: 0 };
    const frames = { add: 0, point: 0 };
    const signal = (kind: "add" | "point", on: Partial<EnvelopeState>) => {
      const off =
        kind === "add" ? { isAddBlocked: false } : { blockedIndex: null };
      clearTimeout(timers[kind]);
      cancelAnimationFrame(frames[kind]);
      set(off);
      frames[kind] = requestAnimationFrame(() => {
        set(on);
        timers[kind] = window.setTimeout(() => set(off), BLOCKED_DURATION_MS);
      });
    };
    context.onDestroy(() => {
      for (const kind of ["add", "point"] as const) {
        clearTimeout(timers[kind]);
        cancelAnimationFrame(frames[kind]);
      }
    });

    /** Removes a point; blocked at `minPoints`, and for a fixed one. Says whether it went. */
    const remove = (index: number, event: MouseEvent | KeyboardEvent) => {
      const current = state();
      const base = displayed(current);
      if (current.disabled || base[index]?.fixed) {
        return false;
      }
      if (base.length <= current.minPoints) {
        signal("point", { blockedIndex: index });
        return false;
      }
      return settle(
        base.filter((_, i) => i !== index),
        "remove",
        event,
        index
      );
    };

    const focusPoint = (index: number) => {
      pointsRoving.focus(String(index));
      // The web adapter draws its points itself, where the roving focus does not find one just added: the point takes the focus, and with it the tab stop.
      setTimeout(() => {
        const el = points.get(index);
        if (el && !el.contains(el.ownerDocument.activeElement)) {
          el.focus();
        }
      });
    };

    const straightenSegment = (
      index: number,
      event: MouseEvent | KeyboardEvent
    ) => {
      if (state().disabled) {
        return;
      }
      const next = bent(index, 0);
      if (next) {
        settle(next, "curve", event, index);
      }
    };

    /** Ends a gesture, committing it if it changed the points. */
    const finish = (gesture: Gesture, end: PointerEvent) => {
      const settled = displayed(state());
      set({ draft: null, draggingIndex: null, draggingSegmentIndex: null });
      if (gesture.changed) {
        commit(settled, gesture.kind === "point" ? "drag" : "curve", end, {
          index: gesture.index,
        });
      }
    };

    /** Whether a press may start a gesture, ending a stale one of the same pointer first. */
    const accepts = (event: PointerEvent) =>
      !state().disabled &&
      event.button === 0 &&
      gestures.accepts(event, (stale) => finish(stale, event));

    const begin = (
      index: number,
      kind: Gesture["kind"],
      extra: Partial<Gesture> = {}
    ) => {
      set(
        kind === "point"
          ? { draggingIndex: index }
          : { draggingSegmentIndex: index }
      );
      return {
        changed: false,
        fine: null,
        index,
        kind,
        startLevel: 0,
        startY: 0,
        ...extra,
      } satisfies Gesture;
    };

    return {
      addPoint: (at: { x: number; y: number }, event?: MouseEvent) => {
        const current = state();
        if (current.disabled) {
          return;
        }
        // An agent writes the place by hand, and can leave it out.
        const given: Partial<typeof at> | undefined = at;
        if (typeof given?.x !== "number" || typeof given.y !== "number") {
          throw new Error(
            'addPoint takes a place on the graph, such as { "x": 0.5, "y": 0.8 }.'
          );
        }
        const base = displayed(current);
        if (base.length >= current.maxPoints) {
          signal("add", { isAddBlocked: true });
          return;
        }
        const free = event?.metaKey || event?.ctrlKey;
        const { index, value } = insertPoint(
          base,
          free ? at : snapPoint(at, current.snap)
        );
        if (settle(value, "add", event ?? new Event("add"), index)) {
          focusPoint(index);
        }
      },
      focusPoint,
      pointsRoving,
      segmentsRoving,
      focusSegment: (index: number) => {
        const last = Math.max(0, displayed(state()).length - 2);
        segmentsRoving.focus(String(clamp(index, 0, last)));
      },
      keyPoint: (index: number, event: KeyboardEvent) => {
        const current = state();
        const point = displayed(current)[index];
        if (current.disabled || !point || point.fixed) {
          return false;
        }
        if (event.key === "Delete" || event.key === "Backspace") {
          remove(index, event);
          return true;
        }
        const distance =
          current.step * (event.shiftKey ? LARGE_STEP_MULTIPLIER : 1);
        const target = {
          ArrowDown: { x: point.x, y: point.y - distance },
          ArrowLeft: { x: point.x - distance, y: point.y },
          ArrowRight: { x: point.x + distance, y: point.y },
          ArrowUp: { x: point.x, y: point.y + distance },
        }[event.key];
        if (!target) {
          return false;
        }
        const next = moved(index, target);
        if (next) {
          settle(next, "keyboard", event, index);
        }
        return true;
      },
      keySegment: (index: number, event: KeyboardEvent) => {
        const current = state();
        const left = displayed(current)[index];
        const right = displayed(current)[index + 1];
        if (
          current.disabled ||
          !(left && right) ||
          Math.abs(right.y - left.y) < 1e-6
        ) {
          return false;
        }
        if (event.key === "Delete" || event.key === "Backspace") {
          straightenSegment(index, event);
          return true;
        }
        const delta = curveKeyDelta(event, left, right, current.step);
        if (delta === null) {
          return false;
        }
        const next = bent(index, (left.curve ?? 0) + delta);
        if (next) {
          settle(next, "curve", event, index);
        }
        return true;
      },
      points,
      pressBend: (event: PointerEvent, graph: HTMLElement) => {
        if (!(event.altKey && accepts(event))) {
          return;
        }
        // Measured once, before the gesture writes anything: read on each move, after the curve moved, it made the browser lay the page out every frame. A bend reads only its height, which a scroll leaves as it is.
        const rect = graph.getBoundingClientRect();
        const at = pointOf(event, rect);
        const base = displayed(state());
        const index = at ? segmentNear(base, at.x, at.y) : null;
        const from = base[index ?? 0];
        const to = base[(index ?? 0) + 1];
        if (index === null || !(from && to)) {
          return;
        }
        const gesture = begin(index, "bend", {
          startLevel: levelAt(from, to, 0.5),
          startY: event.clientY,
        });
        gestures.start(graph, event, gesture, {
          onEnd: (end) => finish(gesture, end),
          onMove: (move) => {
            const now = displayed(state());
            const left = now[index];
            const right = now[index + 1];
            if (rect.height <= 0 || !(left && right)) {
              return;
            }
            const curve = curveForMidpoint(
              left,
              right,
              gesture.startLevel + (gesture.startY - move.clientY) / rect.height
            );
            const next = curve === null ? null : bent(index, curve);
            if (next && propose(next, "curve", move, index)) {
              gesture.changed = true;
            }
          },
        });
      },
      pressPoint: (
        index: number,
        event: PointerEvent,
        handle: HTMLElement,
        graph: HTMLElement
      ) => {
        if (!accepts(event)) {
          return;
        }
        // Alt and a press removes the point, as in a DAW's automation lane.
        if (event.altKey) {
          remove(index, event);
          return;
        }
        const box = measuredBox(graph);
        box.get();
        const gesture = begin(index, "point");
        gestures.start(handle, event, gesture, {
          onEnd: (end) => {
            box.stop();
            finish(gesture, end);
          },
          onMove: (move) => {
            const pointer = pointOf(move, box.get());
            if (!pointer) {
              return;
            }
            let target = pointer;
            if (move.shiftKey) {
              gesture.fine ??= {
                point: displayed(state())[index] ?? pointer,
                pointer,
              };
              const { fine } = gesture;
              target = {
                x: fine.point.x + (pointer.x - fine.pointer.x) * FINE_RATIO,
                y: fine.point.y + (pointer.y - fine.pointer.y) * FINE_RATIO,
              };
            } else {
              gesture.fine = null;
              if (!(move.metaKey || move.ctrlKey)) {
                target = snapPoint(pointer, state().snap);
              }
            }
            const next = moved(index, target);
            if (next && propose(next, "drag", move, index)) {
              gesture.changed = true;
            }
          },
        });
      },
      pressSegment: (
        index: number,
        event: PointerEvent,
        handle: HTMLElement,
        graph: HTMLElement
      ) => {
        const base = displayed(state());
        const from = base[index];
        const to = base[index + 1];
        if (
          !(from && to) ||
          Math.abs(to.y - from.y) < 1e-6 ||
          !accepts(event)
        ) {
          return;
        }
        const box = measuredBox(graph);
        box.get();
        const gesture = begin(index, "segment");
        gestures.start(handle, event, gesture, {
          onEnd: (end) => {
            box.stop();
            finish(gesture, end);
          },
          onMove: (move) => {
            const now = displayed(state());
            const left = now[index];
            const right = now[index + 1];
            const rect = box.get();
            if (!(left && right) || rect.height <= 0) {
              return;
            }
            const curve = curveForMidpoint(
              left,
              right,
              1 - (move.clientY - rect.top) / rect.height
            );
            const next = curve === null ? null : bent(index, curve);
            if (next && propose(next, "curve", move, index)) {
              gesture.changed = true;
            }
          },
        });
      },
      removePoint: (index: number, event: MouseEvent | KeyboardEvent) => {
        if (typeof index !== "number") {
          throw new Error("removePoint takes a point's place, counted from 0.");
        }
        if (remove(index, event)) {
          focusPoint(Math.min(index, displayed(state()).length - 1));
        }
      },
      segments,
      set: (value: Breakpoint[]) => set({ value }),
      straightenAt: (at: { x: number; y: number }, event: MouseEvent) => {
        const index = segmentNear(displayed(state()), at.x, at.y);
        if (index !== null) {
          straightenSegment(index, event);
        }
      },
      straightenSegment,
      value: () => displayed(state()),
    };
  },
  controlled: ["value"],
  name: "envelope",
  options: {
    defaultValue: "value",
    disabled: "boolean",
    format: "value",
    locale: "value",
    maxPoints: "number",
    minPoints: "number",
    // A function read for its result: "callback" would make it an event in Vue.
    movePoint: "value",
    onValueChange: "callback",
    onValueCommit: "callback",
    snap: "value",
    step: "number",
    value: "value",
  },
  slots: (slot) => ({
    fill: slot<ShapeProps, ShapeState>({
      attrs: shapeAttrs,
      props: { strokeWidth: "number" },
      state: (state: EnvelopeState) => {
        const { points } = viewOf(state);
        return {
          ...publicState(state),
          // Closed down to the baseline.
          points: points ? `${points} 100,100 0,100` : "",
        };
      },
    }),
    graph: slot<object, EnvelopePublicState>({
      attrs: (state: EnvelopeState) => ({
        ...stateAttrs(state),
        "data-blocked": state.isAddBlocked ? "" : undefined,
      }),
      on: {
        // A double click adds a point; with Alt it straightens the segment under it.
        dblclick: (event, { api, el }) => {
          const at = el ? pointOf(event, el.getBoundingClientRect()) : null;
          if (!at) {
            return;
          }
          if (event.altKey) {
            api.straightenAt(at, event);
            return;
          }
          api.addPoint(at, event);
        },
        // With Alt held, a drag bends the segment under the pointer.
        pointerdown: (event, { api, el, store }) => {
          if (
            !el ||
            store.get().disabled ||
            !event.altKey ||
            event.button !== 0
          ) {
            return;
          }
          event.preventDefault();
          api.pressBend(event, el);
        },
      },
      state: (state: EnvelopeState) => publicState(state),
    }),
    line: slot<ShapeProps, ShapeState>({
      attrs: shapeAttrs,
      props: { strokeWidth: "number" },
      state: (state: EnvelopeState) => ({
        ...publicState(state),
        points: viewOf(state).points,
      }),
    }),
    point: slot<PointProps, PointState>({
      selects: selects({ focused: ({ key }) => [key, null] }),
      attrs: (state: EnvelopeState, part) => {
        const { props } = part;
        const index = Number(props.index);
        const point = displayed(state)[index];
        const current = pointState(state, index);
        return {
          ...stateAttrs(state),
          "aria-disabled": state.disabled ? "true" : undefined,
          "aria-valuemax": "1",
          "aria-valuemin": "0",
          "aria-valuenow": point ? String(point.y) : undefined,
          "aria-valuetext": point
            ? (props.getAriaValueText?.(point, index) ??
              (() => {
                const locale = localeOf(state);
                const formatter = numberFormatter(locale, state.format);
                return new Intl.ListFormat(locale, {
                  style: "short",
                  type: "unit",
                }).format([
                  formatter.format(point.x),
                  formatter.format(point.y),
                ]);
              })())
            : undefined,
          "data-blocked": current.blocked ? "" : undefined,
          // The point says it is dragged when it is the one, as its state does: the others stay as they are.
          "data-dragging": current.dragging ? "" : undefined,
          "data-index": String(index),
          "data-removable": current.removable ? "" : undefined,
          // A fixed point is part of the line, with no handle to show.
          hidden: current.fixed ? "" : undefined,
          role: "slider",
          style: css({
            bottom: `${(point?.y ?? 0) * 100}%`,
            left: `${(point?.x ?? 0) * 100}%`,
            position: "absolute",
            "touch-action": "none",
            transform: "translate(-50%, 50%)",
          }),
          tabindex: part.api.pointsRoving.tabIndex(state, part),
        };
      },
      bind: (el, part) => {
        const index = Number(part.props.index);
        part.api.points.set(index, el);
        const leave = part.api.pointsRoving.bind(el, part);
        return () => {
          part.api.points.delete(index);
          leave();
        };
      },
      on: {
        // A double click removes the point.
        dblclick: (event, { api, props }) => {
          event.stopPropagation();
          api.removePoint(Number(props.index), event);
        },
        keydown: (event, { api, el, props, store }) => {
          if (store.get().disabled) {
            return;
          }
          const index = Number(props.index);
          if (event.key === "Delete" || event.key === "Backspace") {
            event.preventDefault();
            api.removePoint(index, event);
            return;
          }
          // The points share one tab stop: these keys move between them.
          if (el && api.pointsRoving.keydown(event, el)) {
            event.preventDefault();
            return;
          }
          if (api.keyPoint(index, event)) {
            event.preventDefault();
          }
        },
        pointerdown: (event, { api, el, props, store }) => {
          if (store.get().disabled || event.button !== 0) {
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          const index = Number(props.index);
          // Alt and a click removes the point, as in a DAW's automation lane.
          if (event.altKey) {
            api.removePoint(index, event);
            return;
          }
          const graph = graphOf(el);
          if (!(el && graph)) {
            return;
          }
          el.focus({
            focusVisible: false,
            preventScroll: true,
          } as FocusOptions);
          api.pressPoint(index, event, el, graph);
        },
      },
      present: (state: EnvelopeState, { props }) =>
        Number(props.index) < displayed(state).length,
      // A formatter, read for its result: "callback" would make it an event in Vue.
      props: { getAriaValueText: "value", index: "key" },
      state: (state: EnvelopeState, { props }) =>
        pointState(state, Number(props.index)),
    }),
    root: slot<object, EnvelopePublicState>({
      attrs: (state: EnvelopeState) => ({
        ...stateAttrs(state),
        style: css({ position: "relative" }),
      }),
      bind: (el, part) => bindPageLocale(el, part.store),
      state: (state: EnvelopeState) => publicState(state),
    }),
    segment: slot<SegmentProps, SegmentState>({
      selects: selects({ focusedSegment: ({ key }) => [key, null] }),
      attrs: (state: EnvelopeState, part) => {
        const { props } = part;
        const index = Number(props.index);
        const value = displayed(state);
        const from = value[index];
        const to = value[index + 1];
        const current = segmentState(state, index);
        const midX = from && to ? (from.x + to.x) / 2 : 0;
        const midY = from && to ? levelAt(from, to, 0.5) : 0;
        return {
          ...stateAttrs(state),
          "aria-disabled": state.disabled || current.flat ? "true" : undefined,
          "aria-valuemax": "1",
          "aria-valuemin": "-1",
          "aria-valuenow": String(current.curve),
          "aria-valuetext": props.getAriaValueText
            ? props.getAriaValueText(current.curve, index)
            : String(Math.round(current.curve * 100) / 100),
          "data-curve": String(current.curve),
          // The segment says it is dragged when it is the one, as its state does.
          "data-dragging": current.dragging ? "" : undefined,
          "data-flat": current.flat ? "" : undefined,
          "data-index": String(index),
          role: "slider",
          style: css({
            bottom: `${midY * 100}%`,
            left: `${midX * 100}%`,
            position: "absolute",
            "touch-action": "none",
            transform: "translate(-50%, 50%)",
          }),
          tabindex: part.api.segmentsRoving.tabIndex(state, part),
        };
      },
      bind: (el, part) => {
        const index = Number(part.props.index);
        part.api.segments.set(index, el);
        const leave = part.api.segmentsRoving.bind(el, part);
        return () => {
          part.api.segments.delete(index);
          leave();
        };
      },
      on: {
        // A double click straightens the segment.
        dblclick: (event, { api, props }) => {
          event.stopPropagation();
          api.straightenSegment(Number(props.index), event);
        },
        keydown: (event, { api, el, props, store }) => {
          if (store.get().disabled) {
            return;
          }
          const index = Number(props.index);
          if (el && api.segmentsRoving.keydown(event, el)) {
            event.preventDefault();
            return;
          }
          if (api.keySegment(index, event)) {
            event.preventDefault();
          }
        },
        pointerdown: (event, { api, el, props, store }) => {
          const index = Number(props.index);
          const { flat } = segmentState(store.get(), index);
          if (store.get().disabled || flat || event.button !== 0) {
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          const graph = graphOf(el);
          if (!(el && graph)) {
            return;
          }
          el.focus({
            focusVisible: false,
            preventScroll: true,
          } as FocusOptions);
          api.pressSegment(index, event, el, graph);
        },
      },
      present: (state: EnvelopeState, { props }) =>
        Number(props.index) < displayed(state).length - 1,
      props: { getAriaValueText: "value", index: "key" },
      state: (state: EnvelopeState, { props }) =>
        segmentState(state, Number(props.index)),
    }),
  }),
  state: (options: EnvelopePrimitiveOptions): EnvelopeState => ({
    ...stateOf(options),
    blockedIndex: null,
    draft: null,
    draggingIndex: null,
    draggingSegmentIndex: null,
    focused: null,
    focusedSegment: null,
    isAddBlocked: false,
    pageLocale: null,
    value: options.value ?? options.defaultValue ?? DEFAULT_VALUE,
  }),
  // What the options give, not the tab stops the parts moved.
  sync: (options: EnvelopePrimitiveOptions) =>
    options.value === undefined
      ? stateOf(options)
      : { ...stateOf(options), value: options.value },
});
