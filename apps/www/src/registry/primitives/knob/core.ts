import type { ChangeDetails, CommitDetails } from "@ui-sdk/core";
import {
  announce,
  bindDrag,
  createChange,
  createCommit,
  createInlineEdit,
  css,
  definePrimitive,
  isRTL,
  type PrimitiveInstance,
  type PropSpec,
  type SlotDefinition,
} from "@ui-sdk/core";
import {
  clamp,
  formatNumber,
  fractionOf,
  type NumberFormat,
  type NumberScale,
  parseNumber,
  scrubTo,
  stepBy,
  stepFromKey,
  valueAt,
} from "@ui-sdk/core/number";

/** Text that is a number and nothing else, read when no `parse` is given and the locale's reading fails: `2.5`, `2,5`. */
const PLAIN_NUMBER = /^\s*[-+]?\d+(?:[.,]\d+)?\s*$/;

/** The keys on the knob that type its value in the readout. */
const EDIT_KEYS = new Set(["Enter", "F2"]);

/** The pointer gesture that runs: one at a time. */
type Running = { data: Gesture; pointerId: number; stop: () => void };

/** A native input inside its part: it keeps the focus, the keys and the name, and draws nothing. */
const hiddenInput = {
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  margin: 0,
  padding: 0,
  border: 0,
  opacity: 0,
  overflow: "hidden",
  "clip-path": "inset(50%)",
  "white-space": "nowrap",
};

/** How a drag turns a knob: up and down, around its centre, or by the turns of the pointer. */
/** The details of a change and of a commit, as the knob reports them. */
export type { ChangeDetails, CommitDetails } from "@ui-sdk/core";

export type KnobDragMode = "circular" | "revolution" | "vertical";

/** Center of the 48 by 48 viewBox the arcs are drawn in. */
const VIEWBOX_CENTER = 24;
/** Gap at the bottom of the dial: the sweep runs clockwise from bottom-left to bottom-right. */
const ANGLE_GAP_RAD = Math.PI / 5;
const TAU = Math.PI * 2;
const toDegrees = (radians: number) => (radians * 180) / Math.PI;
/** Rotation at `min`, in degrees clockwise from 12 o'clock. */
export const START_ANGLE = 90 + toDegrees(Math.PI / 2 + ANGLE_GAP_RAD);
/** Rotation travelled from `min` to `max`, in degrees. */
export const SWEEP_ANGLE = toDegrees(TAU - 2 * ANGLE_GAP_RAD);
/** Outer edge of the arcs in the viewBox; each stroke is centered inside it. */
const ARC_OUTER_RADIUS = 23;
/** The width of the track and indicator arcs in the 48 by 48 view box, unless given. */
export const DEFAULT_ARC_STROKE_WIDTH = 3;
/** Vertical drag: pointer travel, in px, for the whole `min` to `max` range. */
const VERTICAL_DRAG_RANGE_PX = 150;
/** Circular drag: inside this fraction of the diameter the angle is synced but not accumulated, so crossing the hub does not jump. */
const CENTER_DEAD_ZONE_REL = 0.08;
/** The smallest the hub's dead zone may be, in px, however small the knob. */
const CENTER_DEAD_ZONE_MIN_PX = 2;
/** A press that moves less than this is a tap; two quick taps reset the value. */
const TAP_MAX_MOVE_PX = 12;
/** The longest two taps may be apart, in ms, to count as a double tap. */
const DOUBLE_TAP_MAX_MS = 320;
/** A wheel movement smaller than this is ignored. */
const WHEEL_DELTA_EPSILON = 0.1;
/** A run of the wheel ends this long after its last notch, in ms: its notches are one change, committed then, as ui-sdk's number input does. */
const WHEEL_RUN_MS = 300;
/**
 * Events the readout and its field took. React hands each part the native event and goes on through the handlers of the
 * parts around it whatever the readout stopped, so the control leaves an event found here: a double click on the
 * readout opens it and does not reset, a key typed in its field is text.
 */
const readoutEvents = new WeakSet<Event>();
/** Holding Shift turns the knob this much slower than the pointer moves. */
const FINE_DRAG = 0.25;
/** On a scale that is not linear, a key or wheel notch moves this share of the travel. */
const POSITION_STEP = 0.01;
/** On a scale that is not linear, a large step moves this share of the travel. */
const LARGE_POSITION_STEP = 0.1;

export interface KnobPrimitiveOptions {
  /** Value the indicator arc grows from, such as `0` on a -1 to 1 pan. Defaults to `min`. */
  anchor?: number;
  /** Uncontrolled starting value, and what a reset returns to; defaults to the middle of the travel. */
  defaultValue?: number;
  disabled?: boolean;
  /** @default "circular" */
  dragMode?: KnobDragMode;
  /** Lets the reader type the value into the readout: a double click on it, or Enter or F2 on the knob. */
  editable?: boolean;
  /** How the value is written, e.g. `{ maximumFractionDigits: 1 }`. */
  format?: NumberFormat;
  /** Step for Page Up, Page Down and Shift with the arrow keys. @default 10 */
  largeStep?: number;
  locale?: Intl.LocalesArgument;
  /** @default 100 */
  max?: number;
  /** @default 0 */
  min?: number;
  /** The form field's name, which the native input carries. */
  name?: string;
  onValueChange?: (value: number, details: ChangeDetails) => void;
  onValueCommit?: (value: number, details: CommitDetails) => void;
  /**
   * Reads what is typed into the readout, as a parameter's `parse` does:
   * `2 kHz`, `2k`, `1,5 kHz` in French. Text it gives no number for is
   * refused, and the number it gives is taken as it is, held to the range:
   * the app snaps it. Without it, the readout takes a number in the locale.
   */
  parse?: (text: string) => number | undefined;
  /** `"linear"`, `"log"`, or a `{ to, from }` pair that maps values into an even space and back. @default "linear" */
  scale?: NumberScale;
  /** @default 1 */
  step?: number;
  /** The controlled value; leave it out for the knob to hold its own. */
  value?: number;
  /**
   * Turns the dial all the way round from 12 o'clock, as an angle does: `max`
   * is `min` again, so a step past one end lands on the other, a drag goes on
   * round and a value out of the range is brought back into it (370° is 10°).
   */
  wrap?: boolean;
}

export interface KnobState {
  anchor: number | undefined;
  defaultValue: number | undefined;
  disabled: boolean;
  /** Where a drag has taken the value, held until release so a controlled value that lags cannot pull the knob back. */
  draft: number | null;
  dragging: boolean;
  dragMode: KnobDragMode;
  /** Whether the readout can be typed into. */
  editable: boolean;
  /** The part being typed into, or `null`: the readout's id while it is. */
  editing: string | null;
  format: NumberFormat | undefined;
  /** Whether the text typed was refused, until it is typed again or the readout is left. */
  invalid: boolean;
  /** Whether a label part names the knob. */
  labelled: boolean;
  largeStep: number;
  locale: Intl.LocalesArgument | undefined;
  max: number;
  min: number;
  name: string | undefined;
  parse: ((text: string) => number | undefined) | undefined;
  scale: NumberScale;
  step: number;
  /** The value the app holds, or the knob's own. */
  value: number;
  /** Whether the dial goes all the way round, `max` being `min` again. */
  wrap: boolean;
}

/** What a view draws a knob from. */
export interface KnobSnapshot {
  anchor: number | undefined;
  /** Indicator arc origin, 0 to 1 along the sweep. */
  anchorPercent: number;
  /** Rotation in degrees, clockwise from 12 o'clock. */
  angle: number;
  disabled: boolean;
  dragging: boolean;
  dragMode: KnobDragMode;
  /** The value as text, with `format` and `locale`. */
  formatted: string;
  largeStep: number;
  max: number;
  min: number;
  /** Value position, 0 to 1 along the sweep. */
  percent: number;
  scale: NumberScale;
  step: number;
  /** The value as displayed: the dragged one while a pointer turns the knob. */
  value: number;
  /** Whether the dial goes all the way round from 12 o'clock. */
  wrap: boolean;
}

const range = (state: {
  largeStep?: number;
  max: number;
  min: number;
  step: number;
}) => ({
  largeStep: state.largeStep,
  max: state.max,
  min: state.min,
  step: state.step,
});

/** The value a fresh knob holds: the middle of its travel, on its scale and its grid. */
function middleOf(state: KnobState) {
  return scrubTo(valueAt(0.5, state, state.scale), range(state)).value;
}

/** What a reset returns to. */
const resetValue = (state: KnobState) => state.defaultValue ?? middleOf(state);

/** On a dial that goes round, `value` brought into `min` up to, not including, `max`. */
function roundOf(state: KnobState, value: number) {
  const span = state.max - state.min;
  return state.min + ((((value - state.min) % span) + span) % span);
}

/** The highest value the knob takes: `max`, or round the dial, where `max` is `min` again, the last step before it. */
const highest = (state: KnobState) =>
  state.wrap ? state.max - state.step : state.max;

/** Where the dial starts and how far it turns, in degrees clockwise from 12 o'clock. */
const dialOf = (wrap: boolean) =>
  wrap ? { start: 0, sweep: 360 } : { start: START_ANGLE, sweep: SWEEP_ANGLE };

const onGrid = (state: KnobState, raw: number) => {
  if (!state.wrap) {
    return scrubTo(raw, range(state)).value;
  }
  // On the grid, then round again: a value that rounds up to `max` is `min`.
  return roundOf(state, scrubTo(roundOf(state, raw), range(state)).value);
};

const displayed = (state: KnobState) =>
  state.draft ??
  (state.wrap
    ? roundOf(state, state.value)
    : clamp(state.value, state.min, state.max));

const views = new WeakMap<KnobState, KnobSnapshot>();

/** A value typed into the readout: read by `parse` when it is given, as the locale writes a number otherwise; `undefined` for text that is no number. */
function typedValue(state: KnobState, text: string) {
  // The text the readout opened on, left as it was: the value as it is.
  if (text.trim() === viewOf(state).formatted.trim()) {
    return displayed(state);
  }
  if (state.parse) {
    const read = state.parse(text);
    return read !== undefined && Number.isFinite(read) ? read : undefined;
  }
  const read =
    parseNumber(
      text,
      state.locale as string | undefined,
      typeof state.format === "function" ? undefined : state.format
    ) ??
    (PLAIN_NUMBER.test(text)
      ? Number.parseFloat(text.replace(",", "."))
      : null);
  return read !== null && Number.isFinite(read) ? read : undefined;
}

/** What the readout takes, said as what is typed is refused: "Type a value from 20 Hz to 20 kHz." */
const rangeHint = (state: KnobState) => {
  const write = (value: number) =>
    formatNumber(value, state.locale as string | undefined, state.format);
  return `Type a value from ${write(state.min)} to ${write(state.max)}.`;
};

/** What the parts draw from `state`, worked out once per state. */
export function viewOf(state: KnobState): KnobSnapshot {
  const cached = views.get(state);
  if (cached) {
    return cached;
  }
  const value = displayed(state);
  const percent = fractionOf(value, state, state.scale);
  const view: KnobSnapshot = {
    anchor: state.anchor,
    anchorPercent:
      state.anchor === undefined
        ? 0
        : fractionOf(state.anchor, state, state.scale),
    angle: dialOf(state.wrap).start + percent * dialOf(state.wrap).sweep,
    disabled: state.disabled,
    dragMode: state.dragMode,
    dragging: state.dragging,
    formatted: formatNumber(
      value,
      state.locale as string | undefined,
      state.format
    ),
    largeStep: state.largeStep,
    max: state.max,
    min: state.min,
    percent,
    scale: state.scale,
    step: state.step,
    value,
    wrap: state.wrap,
  };
  views.set(state, view);
  return view;
}

/**
 * The value one notch from `current`: a step on a linear scale, a share of
 * the travel on any other, and always at least one step.
 */
function notch(
  state: KnobState,
  current: number,
  direction: -1 | 1,
  large: boolean
) {
  if (state.wrap) {
    // Round the dial: no end holds the value back.
    return current + direction * (large ? state.largeStep : state.step);
  }
  if (state.scale === "linear") {
    return stepBy(
      current,
      { direction, size: large ? "large" : "step" },
      range(state)
    );
  }
  const position =
    fractionOf(current, state, state.scale) +
    direction * (large ? LARGE_POSITION_STEP : POSITION_STEP);
  const next = valueAt(clamp(position, 0, 1), state, state.scale);
  return Math.abs(next - current) < state.step
    ? current + direction * state.step
    : next;
}

/** The `d` of an arc along the dial between two positions, 0 to 1. */
function arcPath(radius: number, from: number, to: number, wrap: boolean) {
  const { start: origin, sweep } = dialOf(wrap);
  const point = (t: number) => {
    const angle = ((origin + t * sweep - 90) * Math.PI) / 180;
    return {
      x: VIEWBOX_CENTER + radius * Math.cos(angle),
      y: VIEWBOX_CENTER + radius * Math.sin(angle),
    };
  };
  const start = point(from);
  const end = point(to);
  const arc = (large: number, x: number, y: number) =>
    `A ${radius} ${radius} 0 ${large} 1 ${x} ${y}`;
  // A whole circle ends where it starts, which one arc cannot draw: two halves.
  if ((to - from) * sweep >= 359.999) {
    const half = point(from + 0.5);
    return `M ${start.x} ${start.y} ${arc(0, half.x, half.y)} ${arc(0, start.x, start.y)}`;
  }
  const largeArc = (to - from) * sweep > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} ${arc(largeArc, end.x, end.y)}`;
}

/** The `d` of an arc from `from` to `to` along the sweep, or null when there is none to draw. `wrap` draws it on a dial that goes all the way round. */
export function arcOf(
  strokeWidth: number,
  from: number,
  to: number,
  wrap = false
) {
  return Math.abs(to - from) > 0.001
    ? arcPath(ARC_OUTER_RADIUS - strokeWidth / 2, from, to, wrap)
    : null;
}

/** Where the indicator's arc runs: from the anchor to the value, either way. */
export const indicatorSpan = (view: KnobSnapshot) =>
  [
    Math.min(view.anchorPercent, view.percent),
    Math.max(view.anchorPercent, view.percent),
  ] as const;

/** The angle of a pointer around the centre of `rect`, in radians, 0 pointing right. */
const pointerAngle = (x: number, y: number, rect: DOMRect) =>
  Math.atan2(
    y - (rect.top + rect.height / 2),
    x - (rect.left + rect.width / 2)
  );

/** One pointer drag, from press to release. */
interface Gesture {
  /** Whether the gesture changed the value at least once; if so its end commits, even back on the start value. */
  changed: boolean;
  /** The value it began on, which giving it up puts back. */
  from: number;
  lastAngle: number;
  lastY: number;
  /** Farthest distance from the press point, in px. */
  maxDistance: number;
  /** How far the drag has taken the dial, 0 to 1 and beyond, accumulated so Shift can make any stretch finer. */
  position: number;
  rect: DOMRect;
  startX: number;
  startY: number;
}

/** The value a gesture has turned the knob to, after one pointer move. */
function turn(state: KnobState, gesture: Gesture, event: PointerEvent) {
  const speed = event.shiftKey ? FINE_DRAG : 1;
  if (state.dragMode === "vertical") {
    gesture.position +=
      ((gesture.lastY - event.clientY) / VERTICAL_DRAG_RANGE_PX) * speed;
  } else {
    const { rect } = gesture;
    const angle = pointerAngle(event.clientX, event.clientY, rect);
    const distance = Math.hypot(
      event.clientX - (rect.left + rect.width / 2),
      event.clientY - (rect.top + rect.height / 2)
    );
    const deadZone = Math.max(
      CENTER_DEAD_ZONE_MIN_PX,
      Math.min(rect.width, rect.height) * CENTER_DEAD_ZONE_REL
    );
    if (distance > deadZone) {
      let delta = angle - gesture.lastAngle;
      if (delta > Math.PI) {
        delta -= TAU;
      } else if (delta < -Math.PI) {
        delta += TAU;
      }
      const fullTurn =
        state.dragMode === "revolution" || state.wrap
          ? TAU
          : (SWEEP_ANGLE * Math.PI) / 180;
      gesture.position += (delta / fullTurn) * speed;
    }
    gesture.lastAngle = angle;
  }
  gesture.lastY = event.clientY;
  if (state.wrap) {
    // Round the dial, past one end onto the other.
    return roundOf(
      state,
      state.min + gesture.position * (state.max - state.min)
    );
  }
  return valueAt(clamp(gesture.position, 0, 1), state, state.scale);
}

/** What the parts of a knob read: its state, drawn. */
export interface KnobPublicState {
  disabled: boolean;
  dragging: boolean;
  dragMode: KnobDragMode;
  /** Whether the readout is being typed into. */
  editing: boolean;
  formatted: string;
  max: number;
  min: number;
  value: number;
}

/** What the arcs read: the knob's state and the `d` of their path. */
export interface ArcState extends KnobPublicState {
  arc: string | null;
}

const publicState = (state: KnobState): KnobPublicState => {
  const view = viewOf(state);
  return {
    disabled: view.disabled,
    dragging: view.dragging,
    dragMode: view.dragMode,
    editing: state.editing !== null,
    formatted: view.formatted,
    max: view.max,
    min: view.min,
    value: view.value,
  };
};

/** The state attributes every part carries. */
const stateAttrs = (state: KnobState) => ({
  "data-disabled": state.disabled ? "" : undefined,
  "data-drag-mode": state.dragMode,
  "data-dragging": state.dragging ? "" : undefined,
});

/** What a knob's `api` gives an adapter. */
export interface KnobApi {
  /** Typing a value into the readout, from `createInlineEdit`. */
  edit: ReturnType<typeof createInlineEdit>;
  /** Handles a key on the knob's input: arrows, Page Up and Down, Home, End, Delete or Backspace to reset. Returns whether the knob took the key. A key held is one change, committed as it is let go. */
  keyDown: (event: KeyboardEvent) => boolean;
  /** A key let go: commits what the keys changed. */
  keyUp: (event: KeyboardEvent) => void;
  /** Starts a pointer gesture on `control`: a drag turns the knob, a double tap or an Alt press resets it, Escape or a pointercancel gives the drag up. */
  press: (event: PointerEvent, control: HTMLElement) => void;
  /** Returns to the default value, reporting a `"reset"` change and commit. */
  reset: (event?: Event) => void;
  /** The text typed into the readout changed, or the readout opened again: what was refused no longer is. */
  retyped: () => void;
  /** Moves the knob to `value` from outside, as a property does: no change is reported. */
  set: (value: number) => void;
  /** Commits a run of keys or of the wheel now, as the focus leaves. */
  settle: (event?: Event) => void;
  /** Sets the value as typed: on the grid, reported and committed. */
  setValue: (value: number, event?: Event) => void;
  /** The value as displayed. */
  value: () => number;
  /** Listens to wheel steps on `element`; returns what removes the listener. */
  wheel: (element: HTMLElement) => () => void;
}

/** The props every part takes. */
interface PartProps {
  id?: string;
}

/** The knob's slots, by name, with the props and the public state of each. */
export type KnobSlots = {
  control: SlotDefinition<KnobState, KnobApi, PartProps, KnobPublicState>;
  indicator: SlotDefinition<
    KnobState,
    KnobApi,
    PartProps & { strokeWidth?: number },
    ArcState
  >;
  input: SlotDefinition<
    KnobState,
    KnobApi,
    PartProps & {
      getAriaValueText?: (formatted: string, value: number) => string;
    },
    object
  >;
  label: SlotDefinition<KnobState, KnobApi, PartProps, object>;
  mark: SlotDefinition<
    KnobState,
    KnobApi,
    PartProps & { value: number },
    KnobPublicState
  >;
  root: SlotDefinition<KnobState, KnobApi, PartProps, KnobPublicState>;
  thumb: SlotDefinition<KnobState, KnobApi, PartProps, KnobPublicState>;
  track: SlotDefinition<
    KnobState,
    KnobApi,
    PartProps & { strokeWidth?: number },
    ArcState
  >;
  value: SlotDefinition<KnobState, KnobApi, PartProps, KnobPublicState>;
  "value-input": SlotDefinition<KnobState, KnobApi, PartProps, object>;
};

/**
 * The type of `knob`, written out: the kernel's own types its inferred type
 * would name are not exported, so a declaration could not print it.
 */
export interface KnobPrimitive {
  options: Record<string, PropSpec> | undefined;
  slots: KnobSlots;
  (
    initialOptions: KnobPrimitiveOptions & { id: string }
  ): Omit<PrimitiveInstance, "api" | "get" | "types"> & {
    api: KnobApi;
    get: () => KnobState;
    types: {
      api: KnobApi;
      options: KnobPrimitiveOptions;
      slots: KnobSlots;
      state: KnobState;
    };
  };
}

/** The state an options object asks for, with the defaults of the knob. */
function stateOf(options: KnobPrimitiveOptions) {
  return {
    anchor: options.anchor,
    defaultValue: options.defaultValue,
    disabled: options.disabled ?? false,
    dragMode: options.dragMode ?? "circular",
    editable: options.editable ?? false,
    format: options.format,
    largeStep: options.largeStep ?? 10,
    locale: options.locale,
    max: options.max ?? 100,
    min: options.min ?? 0,
    name: options.name,
    parse: options.parse,
    scale: options.scale ?? "linear",
    step: options.step ?? 1,
    wrap: options.wrap ?? false,
  } satisfies Partial<KnobState>;
}

export const knob: KnobPrimitive = definePrimitive({
  agent: { actions: ["setValue"] },
  api: (context) => {
    const change = createChange(context);
    const commitValue = createCommit(context);
    const state = () => context.store.get() as KnobState;
    const report = (value: number, reason: string, event?: Event) =>
      change("value", value, { event, reason });
    const commit = (value: number, reason: string, event?: Event) =>
      commitValue("value", value, { event, reason });
    // A run of keys held or of the wheel: its changes are one, committed as it ends, as a host records one gesture.
    let run: { event?: Event; reason: string } | null = null;
    let wheelTimer: ReturnType<typeof setTimeout> | undefined;
    const settle = (event?: Event) => {
      clearTimeout(wheelTimer);
      const ended = run;
      run = null;
      if (ended) {
        commit(displayed(state()), ended.reason, event ?? ended.event);
      }
    };
    // A step of a run: a run of another kind ends first.
    const stepRun = (value: number, reason: string, event: Event) => {
      if (run && run.reason !== reason) {
        settle(event);
      }
      if (report(value, reason, event)) {
        run = { event, reason };
      }
    };
    // A change that is over as soon as it is made: a reset, a value typed or set.
    const setAtOnce = (value: number, reason: string, event?: Event) => {
      settle(event);
      if (report(value, reason, event)) {
        commit(value, reason, event);
      }
    };
    const edit = createInlineEdit(context, {
      commit: (_id, text, details) => {
        const current = state();
        const typed = typedValue(current, text);
        if (typed === undefined) {
          // Left with text that is no value, the readout closes on the value as it was, the focus where it went.
          if (details.reason === "focus-out") {
            context.store.set({ editing: null });
            return false;
          }
          // The readout stays open on the text, which is said to be refused with what the knob takes.
          context.store.set({ invalid: true });
          announce(rangeHint(current), {
            doc:
              (details.event?.target as Node | undefined)?.ownerDocument ??
              undefined,
          });
          return false;
        }
        context.store.set({ invalid: false });
        let taken = onGrid(current, typed);
        if (current.parse) {
          taken = current.wrap
            ? roundOf(current, typed)
            : clamp(typed, current.min, current.max);
        }
        setAtOnce(taken, "input-change", details.event);
        return true;
      },
      disabled: () => state().disabled || !state().editable,
      key: "editing",
      value: () => viewOf(state()).formatted,
    });
    let running: Running | null = null;
    let lastTapAt = 0;
    /** Gives a drag up, on Escape, a pointercancel or the knob going: the value back where it began, told as a change with reason `"cancel"`, and nothing committed. */
    const giveUp = (ended: Gesture, event?: Event) => {
      context.store.set({ dragging: false, draft: null });
      lastTapAt = 0;
      if (ended.changed) {
        report(ended.from, "cancel", event);
      }
    };
    context.onDestroy(() => {
      settle();
      const going = running;
      running = null;
      if (going) {
        going.stop();
        giveUp(going.data);
      }
    });

    /** Ends a gesture: a tap that moved little is a tap, and a second one soon after resets. */
    const finish = (end: PointerEvent, ended: Gesture, allowTap: boolean) => {
      const turned = displayed(state());
      context.store.set({ dragging: false, draft: null });
      if (allowTap && ended.maxDistance <= TAP_MAX_MOVE_PX) {
        const now = performance.now();
        const isDoubleTap = now - lastTapAt <= DOUBLE_TAP_MAX_MS;
        lastTapAt = isDoubleTap ? 0 : now;
        if (isDoubleTap) {
          setAtOnce(resetValue(state()), "reset", end);
        }
        return;
      }
      lastTapAt = 0;
      if (ended.changed) {
        commit(turned, "drag", end);
      }
    };

    return {
      edit,
      keyDown: (event: KeyboardEvent) => {
        const current = state();
        if (current.disabled) {
          return false;
        }
        if (event.key === "Delete" || event.key === "Backspace") {
          setAtOnce(resetValue(current), "reset", event);
          return true;
        }
        const move = stepFromKey(event, {
          dir:
            event.target instanceof Element && isRTL(event.target)
              ? "rtl"
              : "ltr",
          orientation: "horizontal",
        });
        if (!move) {
          return false;
        }
        const value = displayed(current);
        let target: number;
        if ("bound" in move && move.bound) {
          target = move.bound === "min" ? current.min : highest(current);
        } else if (move.direction) {
          target = notch(current, value, move.direction, move.size === "large");
        } else {
          return false;
        }
        stepRun(onGrid(current, target), "keyboard", event);
        return true;
      },
      keyUp: (event: KeyboardEvent) => {
        if (run?.reason === "keyboard") {
          settle(event);
        }
      },
      press: (event: PointerEvent, control: HTMLElement) => {
        if (state().disabled) {
          return;
        }
        settle(event);
        // Another pointer is refused; the same one pressing again missed its release.
        if (running) {
          if (running.pointerId !== event.pointerId) {
            return;
          }
          const stale = running;
          running = null;
          stale.stop();
          finish(event, stale.data, false);
        }
        const current = state();
        // Alt and a press returns to the default, as in a DAW.
        if (event.altKey) {
          setAtOnce(resetValue(current), "reset", event);
          return;
        }
        const rect = control.getBoundingClientRect();
        const started: Gesture = {
          changed: false,
          from: displayed(current),
          lastAngle: pointerAngle(event.clientX, event.clientY, rect),
          lastY: event.clientY,
          maxDistance: 0,
          position: fractionOf(displayed(current), current, current.scale),
          rect,
          startX: event.clientX,
          startY: event.clientY,
        };
        context.store.set({ dragging: true });
        const entry: Running = {
          data: started,
          pointerId: event.pointerId,
          stop: () => undefined,
        };
        running = entry;
        entry.stop = bindDrag(control, event, {
          cancelOnEscape: true,
          onEnd: (end, canceled) => {
            if (running === entry) {
              running = null;
            }
            if (canceled) {
              giveUp(started, end);
            } else {
              finish(end, started, true);
            }
          },
          onMove: ({ event: move }) => {
            started.maxDistance = Math.max(
              started.maxDistance,
              Math.hypot(
                move.clientX - started.startX,
                move.clientY - started.startY
              )
            );
            const now = state();
            const next = onGrid(now, turn(now, started, move));
            if (report(next, "drag", move)) {
              started.changed = true;
              context.store.set({ draft: next });
            }
          },
        });
      },
      reset: (event?: Event) =>
        setAtOnce(
          onGrid(state(), resetValue(state())),
          "reset",
          event ?? new Event("reset")
        ),
      set: (value: number) => context.store.set({ value }),
      setValue: (value: number, event?: Event) =>
        setAtOnce(
          onGrid(state(), value),
          "input-change",
          event ?? new Event("change")
        ),
      retyped: () => {
        if (state().invalid) {
          context.store.set({ invalid: false });
        }
      },
      settle,
      value: () => displayed(state()),
      wheel: (element: HTMLElement) => {
        const handle = (event: WheelEvent) => {
          const current = state();
          if (current.disabled || event.ctrlKey || event.metaKey) {
            return;
          }
          event.preventDefault();
          if (Math.abs(event.deltaY) < WHEEL_DELTA_EPSILON) {
            return;
          }
          const next = notch(
            current,
            displayed(current),
            event.deltaY < 0 ? 1 : -1,
            false
          );
          stepRun(onGrid(current, next), "wheel", event);
          clearTimeout(wheelTimer);
          wheelTimer = setTimeout(() => settle(), WHEEL_RUN_MS);
        };
        const listening = new AbortController();
        element.addEventListener("wheel", handle, {
          passive: false,
          signal: listening.signal,
        });
        return () => listening.abort();
      },
    };
  },
  commits: ["value"],
  controlled: ["value"],
  name: "knob",
  options: {
    anchor: "number",
    defaultValue: "number",
    disabled: "boolean",
    dragMode: "string",
    editable: "boolean",
    format: "value",
    largeStep: "number",
    locale: "value",
    max: "number",
    min: "number",
    name: "string",
    onValueChange: "callback",
    onValueCommit: "callback",
    // A reader, read for its result: "callback" would make it an event in Vue.
    parse: "value",
    scale: "value",
    step: "number",
    value: "number",
    wrap: "boolean",
  },
  slots: (slot) => ({
    control: slot<object, KnobPublicState>({
      attrs: (state: KnobState) => ({
        ...stateAttrs(state),
        style: css({ position: "relative", "touch-action": "none" }),
      }),
      bind: (el, part) => part.api.wheel(el),
      on: {
        pointerdown: (event, { api, el }) => {
          if (el && !readoutEvents.has(event)) {
            api.press(event, el);
          }
        },
      },
      state: (state: KnobState) => publicState(state),
    }),
    indicator: slot<{ strokeWidth?: number }, ArcState>({
      attrs: (state: KnobState) => ({
        ...stateAttrs(state),
        "aria-hidden": "true",
        viewBox: "0 0 48 48",
      }),
      props: { strokeWidth: "number" },
      state: (state: KnobState, { props }) => ({
        ...publicState(state),
        arc: arcOf(
          props.strokeWidth ?? DEFAULT_ARC_STROKE_WIDTH,
          ...indicatorSpan(viewOf(state)),
          state.wrap
        ),
      }),
    }),
    // The native range input: the role, the value and the name live on it.
    input: slot<{
      getAriaValueText?: (formatted: string, value: number) => string;
    }>({
      attrs: (state: KnobState, { id, props }) => {
        const view = viewOf(state);
        return {
          "aria-labelledby": state.labelled ? `${id}-label` : undefined,
          "aria-valuetext": props.getAriaValueText
            ? props.getAriaValueText(view.formatted, view.value)
            : view.formatted,
          disabled: state.disabled ? "" : undefined,
          max: String(highest(state)),
          min: String(state.min),
          name: state.name,
          "aria-keyshortcuts": state.editable ? "Enter F2" : undefined,
          step: String(state.step),
          style: css(hiddenInput),
          type: "range",
          value: String(view.value),
        };
      },
      on: {
        change: (event, { api, el }) =>
          api.setValue(Number((el as HTMLInputElement).value), event),
        // The focus gone ends what the keys or the wheel were changing.
        focusout: (event, { api }) => api.settle(event),
        input: (event, { api, el }) =>
          api.setValue(Number((el as HTMLInputElement).value), event),
        keydown: (event, { api }) => {
          // Enter or F2 types the value in the readout, which gives the knob the focus back once it closes.
          if (EDIT_KEYS.has(event.key) && api.edit.keydown(event, "value")) {
            return;
          }
          if (api.keyDown(event)) {
            event.preventDefault();
          }
        },
        keyup: (event, { api }) => api.keyUp(event),
      },
      // A formatter, read for its result: "callback" would make it an event in Vue.
      props: { getAriaValueText: "value" },
    }),
    // Names the knob's input, when nothing else does.
    label: slot({
      attrs: (state: KnobState, { id }) => ({
        ...stateAttrs(state),
        id: `${id}-label`,
      }),
      bind: (_el, part) => {
        part.store.set({ labelled: true });
        return () => part.store.set({ labelled: false });
      },
    }),
    mark: slot<{ value: number }, KnobPublicState>({
      attrs: (state: KnobState, { props }) => {
        const view = viewOf(state);
        const position = fractionOf(props.value, state, state.scale);
        const { start, sweep } = dialOf(state.wrap);
        const angle = start + position * sweep;
        const [lower, upper] = indicatorSpan(view);
        return {
          ...stateAttrs(state),
          "aria-hidden": "true",
          "data-selected":
            position >= lower - 1e-9 && position <= upper + 1e-9
              ? ""
              : undefined,
          style: css({
            "--knob-mark-angle": `${angle}deg`,
            inset: "0",
            "pointer-events": "none",
            position: "absolute",
            rotate: `${angle}deg`,
          }),
        };
      },
      props: { value: "number" },
      state: (state: KnobState) => publicState(state),
    }),
    root: slot<object, KnobPublicState>({
      attrs: (state: KnobState) => stateAttrs(state),
      state: (state: KnobState) => publicState(state),
    }),
    thumb: slot<object, KnobPublicState>({
      attrs: (state: KnobState) => ({
        ...stateAttrs(state),
        style: css({ rotate: `${viewOf(state).angle}deg` }),
      }),
      state: (state: KnobState) => publicState(state),
    }),
    track: slot<{ strokeWidth?: number }, ArcState>({
      attrs: (state: KnobState) => ({
        ...stateAttrs(state),
        "aria-hidden": "true",
        viewBox: "0 0 48 48",
      }),
      props: { strokeWidth: "number" },
      state: (state: KnobState, { props }) => ({
        ...publicState(state),
        arc: arcOf(
          props.strokeWidth ?? DEFAULT_ARC_STROKE_WIDTH,
          0,
          1,
          state.wrap
        ),
      }),
    }),
    value: slot<object, KnobPublicState>({
      attrs: (state: KnobState) => ({
        ...stateAttrs(state),
        "aria-live": "off",
        // Its direction from what it says: "65 ms" left to right on a page right to left too.
        dir: "auto",
        // Out of the tab order: Enter or F2 on the control, or a double click, types the value.
        ...(state.editable
          ? {
              "data-editable": "",
              "data-editing": state.editing === null ? undefined : "",
              tabindex: "-1",
            }
          : {}),
      }),
      on: {
        // A readout inside a thumb or a control must not also reset or drag it.
        dblclick: (event, { api }) => {
          event.stopPropagation();
          readoutEvents.add(event);
          api.edit.dblclick(event, "value");
        },
        keydown: (event, { api }) => {
          if (event.target === event.currentTarget) {
            api.edit.keydown(event, "value");
          }
        },
        pointerdown: (event) => {
          event.stopPropagation();
          readoutEvents.add(event);
        },
      },
      state: (state: KnobState) => publicState(state),
    }),
    // The field the readout turns into while a value is typed.
    "value-input": slot({
      attrs: (state: KnobState) => ({
        "aria-invalid": state.invalid ? "true" : undefined,
        dir: "auto",
        inputmode: "decimal",
        style: css({ font: "inherit", "text-align": "inherit" }),
        title: state.invalid ? rangeHint(state) : undefined,
        type: "text",
      }),
      bind: (el, { api }) => {
        api.retyped();
        return api.edit.bindInput(el as HTMLInputElement);
      },
      on: {
        focusout: (event, { api }) => api.edit.end("focus-out", event),
        input: (_event, { api }) => api.retyped(),
        keydown: (event, { api }) => {
          event.stopPropagation();
          readoutEvents.add(event);
          api.edit.inputKeydown(event);
        },
      },
    }),
  }),
  state: (options: KnobPrimitiveOptions): KnobState => {
    const rest = stateOf(options);
    const base = {
      ...rest,
      draft: null,
      dragging: false,
      editing: null,
      invalid: false,
      labelled: false,
      value: 0,
    } satisfies KnobState;
    return {
      ...base,
      value: options.value ?? options.defaultValue ?? middleOf(base),
    };
  },
  sync: (options: KnobPrimitiveOptions) =>
    options.value === undefined
      ? stateOf(options)
      : { ...stateOf(options), value: options.value },
});
