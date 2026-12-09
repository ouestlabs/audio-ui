import type { ChangeDetails, CommitDetails } from "@ui-sdk/core";
import {
  announce,
  bindDrag,
  createChange,
  createCommit,
  createInlineEdit,
  css,
  definePrimitive,
  type PrimitiveInstance,
  type PropSpec,
  type SlotDefinition,
} from "@ui-sdk/core";
import {
  clamp,
  formatNumber,
  fractionOf,
  type NumberFormat,
  parseNumber,
  scrubTo,
  stepBy,
  stepFromKey,
} from "@ui-sdk/core/number";
import { measuredBox } from "../measured-box";

/** The pointer gesture that runs: one at a time. */
/** Text that is a number and nothing else, read when no `parse` is given and the locale's reading fails: `2.5`, `2,5`. */
const PLAIN_NUMBER = /^\s*[-+]?\d+(?:[.,]\d+)?\s*$/;

/** The keys on the fader that type its value in the readout. */
const EDIT_KEYS = new Set(["Enter", "F2"]);

type Running = {
  /** Gives the drag up: the value back where it began, nothing committed. */
  giveUp: (event?: Event) => void;
  pointerId: number;
  stop: () => void;
};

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

/** Which way a fader's travel runs. */
/** The details of a change and of a commit, as the fader reports them. */
export type { ChangeDetails, CommitDetails } from "@ui-sdk/core";

export type FaderOrientation = "horizontal" | "vertical";

/** The bottom of a fader's range unless given: -60, as for a level in dB. */
export const DEFAULT_MIN = -60;
/** The top of a fader's range unless given: 6. */
export const DEFAULT_MAX = 6;
/** A wheel movement smaller than this is ignored. */
const WHEEL_DELTA_EPSILON = 0.1;
/** A run of the wheel ends this long after its last notch, in ms: its notches are one change, committed then, as ui-sdk's number input does. */
const WHEEL_RUN_MS = 300;
/** Holding Shift through a drag moves the thumb this much slower than the pointer, as the knob turns. */
const FINE_DRAG = 0.25;
/**
 * Events the readout and its field took. React hands each part the native event and goes on through the handlers of the
 * parts around it whatever the readout stopped, so the control leaves an event found here: a double click on the
 * readout opens it and does not reset, a key typed in its field is text.
 */
const readoutEvents = new WeakSet<Event>();

export interface FaderPrimitiveOptions {
  /** Value the fill starts from, such as `0` on a -1 to 1 pan. Defaults to `min`. */
  anchor?: number;
  /** Uncontrolled starting value, and what a reset returns to; defaults to the midpoint. */
  defaultValue?: number;
  disabled?: boolean;
  /** Lets the reader type the value into the readout: a double click on it, or Enter or F2 on the fader. */
  editable?: boolean;
  /** How the value is written, e.g. `{ maximumFractionDigits: 1 }`. */
  format?: NumberFormat;
  /** Step for Page Up, Page Down and Shift with the arrow keys. @default 10 */
  largeStep?: number;
  locale?: Intl.LocalesArgument;
  /** @default 6 */
  max?: number;
  /** @default -60 */
  min?: number;
  /** The form field's name, which the native input carries. */
  name?: string;
  onValueChange?: (value: number, details: ChangeDetails) => void;
  onValueCommit?: (value: number, details: CommitDetails) => void;
  /** @default "vertical" */
  orientation?: FaderOrientation;
  /**
   * Reads what is typed into the readout, as a parameter's `parse` does:
   * `-6 dB`, `2 kHz`, `1,5 kHz` in French. Text it gives no number for is
   * refused, and the number it gives is taken as it is, held to the range:
   * the app snaps it. Without it, the readout takes a number in the locale.
   */
  parse?: (text: string) => number | undefined;
  /** @default 1 */
  step?: number;
  /** The controlled value; leave it out for the fader to hold its own. */
  value?: number;
}

export interface FaderState {
  anchor: number | undefined;
  defaultValue: number | undefined;
  disabled: boolean;
  /** Where a drag has taken the value, held until release so a controlled value that lags cannot pull the thumb back. */
  draft: number | null;
  dragging: boolean;
  /** Whether the readout can be typed into. */
  editable: boolean;
  /** The part being typed into, or `null`: the readout's id while it is. */
  editing: string | null;
  format: NumberFormat | undefined;
  /** Whether the text typed was refused, until it is typed again or the readout is left. */
  invalid: boolean;
  /** Whether a label part names the fader. */
  labelled: boolean;
  largeStep: number;
  locale: Intl.LocalesArgument | undefined;
  max: number;
  min: number;
  name: string | undefined;
  orientation: FaderOrientation;
  parse: ((text: string) => number | undefined) | undefined;
  step: number;
  /** The value the app holds, or the fader's own. */
  value: number;
}

/** What a view draws a fader from. */
export interface FaderSnapshot {
  anchor: number | undefined;
  disabled: boolean;
  dragging: boolean;
  /** The fill, from and to, as percentages of the travel. */
  fill: { from: number; to: number };
  /** The value as text, with `format` and `locale`. */
  formatted: string;
  largeStep: number;
  max: number;
  min: number;
  orientation: FaderOrientation;
  /** The thumb's place along the travel, as a percentage. */
  share: number;
  step: number;
  /** The value as displayed: the dragged one while a pointer holds the thumb. */
  value: number;
}

const range = (state: FaderState) => ({
  largeStep: state.largeStep,
  max: state.max,
  min: state.min,
  step: state.step,
});

/** The share of the travel `value` sits at, 0 to 100. */
const shareOf = (state: FaderState, value: number) =>
  fractionOf(value, state) * 100;

const resetValue = (state: FaderState) =>
  state.defaultValue ?? state.min + (state.max - state.min) / 2;

const onGrid = (state: FaderState, raw: number) =>
  scrubTo(raw, range(state)).value;

const displayed = (state: FaderState) =>
  state.draft ?? clamp(state.value, state.min, state.max);

const views = new WeakMap<FaderState, FaderSnapshot>();

/** A value typed into the readout: read by `parse` when it is given, as the locale writes a number otherwise; `undefined` for text that is no number. */
function typedValue(state: FaderState, text: string) {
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

/** What the readout takes, said as what is typed is refused: "Type a value from -60 dB to 6 dB." */
const rangeHint = (state: FaderState) => {
  const write = (value: number) =>
    formatNumber(value, state.locale as string | undefined, state.format);
  return `Type a value from ${write(state.min)} to ${write(state.max)}.`;
};

/** What the parts draw from `state`, worked out once per state. */
export function viewOf(state: FaderState): FaderSnapshot {
  const cached = views.get(state);
  if (cached) {
    return cached;
  }
  const value = displayed(state);
  const anchor = state.anchor ?? state.min;
  const view: FaderSnapshot = {
    anchor: state.anchor,
    disabled: state.disabled,
    dragging: state.dragging,
    fill: {
      from: shareOf(state, Math.min(anchor, value)),
      to: shareOf(state, Math.max(anchor, value)),
    },
    formatted: formatNumber(
      value,
      state.locale as string | undefined,
      state.format
    ),
    largeStep: state.largeStep,
    max: state.max,
    min: state.min,
    orientation: state.orientation,
    share: shareOf(state, value),
    step: state.step,
    value,
  };
  views.set(state, view);
  return view;
}

/** Whether `element` lays out right to left, which reverses a horizontal travel. */
function isRtl(element: Element) {
  const view = element.ownerDocument?.defaultView;
  return view ? view.getComputedStyle(element).direction === "rtl" : false;
}

/**
 * The share of the travel under a point of the control, from its box and
 * direction as the gesture measured them: 0 at `min`, 1 at `max`, and beyond
 * past its ends, so a pointer gone past one comes back before the thumb does.
 */
function shareUnder(
  state: FaderState,
  box: DOMRect,
  rtl: boolean,
  x: number,
  y: number
) {
  const vertical = state.orientation === "vertical";
  const share = vertical
    ? (box.bottom - y) / (box.height || 1)
    : (x - box.left) / (box.width || 1);
  return !vertical && rtl ? 1 - share : share;
}

/** The value at a share of the travel, held to it and on the grid. */
const valueAtShare = (state: FaderState, share: number) =>
  onGrid(state, state.min + clamp(share, 0, 1) * (state.max - state.min));

/** What the parts of a fader read: its state, drawn. */
export interface FaderPublicState {
  disabled: boolean;
  dragging: boolean;
  /** Whether the readout is being typed into. */
  editing: boolean;
  formatted: string;
  max: number;
  min: number;
  orientation: FaderOrientation;
  value: number;
}

const publicState = (state: FaderState): FaderPublicState => {
  const view = viewOf(state);
  return {
    disabled: view.disabled,
    dragging: view.dragging,
    editing: state.editing !== null,
    formatted: view.formatted,
    max: view.max,
    min: view.min,
    orientation: view.orientation,
    value: view.value,
  };
};

/** The state attributes every part carries. */
const stateAttrs = (state: FaderState) => ({
  "data-disabled": state.disabled ? "" : undefined,
  "data-dragging": state.dragging ? "" : undefined,
  "data-orientation": state.orientation,
});

/** What a fader's `api` gives an adapter. */
export interface FaderApi {
  /** Typing a value into the readout, from `createInlineEdit`. */
  edit: ReturnType<typeof createInlineEdit>;
  /** Handles a key on the fader's input: arrows, Page Up and Down, Home and End. Returns whether the fader took the key. A key held is one change, committed as it is let go. */
  keyDown: (event: KeyboardEvent, element: Element) => boolean;
  /** A key let go: commits what the keys changed. */
  keyUp: (event: KeyboardEvent) => void;
  /** Starts a pointer gesture on the control: a press on the track jumps to the value under it, a press on the thumb drags from where it was taken. */
  press: (
    event: PointerEvent,
    control: HTMLElement,
    thumb: HTMLElement | null
  ) => void;
  /** Returns to the default value, reporting a `"reset"` change and commit. */
  reset: (event?: Event) => void;
  /** The text typed into the readout changed, or the readout opened again: what was refused no longer is. */
  retyped: () => void;
  /** Moves the fader to `value` from outside, as a property does: no change is reported. */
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

/** The fader's slots, by name, with the props and the public state of each. */
export type FaderSlots = {
  control: SlotDefinition<FaderState, FaderApi, PartProps, FaderPublicState>;
  indicator: SlotDefinition<FaderState, FaderApi, PartProps, FaderPublicState>;
  input: SlotDefinition<
    FaderState,
    FaderApi,
    PartProps & {
      getAriaValueText?: (
        formatted: string,
        value: number,
        index: number
      ) => string;
    },
    object
  >;
  label: SlotDefinition<FaderState, FaderApi, PartProps, object>;
  mark: SlotDefinition<
    FaderState,
    FaderApi,
    PartProps & { value: number },
    FaderPublicState & { active: boolean }
  >;
  root: SlotDefinition<FaderState, FaderApi, PartProps, FaderPublicState>;
  thumb: SlotDefinition<FaderState, FaderApi, PartProps, FaderPublicState>;
  track: SlotDefinition<FaderState, FaderApi, PartProps, FaderPublicState>;
  value: SlotDefinition<FaderState, FaderApi, PartProps, FaderPublicState>;
  "value-input": SlotDefinition<FaderState, FaderApi, PartProps, object>;
};

/**
 * The type of `fader`, written out: the kernel's own types its inferred type
 * would name are not exported, so a declaration could not print it.
 */
export interface FaderPrimitive {
  options: Record<string, PropSpec> | undefined;
  slots: FaderSlots;
  (
    initialOptions: FaderPrimitiveOptions & { id: string }
  ): Omit<PrimitiveInstance, "api" | "get" | "types"> & {
    api: FaderApi;
    get: () => FaderState;
    types: {
      api: FaderApi;
      options: FaderPrimitiveOptions;
      slots: FaderSlots;
      state: FaderState;
    };
  };
}

const inputOf = (el: HTMLElement | undefined) =>
  el?.querySelector<HTMLInputElement>('input[type="range"]') ?? undefined;

/** The state an options object asks for, with the defaults of the fader. */
function stateOf(options: FaderPrimitiveOptions) {
  return {
    anchor: options.anchor,
    defaultValue: options.defaultValue,
    disabled: options.disabled ?? false,
    editable: options.editable ?? false,
    format: options.format,
    largeStep: options.largeStep ?? 10,
    locale: options.locale,
    max: options.max ?? DEFAULT_MAX,
    min: options.min ?? DEFAULT_MIN,
    name: options.name,
    orientation: options.orientation ?? "vertical",
    parse: options.parse,
    step: options.step ?? 1,
  } satisfies Partial<FaderState>;
}

export const fader: FaderPrimitive = definePrimitive({
  agent: { actions: ["setValue"] },
  api: (context) => {
    const change = createChange(context);
    const commitValue = createCommit(context);
    const state = () => context.store.get() as FaderState;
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
      if (
        !Object.is(value, displayed(state())) &&
        report(value, reason, event)
      ) {
        run = { event, reason };
      }
    };
    // A change that is over as soon as it is made: a reset, a value typed or set.
    const setAtOnce = (value: number, reason: string, event?: Event) => {
      settle(event);
      if (
        !Object.is(value, displayed(state())) &&
        report(value, reason, event)
      ) {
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
          // The readout stays open on the text, which is said to be refused with what the fader takes.
          context.store.set({ invalid: true });
          announce(rangeHint(current), {
            doc:
              (details.event?.target as Node | undefined)?.ownerDocument ??
              undefined,
          });
          return false;
        }
        context.store.set({ invalid: false });
        const taken = current.parse
          ? clamp(typed, current.min, current.max)
          : onGrid(current, typed);
        setAtOnce(taken, "input-change", details.event);
        return true;
      },
      disabled: () => state().disabled || !state().editable,
      key: "editing",
      value: () => viewOf(state()).formatted,
    });
    let running: Running | null = null;
    context.onDestroy(() => {
      settle();
      const going = running;
      running = null;
      going?.stop();
      going?.giveUp();
    });

    return {
      edit,
      keyDown: (event: KeyboardEvent, element: Element) => {
        const current = state();
        if (current.disabled) {
          return false;
        }
        const move = stepFromKey(event, {
          dir: isRtl(element) ? "rtl" : "ltr",
          orientation: current.orientation,
        });
        if (!move) {
          return false;
        }
        const next = stepBy(displayed(current), move, range(current));
        stepRun(onGrid(current, next), "keyboard", event);
        return true;
      },
      keyUp: (event: KeyboardEvent) => {
        if (run?.reason === "keyboard") {
          settle(event);
        }
      },
      press: (
        event: PointerEvent,
        control: HTMLElement,
        thumb: HTMLElement | null
      ) => {
        if (state().disabled || event.button !== 0) {
          return;
        }
        settle(event);
        // Another pointer is refused; the same one pressing again missed its release.
        if (running) {
          if (running.pointerId !== event.pointerId) {
            return;
          }
          running.stop();
          running = null;
          context.store.set({ dragging: false, draft: null });
        }
        const current = state();
        const vertical = current.orientation === "vertical";
        const onThumb = Boolean(thumb?.contains(event.target as Node));
        // Measured once, before the gesture writes anything, and again only after a scroll: read on each move, after the thumb moved, they made the browser lay the page out every frame.
        const box = measuredBox(control);
        const rtl = isRtl(control);
        // Taken by the thumb, the drag keeps the pointer where it grabbed it.
        let offset = 0;
        if (thumb && onThumb) {
          const grip = thumb.getBoundingClientRect();
          offset = vertical
            ? event.clientY - (grip.top + grip.height / 2)
            : event.clientX - (grip.left + grip.width / 2);
        }
        let value = displayed(current);
        const from = value;
        // Whether the gesture set a value, even one it later came back from.
        let changed = false;
        let moved = false;
        const set = (next: number, reason: string, source: Event) => {
          if (next !== value && report(next, reason, source)) {
            value = next;
            changed = true;
            context.store.set({ draft: next });
          }
        };
        /** The share under the pointer, where the grab holds the thumb. */
        const under = (at: PointerEvent) =>
          shareUnder(
            state(),
            box.get(),
            rtl,
            at.clientX - (vertical ? 0 : offset),
            at.clientY - (vertical ? offset : 0)
          );
        let last = under(event);
        // How far behind the pointer the thumb is, in shares of the travel: Shift held, it goes a quarter as far, and stays behind after.
        let lag = 0;
        if (!onThumb) {
          set(valueAtShare(current, last), "track-press", event);
        }
        context.store.set({ dragging: true });
        const entry: Running = {
          // On Escape, a pointercancel or the fader going: told as a change with reason `"cancel"`.
          giveUp: (end?: Event) => {
            box.stop();
            context.store.set({ dragging: false, draft: null });
            if (changed) {
              report(from, "cancel", end);
            }
          },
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
              entry.giveUp(end);
              return;
            }
            box.stop();
            context.store.set({ dragging: false, draft: null });
            if (changed) {
              commit(value, moved ? "drag" : "track-press", end);
            }
          },
          onMove: ({ event: move }) => {
            moved = true;
            const now = under(move);
            if (move.shiftKey) {
              lag -= (now - last) * (1 - FINE_DRAG);
            }
            last = now;
            set(valueAtShare(state(), now + lag), "drag", move);
          },
        });
      },
      reset: (event?: Event) => {
        const current = state();
        if (current.disabled) {
          return;
        }
        setAtOnce(
          clamp(resetValue(current), current.min, current.max),
          "reset",
          event ?? new Event("reset")
        );
      },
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
          const next = stepBy(
            displayed(current),
            { direction: event.deltaY < 0 ? 1 : -1, size: "step" },
            range(current)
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
  name: "fader",
  options: {
    anchor: "number",
    defaultValue: "number",
    disabled: "boolean",
    editable: "boolean",
    format: "value",
    largeStep: "number",
    locale: "value",
    max: "number",
    min: "number",
    name: "string",
    onValueChange: "callback",
    onValueCommit: "callback",
    orientation: "string",
    // A reader, read for its result: "callback" would make it an event in Vue.
    parse: "value",
    step: "number",
    value: "number",
  },
  slots: (slot) => ({
    control: slot<object, FaderPublicState>({
      attrs: (state: FaderState) => ({
        ...stateAttrs(state),
        style: css({ position: "relative", "touch-action": "none" }),
      }),
      bind: (el, part) => part.api.wheel(el),
      on: {
        // A double click, an Alt + click or Delete return to the default, as in a DAW.
        dblclick: (event, { api, el }) => {
          if (el && !readoutEvents.has(event)) {
            api.reset(event);
          }
        },
        keydown: (event, { api }) => {
          if (readoutEvents.has(event)) {
            return;
          }
          if (event.key === "Delete" || event.key === "Backspace") {
            event.preventDefault();
            api.reset(event);
          }
        },
        pointerdown: (event, { api, el }) => {
          if (!el || event.button !== 0 || readoutEvents.has(event)) {
            return;
          }
          event.preventDefault();
          if (event.altKey) {
            api.reset(event);
            return;
          }
          inputOf(el)?.focus({ preventScroll: true });
          api.press(
            event,
            el,
            el.querySelector<HTMLElement>('[data-slot="fader-thumb"]')
          );
        },
      },
      state: (state: FaderState) => publicState(state),
    }),
    indicator: slot<object, FaderPublicState>({
      attrs: (state: FaderState) => {
        const { fill } = viewOf(state);
        const size = fill.to - fill.from;
        return {
          ...stateAttrs(state),
          style: css(
            state.orientation === "vertical"
              ? {
                  bottom: `${fill.from}%`,
                  height: `${size}%`,
                  width: "inherit",
                }
              : {
                  height: "inherit",
                  "inset-inline-start": `${fill.from}%`,
                  width: `${size}%`,
                }
          ),
        };
      },
      state: (state: FaderState) => publicState(state),
    }),
    // The native range input: the role, the value and the name live on it.
    input: slot<{
      getAriaValueText?: (
        formatted: string,
        value: number,
        index: number
      ) => string;
    }>({
      attrs: (state: FaderState, { id, props }) => {
        const view = viewOf(state);
        return {
          "aria-labelledby": state.labelled ? `${id}-label` : undefined,
          "aria-orientation": state.orientation,
          "aria-valuetext": props.getAriaValueText
            ? props.getAriaValueText(view.formatted, view.value, 0)
            : view.formatted,
          disabled: state.disabled ? "" : undefined,
          max: String(state.max),
          min: String(state.min),
          name: state.name,
          "aria-keyshortcuts": state.editable ? "Enter F2" : undefined,
          step: String(state.step),
          style: css({
            ...hiddenInput,
            ...(state.orientation === "vertical"
              ? { "writing-mode": "vertical-lr" }
              : {}),
          }),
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
        keydown: (event, { api, el }) => {
          // Enter or F2 types the value in the readout, which gives the fader the focus back once it closes.
          if (EDIT_KEYS.has(event.key) && api.edit.keydown(event, "value")) {
            return;
          }
          if (el && api.keyDown(event, el)) {
            event.preventDefault();
          }
        },
        keyup: (event, { api }) => api.keyUp(event),
      },
      props: { getAriaValueText: "value" },
    }),
    label: slot({
      attrs: (state: FaderState, { id }) => ({
        ...stateAttrs(state),
        id: `${id}-label`,
      }),
      bind: (_el, part) => {
        part.store.set({ labelled: true });
        return () => part.store.set({ labelled: false });
      },
    }),
    mark: slot<{ value: number }, FaderPublicState & { active: boolean }>({
      attrs: (state: FaderState, { props }) => {
        const at = shareOf(state, props.value);
        const { anchor, min, value } = viewOf(state);
        const from = anchor ?? min;
        const active =
          props.value >= Math.min(from, value) &&
          props.value <= Math.max(from, value);
        return {
          "aria-hidden": "true",
          "data-selected": active ? "" : undefined,
          "data-disabled": state.disabled ? "" : undefined,
          "data-orientation": state.orientation,
          style: css({
            position: "absolute",
            ...(state.orientation === "vertical"
              ? { bottom: `${at}%` }
              : { "inset-inline-start": `${at}%` }),
          }),
        };
      },
      props: { value: "number" },
      state: (state: FaderState, { props }) => {
        const { anchor, min, value } = viewOf(state);
        const from = anchor ?? min;
        return {
          ...publicState(state),
          active:
            props.value >= Math.min(from, value) &&
            props.value <= Math.max(from, value),
        };
      },
    }),
    root: slot<object, FaderPublicState>({
      attrs: (state: FaderState, { id }) => ({
        ...stateAttrs(state),
        "aria-labelledby": state.labelled ? `${id}-label` : undefined,
        role: "group",
      }),
      state: (state: FaderState) => publicState(state),
    }),
    thumb: slot<object, FaderPublicState>({
      attrs: (state: FaderState) => {
        const { share } = viewOf(state);
        const vertical = state.orientation === "vertical";
        return {
          ...stateAttrs(state),
          style: css({
            ...(vertical
              ? { bottom: `${share}%`, left: "50%", translate: "-50% 50%" }
              : {
                  "inset-inline-start": `${share}%`,
                  top: "50%",
                  translate: "-50% -50%",
                }),
            position: "absolute",
            ...(state.dragging ? { "z-index": "1" } : {}),
          }),
        };
      },
      state: (state: FaderState) => publicState(state),
    }),
    track: slot<object, FaderPublicState>({
      attrs: (state: FaderState) => ({
        ...stateAttrs(state),
        style: css({ position: "relative" }),
      }),
      state: (state: FaderState) => publicState(state),
    }),
    value: slot<object, FaderPublicState>({
      attrs: (state: FaderState) => ({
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
      state: (state: FaderState) => publicState(state),
    }),
    // The field the readout turns into while a value is typed.
    "value-input": slot({
      attrs: (state: FaderState) => ({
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
  state: (options: FaderPrimitiveOptions): FaderState => {
    const base = {
      ...stateOf(options),
      draft: null,
      dragging: false,
      editing: null,
      invalid: false,
      labelled: false,
      value: 0,
    } satisfies FaderState;
    return {
      ...base,
      value: options.value ?? options.defaultValue ?? resetValue(base),
    };
  },
  sync: (options: FaderPrimitiveOptions) =>
    options.value === undefined
      ? stateOf(options)
      : { ...stateOf(options), value: options.value },
});
