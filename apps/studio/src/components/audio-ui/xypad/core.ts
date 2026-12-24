import {
  type ChangeDetails,
  type CommitDetails,
  createArea,
  createChange,
  createCommit,
  css,
  definePrimitive,
  type PrimitiveInstance,
  type PropSpec,
  type SlotDefinition,
} from "@ui-sdk/core";
import {
  clamp,
  fractionOf,
  numberFormatter,
  scrubTo,
} from "@ui-sdk/core/number";
import { bindPageLocale, localeOf } from "../page-locale";

/** The details of a change and of a commit, as the pad reports them. */
export type { ChangeDetails, CommitDetails } from "@ui-sdk/core";

/** A point on the pad, in the units of each axis. */
export interface XYPadPoint {
  x: number;
  y: number;
}

/** One of the pad's two axes. */
export type XYPadAxis = "x" | "y";

export interface XYPadPrimitiveOptions {
  /** Uncontrolled starting point, and what a reset returns to; defaults to the center of the pad. */
  defaultValue?: XYPadPoint;
  disabled?: boolean;
  /** How each axis is written, e.g. `{ maximumFractionDigits: 1 }`. */
  format?: Intl.NumberFormatOptions;
  /** The text screen readers hear for the point. Defaults to both axes, formatted. */
  getAriaValueText?: (value: XYPadPoint) => string;
  locale?: Intl.LocalesArgument;
  /** @default 100 */
  maxX?: number;
  /** @default 100 */
  maxY?: number;
  /** @default 0 */
  minX?: number;
  /** @default 0 */
  minY?: number;
  /** The form field's name: each axis is a hidden input, `<name>.x` and `<name>.y`. */
  name?: string;
  onValueChange?: (value: XYPadPoint, details: ChangeDetails) => void;
  onValueCommit?: (value: XYPadPoint, details: CommitDetails) => void;
  /** @default 1 */
  stepX?: number;
  /** @default 1 */
  stepY?: number;
  /** The controlled point; leave it out for the pad to hold its own. */
  value?: XYPadPoint;
}

export interface XYPadState {
  defaultValue: XYPadPoint | undefined;
  disabled: boolean;
  /** Where a drag has taken the point, held until release so a controlled point that lags cannot pull the pad back. */
  draft: XYPadPoint | null;
  dragging: boolean;
  format: Intl.NumberFormatOptions | undefined;
  /** The text screen readers hear for the point, from the option: kept in state so a server render reads it. */
  getAriaValueText: ((value: XYPadPoint) => string) | undefined;
  /** Whether a label part names the pad. */
  labelled: boolean;
  locale: Intl.LocalesArgument | undefined;
  maxX: number;
  maxY: number;
  minX: number;
  minY: number;
  name: string | undefined;
  /** The page's language, once the root is on it: what values are written in when `locale` is not given. */
  pageLocale: string | null;
  stepX: number;
  stepY: number;
  /** The point the app holds, or the pad's own. */
  value: XYPadPoint;
}

/** What a view draws a pad from. */
export interface XYPadSnapshot {
  disabled: boolean;
  /** Whether a pointer is moving the point. */
  dragging: boolean;
  /** Each axis as text, with `format` and `locale`. */
  formatted: { x: string; y: string };
  /** Both axes as one text, with the separator of the locale. */
  formattedPair: string;
  maxX: number;
  maxY: number;
  minX: number;
  minY: number;
  /** Point position, 0 to 1 from the left. */
  percentX: number;
  /** Point position, 0 to 1 from the bottom. */
  percentY: number;
  stepX: number;
  stepY: number;
  /** The point as displayed: the dragged one while a pointer moves it. */
  value: XYPadPoint;
}

const axisOf = (state: XYPadState, axis: XYPadAxis) =>
  axis === "x"
    ? { max: state.maxX, min: state.minX, step: state.stepX }
    : { max: state.maxY, min: state.minY, step: state.stepY };

/** The center of the pad. */
const centerOf = (state: XYPadState): XYPadPoint => ({
  x: state.minX + (state.maxX - state.minX) / 2,
  y: state.minY + (state.maxY - state.minY) / 2,
});

/** What a reset returns to. */
const resetValue = (state: XYPadState) => state.defaultValue ?? centerOf(state);

/** Both axes snapped to their grid and clamped. */
const onGrid = (state: XYPadState, raw: XYPadPoint): XYPadPoint => ({
  x: scrubTo(raw.x, axisOf(state, "x")).value,
  y: scrubTo(raw.y, axisOf(state, "y")).value,
});

/** A coordinate inside its range, the low end when it is not a number. */
const within = (value: number, min: number, max: number) =>
  Number.isFinite(value) ? clamp(value, min, max) : min;

const displayed = (state: XYPadState): XYPadPoint =>
  state.draft ?? {
    x: within(state.value.x, state.minX, state.maxX),
    y: within(state.value.y, state.minY, state.maxY),
  };

const samePoint = (a: XYPadPoint, b: XYPadPoint) => a.x === b.x && a.y === b.y;

const views = new WeakMap<XYPadState, XYPadSnapshot>();

/** What the parts draw from `state`, worked out once per state. */
export function viewOf(state: XYPadState): XYPadSnapshot {
  const cached = views.get(state);
  if (cached) {
    return cached;
  }
  const value = displayed(state);
  const locale = localeOf(state);
  const formatter = numberFormatter(locale, state.format);
  const view: XYPadSnapshot = {
    disabled: state.disabled,
    dragging: state.dragging,
    formatted: { x: formatter.format(value.x), y: formatter.format(value.y) },
    formattedPair: new Intl.ListFormat(locale, {
      style: "short",
      type: "unit",
    }).format([formatter.format(value.x), formatter.format(value.y)]),
    maxX: state.maxX,
    maxY: state.maxY,
    minX: state.minX,
    minY: state.minY,
    percentX: fractionOf(value.x, axisOf(state, "x")),
    percentY: fractionOf(value.y, axisOf(state, "y")),
    stepX: state.stepX,
    stepY: state.stepY,
    value,
  };
  views.set(state, view);
  return view;
}

/** What a part's className, style and children functions read. */
export interface XYPadPublicState {
  disabled: boolean;
  dragging: boolean;
  formatted: { x: string; y: string };
  formattedPair: string;
  maxX: number;
  maxY: number;
  minX: number;
  minY: number;
  value: XYPadPoint;
}

const publicState = (state: XYPadState): XYPadPublicState => {
  const view = viewOf(state);
  return {
    disabled: view.disabled,
    dragging: view.dragging,
    formatted: view.formatted,
    formattedPair: view.formattedPair,
    maxX: view.maxX,
    maxY: view.maxY,
    minX: view.minX,
    minY: view.minY,
    value: view.value,
  };
};

/** Only `disabled` and `dragging` are data attributes; the numbers stay in the state. */
const stateAttrs = (state: XYPadState) => ({
  "data-disabled": state.disabled ? "" : undefined,
  "data-dragging": state.dragging ? "" : undefined,
});

/**
 * The pad's point in a form: a hidden input for each axis, `<name>.x` and
 * `<name>.y`, that the root holds while the pad has a name.
 */
function bindFormInputs(
  el: HTMLElement,
  store: { get: () => unknown; subscribe: (listener: () => void) => () => void }
) {
  const inputs = new Map<XYPadAxis, HTMLInputElement>();
  const sync = () => {
    const state = store.get() as XYPadState;
    const { value } = viewOf(state);
    for (const axis of ["x", "y"] as const) {
      let input = inputs.get(axis);
      if (!state.name) {
        input?.remove();
        inputs.delete(axis);
        continue;
      }
      if (!input) {
        input = el.ownerDocument.createElement("input");
        input.type = "hidden";
        inputs.set(axis, input);
        el.appendChild(input);
      }
      input.name = `${state.name}.${axis}`;
      input.value = String(value[axis]);
      input.disabled = state.disabled;
    }
  };
  sync();
  const stop = store.subscribe(sync);
  return () => {
    stop();
    for (const input of inputs.values()) {
      input.remove();
    }
  };
}

/** What an XY pad's `api` gives an adapter. */
export interface XYPadApi {
  /** The pad's two-dimensional behavior, from `createArea`: the surface presses and the thumb's keys. */
  area: ReturnType<typeof createArea>;
  /** Follows a press on `control` as the area does, and lets Escape give the drag up: the point back where the press found it, told as a change with reason `"cancel"`, and nothing committed. */
  drag: (event: PointerEvent, control: HTMLElement) => void;
  /** Returns to the default point, reporting a `"reset"` change and commit. */
  reset: (event?: Event) => void;
  /** Moves the pad to `point` from outside, as a property does: no change is reported. */
  set: (point: XYPadPoint) => void;
  /** Sets both axes as typed: on the grid, reported and committed. */
  setValue: (x: number, y: number, event?: Event) => void;
  /** The point as displayed. */
  value: () => XYPadPoint;
  /** Listens to wheel and trackpad scrolling on `element`; returns what removes the listener. */
  wheel: (element: HTMLElement) => () => void;
}

/** The props every part takes. */
interface PartProps {
  id?: string;
}

/** The pad's slots, by name, with the props and the public state of each. */
export type XYPadSlots = {
  control: SlotDefinition<XYPadState, XYPadApi, PartProps, XYPadPublicState>;
  label: SlotDefinition<XYPadState, XYPadApi, PartProps, object>;
  root: SlotDefinition<XYPadState, XYPadApi, PartProps, XYPadPublicState>;
  thumb: SlotDefinition<XYPadState, XYPadApi, PartProps, XYPadPublicState>;
  value: SlotDefinition<XYPadState, XYPadApi, PartProps, XYPadPublicState>;
};

/**
 * The type of `xypad`, written out: the kernel's own types its inferred type
 * would name are not exported, so a declaration could not print it.
 */
export interface XYPadPrimitive {
  options: Record<string, PropSpec> | undefined;
  slots: XYPadSlots;
  (
    initialOptions: XYPadPrimitiveOptions & { id: string }
  ): Omit<PrimitiveInstance, "api" | "get" | "types"> & {
    api: XYPadApi;
    get: () => XYPadState;
    types: {
      api: XYPadApi;
      options: XYPadPrimitiveOptions;
      slots: XYPadSlots;
      state: XYPadState;
    };
  };
}

/** The state an options object asks for, with the defaults of the pad. */
function stateOf(options: XYPadPrimitiveOptions) {
  return {
    defaultValue: options.defaultValue,
    disabled: options.disabled ?? false,
    format: options.format,
    getAriaValueText: options.getAriaValueText,
    locale: options.locale,
    maxX: options.maxX ?? 100,
    maxY: options.maxY ?? 100,
    minX: options.minX ?? 0,
    minY: options.minY ?? 0,
    name: options.name,
    stepX: options.stepX ?? 1,
    stepY: options.stepY ?? 1,
  } satisfies Partial<XYPadState>;
}

export const xypad: XYPadPrimitive = definePrimitive({
  agent: { actions: ["setValue"] },
  api: (context) => {
    const change = createChange(context);
    const commitValue = createCommit(context);
    const state = () => context.store.get() as XYPadState;
    // A change that is over as soon as it is made: a reset, the wheel, a typed point.
    const setAtOnce = (value: XYPadPoint, reason: string, event?: Event) => {
      const next = onGrid(state(), value);
      if (
        !samePoint(next, displayed(state())) &&
        change("value", next, { event, reason })
      ) {
        commitValue("value", next, { event, reason });
      }
    };
    // The drag under way: where it began, and what stops listening for Escape.
    let gesture: { canceled: boolean; stop: () => void } | null = null;
    const area = createArea(context, {
      disabled: () => state().disabled,
      onCommit: (value, details) => {
        context.store.set({ dragging: false, draft: null });
        const ended = gesture;
        gesture = null;
        ended?.stop();
        // A drag given up commits nothing: its point is back where it began.
        if (!ended?.canceled) {
          commitValue("value", value, details);
        }
      },
      set: (value, details) => {
        if (!change("value", value, details)) {
          return false;
        }
        // Held until release, so a controlled point that lags cannot pull the pad back.
        context.store.set({
          dragging: details.reason !== "step-key",
          draft: value,
        });
        return true;
      },
      value: (current) => displayed(current as XYPadState),
      valueText: (value) =>
        state().getAriaValueText?.(value) ??
        viewOf({ ...state(), draft: value }).formattedPair,
      x: () => ({ max: state().maxX, min: state().minX, step: state().stepX }),
      y: () => ({ max: state().maxY, min: state().minY, step: state().stepY }),
    });

    // A pad that goes mid-drag leaves no listener behind.
    context.onDestroy(() => {
      gesture?.stop();
      gesture = null;
    });

    return {
      area,
      drag: (event: PointerEvent, control: HTMLElement) => {
        const from = displayed(state());
        area.pointerdown(event, control);
        // The area refused the press: no drag to follow.
        if (!event.defaultPrevented) {
          return;
        }
        const doc = control.ownerDocument;
        const view = doc.defaultView ?? window;
        const escape = (key: KeyboardEvent) => {
          if (key.key !== "Escape" || !gesture) {
            return;
          }
          key.preventDefault();
          key.stopPropagation();
          gesture.canceled = true;
          // The area ends its drag as when the platform takes the pointer away, then the point goes back.
          doc.dispatchEvent(
            new view.PointerEvent("pointercancel", {
              pointerId: event.pointerId,
            })
          );
          if (!samePoint(from, displayed(state()))) {
            change("value", from, { event: key, reason: "cancel" });
          }
          context.store.set({ dragging: false, draft: null });
        };
        doc.addEventListener("keydown", escape, true);
        gesture = {
          canceled: false,
          stop: () => doc.removeEventListener("keydown", escape, true),
        };
      },
      reset: (event?: Event) =>
        setAtOnce(resetValue(state()), "reset", event ?? new Event("reset")),
      set: (point: XYPadPoint) => context.store.set({ value: point }),
      setValue: (x: number, y: number, event?: Event) =>
        setAtOnce({ x, y }, "input-change", event ?? new Event("change")),
      value: () => displayed(state()),
      wheel: (element: HTMLElement) => {
        const handle = (event: WheelEvent) => {
          const current = state();
          if (current.disabled || event.ctrlKey || event.metaKey) {
            return;
          }
          event.preventDefault();
          const rect = element.getBoundingClientRect();
          const point = displayed(current);
          // Trackpads scroll in two dimensions: the wheel moves the point by
          // the same distance a drag would.
          setAtOnce(
            {
              x:
                point.x +
                (event.deltaX * (current.maxX - current.minX)) /
                  Math.max(rect.width, 1),
              y:
                point.y -
                (event.deltaY * (current.maxY - current.minY)) /
                  Math.max(rect.height, 1),
            },
            "wheel",
            event
          );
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
  name: "xypad",
  options: {
    defaultValue: "value",
    disabled: "boolean",
    format: "value",
    getAriaValueText: "value",
    locale: "value",
    maxX: "number",
    maxY: "number",
    minX: "number",
    minY: "number",
    name: "string",
    onValueChange: "callback",
    onValueCommit: "callback",
    stepX: "number",
    stepY: "number",
    value: "value",
  },
  slots: (slot) => {
    return {
      control: slot<object, XYPadPublicState>({
        attrs: (state: XYPadState) => ({
          ...stateAttrs(state),
          style: css({ position: "relative", "touch-action": "none" }),
        }),
        bind: (el, part) => part.api.wheel(el),
        on: {
          // An Alt press or Delete returns to the default, as in a DAW: a double click does not, it is two presses of the point.
          pointerdown: (event, { api, el, store }) => {
            if (!el || store.get().disabled || event.button !== 0) {
              return;
            }
            // Alt and a press returns to the default, as in a DAW.
            if (event.altKey) {
              event.preventDefault();
              api.reset(event);
              return;
            }
            // The area takes the press itself: it refuses one that is already canceled.
            api.drag(event, el);
          },
        },
        state: (state: XYPadState) => publicState(state),
      }),
      // Names the pad's inputs, when the thumb does not.
      label: slot({
        attrs: (state: XYPadState, { id }) => ({
          ...stateAttrs(state),
          id: `${id}-label`,
        }),
        bind: (_el, part) => {
          part.store.set({ labelled: true });
          return () => part.store.set({ labelled: false });
        },
      }),
      root: slot<object, XYPadPublicState>({
        bind: (el, part) => {
          bindPageLocale(el, part.store);
          return bindFormInputs(el, part.store);
        },
        attrs: (state: XYPadState) => {
          const view = viewOf(state);
          return {
            ...stateAttrs(state),
            style: css({
              "--xy-pad-x": `${view.percentX * 100}%`,
              "--xy-pad-y": `${100 - view.percentY * 100}%`,
            }),
          };
        },
        state: (state: XYPadState) => publicState(state),
      }),
      thumb: slot<object, XYPadPublicState>({
        attrs: (state: XYPadState, { api, id }) => {
          const view = viewOf(state);
          return {
            ...stateAttrs(state),
            ...api.area.thumbAttrs(state),
            "aria-labelledby": state.labelled ? `${id}-label` : undefined,
            style: css({
              left: `${view.percentX * 100}%`,
              top: `${100 - view.percentY * 100}%`,
              translate: "-50% -50%",
            }),
          };
        },
        on: {
          keydown: (event, { api, store }) => {
            if (store.get().disabled) {
              return;
            }
            if (event.key === "Delete" || event.key === "Backspace") {
              event.preventDefault();
              api.reset(event);
            } else if (api.area.keydown(event)) {
              event.preventDefault();
            }
          },
        },
        state: (state: XYPadState) => publicState(state),
      }),
      value: slot<object, XYPadPublicState>({
        attrs: (state: XYPadState) => ({
          ...stateAttrs(state),
          "aria-live": "off",
        }),
        state: (state: XYPadState) => publicState(state),
      }),
    };
  },
  state: (options: XYPadPrimitiveOptions): XYPadState => {
    const base = {
      ...stateOf(options),
      draft: null,
      dragging: false,
      labelled: false,
      pageLocale: null,
      value: { x: 0, y: 0 },
    } satisfies XYPadState;
    return {
      ...base,
      value: options.value ?? options.defaultValue ?? centerOf(base),
    };
  },
  sync: (options: XYPadPrimitiveOptions) =>
    options.value === undefined
      ? stateOf(options)
      : { ...stateOf(options), value: options.value },
});
