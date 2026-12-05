import {
  type ChangeDetails,
  type CommitDetails,
  css,
  dispatch,
  type PrimitiveContext,
  type SlotDefinition,
  type SlotFactory,
} from "@ui-sdk/core";
import type {
  DescribePosition,
  TimelineApi,
  TimelinePrimitiveOptions,
  TimelinePublicState,
  TimelineState,
} from ".";
import { type ClipValue, clipEnd, type FadeShape, fadeGain } from "./clip";
import {
  type ClipChangeEventDetails,
  type ClipCommitEventDetails,
  type ClipController,
  type ClipOptions,
  type ClipTarget,
  createClipController,
  sameClip,
} from "./clip-controller";
import { screenScale } from "./edge-scroll";
import { FADE_SHAPE_LABELS, MIDDLE_SHAPES, shapeIndex } from "./fade-curve";
import { laneOf, placedOver, UNIT_PROPERTY, unitLength } from "./layout";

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

/**
 * The clips of the timeline: a stretch of a source laid on a lane. A clip is
 * named by its `clip` prop and holds a controller of its own; its parts (the
 * header, the trim and fade handles, the fade shades, the inputs) carry the
 * same name, and what they report goes through the Root with the name in the
 * details. Only the clip part itself gives its controller its options.
 */

/** The props every part of a clip takes. */
export interface ClipRef {
  /** The name of the clip it belongs to. */
  clip: string;
  id?: string;
}

/** The props of the clip part: its name, and what it holds. */
export interface ClipProps extends ClipRef {
  /** Whether every press is reported, as one with Shift, Cmd or Ctrl held is. @default false */
  additive?: boolean;
  defaultSelected?: boolean;
  defaultValue?: ClipValue;
  disabled?: boolean;
  /** The shortest the clip can be trimmed to. Defaults to the grid step. */
  minLength?: number;
  /** Whether dragging the header, or the keys, moves the clip. @default true */
  movable?: boolean;
  /** Whether it plays its source backwards: its start then trims the end of what it plays, as far as the source goes, and its end the start. @default false */
  reversed?: boolean;
  selected?: boolean;
  /** How long the source is: trimming stops where it runs out. */
  sourceLength?: number;
  value?: ClipValue;
}

export interface ClipPublicState extends TimelinePublicState {
  /** Whether the move of another clip carries it to another lane. */
  carried: boolean;
  /** Whether a pointer is moving, trimming or fading the clip. */
  dragging: boolean;
  /** The fade a pointer is dragging, if any. */
  fading: "in" | "out" | undefined;
  selected: boolean;
}

export interface ClipEdgeState extends ClipPublicState {
  /** The edge this part works on. */
  edge: "end" | "in" | "out" | "start";
}

/** What a fade shade draws: the area under the curve and the curve itself, in a 1 by 1 box. */
export interface ClipFadeState extends ClipEdgeState {
  fill: string;
  line: string;
}

/** What the clip's change reports: what moved (`target`), for a move how far and over which lane, whether Alt asks for a copy, the reason, the event, the clip's name, and `carry`. */
export type ClipChangeDetails = ChangeDetails<
  ClipChangeEventDetails["reason"]
> &
  Omit<ClipChangeEventDetails, "event" | "reason"> & {
    /** For a move: draws the clip named on `lane` until the move ends, where the drop takes it with the one moved, or back on its own lane with `null`; on the row `row.index` of `row.rows` the lane is cut into, when the drop makes as many there. Named, the clip moved is drawn there in place of the lane under the pointer. */
    carry: (
      clip: string,
      lane: Element | null,
      row?: { index: number; rows: number }
    ) => void;
    clip: string;
  };

/** What a clip's gesture ending reports. */
export type ClipCommitDetails = CommitDetails<
  ClipCommitEventDetails["reason"]
> &
  Omit<ClipCommitEventDetails, "event" | "reason"> & { clip: string };

type Slot<Props, Public = ClipPublicState> = SlotDefinition<
  TimelineState,
  TimelineApi,
  Props,
  Public
>;

/** The clip slots, by name. */
export type ClipSlots = {
  clip: Slot<ClipProps>;
  "clip-fade-in": Slot<ClipRef, ClipFadeState>;
  "clip-fade-in-curve": Slot<ClipRef, ClipEdgeState>;
  "clip-fade-in-curve-input": Slot<ClipRef, object>;
  "clip-fade-in-handle": Slot<ClipRef, ClipEdgeState>;
  "clip-fade-in-input": Slot<
    ClipRef & { getAriaValueText?: DescribePosition },
    object
  >;
  "clip-fade-out": Slot<ClipRef, ClipFadeState>;
  "clip-fade-out-curve": Slot<ClipRef, ClipEdgeState>;
  "clip-fade-out-curve-input": Slot<ClipRef, object>;
  "clip-fade-out-handle": Slot<ClipRef, ClipEdgeState>;
  "clip-fade-out-input": Slot<
    ClipRef & { getAriaValueText?: DescribePosition },
    object
  >;
  "clip-header": Slot<ClipRef>;
  "clip-input": Slot<ClipRef & { getAriaValueText?: DescribePosition }, object>;
  "clip-trim-end": Slot<ClipRef, ClipEdgeState>;
  "clip-trim-end-input": Slot<
    ClipRef & { getAriaValueText?: DescribePosition },
    object
  >;
  "clip-trim-start": Slot<ClipRef, ClipEdgeState>;
  "clip-trim-start-input": Slot<
    ClipRef & { getAriaValueText?: DescribePosition },
    object
  >;
};

/** What the timeline's `api` gives the clip parts. */
export interface ClipApi {
  /** The controller of the clip named in `props`; the clip part's own props give it its options. */
  clipFor: (
    state: TimelineState,
    props: ClipProps | ClipRef,
    owner?: boolean
  ) => ClipController;
  /** What each clip was given by its own part. */
  clipProps: Map<string, ClipProps>;
}

const describeNumber = (value: number) => String(Math.round(value * 100) / 100);

const SAMPLES = 16;

/** The points of a fade's curve, in a 1 by 1 box with the gain going up. */
function ramp(shape: FadeShape, edge: "in" | "out") {
  const points: string[] = [];
  for (let index = 0; index <= SAMPLES; index += 1) {
    const x = index / SAMPLES;
    const gain = fadeGain(shape, edge === "in" ? x : 1 - x);
    points.push(`${x} ${1 - gain}`);
  }
  return points;
}

/** The two paths of a fade, in a 1 by 1 box: the shade under the curve, and the curve. */
export function fadePaths(shape: FadeShape, edge: "in" | "out") {
  const points = ramp(shape, edge);
  return {
    fill: `M0 0H1L${[...points].reverse().join("L")}Z`,
    line: `M${points.join("L")}`,
  };
}

const SVG = "http://www.w3.org/2000/svg";

/** A fade's shape, linear when it has none. */
const shapeOf = (
  value: { fadeInShape?: FadeShape; fadeOutShape?: FadeShape },
  edge: "in" | "out"
) => (edge === "in" ? value.fadeInShape : value.fadeOutShape) ?? "linear";

const TARGETS = {
  end: "trim-end",
  in: "fade-in",
  out: "fade-out",
  start: "trim-start",
} as const;

/** The controllers of the clips, and what each was given. */
export function createClipApi(
  context: PrimitiveContext<TimelinePrimitiveOptions, TimelineState, string>,
  settings: () => {
    duration: number;
    grid: { offset: number; points?: readonly number[]; step: number };
    largeStep: number;
    step: number;
  },
  bump: () => void
): ClipApi {
  const controllers = new Map<string, ClipController>();
  const clipProps = new Map<string, ClipProps>();
  const provisional = new Set<string>();
  // The clips a move carries, drawn on the lanes the drop takes them to: back on their own once it ends.
  const carried = new Set<string>();
  const carry = (
    name: string,
    lane: Element | null,
    { index, rows }: { index: number; rows: number } = { index: 0, rows: 1 }
  ) => {
    const controller = controllers.get(name);
    const own = lane
      ?.closest("[data-timeline-viewport]")
      ?.querySelector(`[data-timeline-clip][data-clip="${CSS.escape(name)}"]`)
      ?.closest<HTMLElement>("[data-timeline-lane]");
    if (!controller) {
      return;
    }
    if (!(lane && own) || lane === own) {
      controller.carry(0);
      carried.delete(name);
      return;
    }
    const box = lane.getBoundingClientRect();
    controller.carry(
      (box.top +
        (index * box.height) / rows -
        own.getBoundingClientRect().top) /
        screenScale(own),
      lane.clientHeight / rows
    );
    carried.add(name);
  };
  const dropCarried = () => {
    for (const name of carried) {
      controllers.get(name)?.carry(0);
    }
    carried.clear();
  };
  /** The controller of a clip: made once, and again when the clip itself first binds after a part that started it. */
  const controllerFor = (
    name: string,
    options: ClipOptions,
    owner: boolean
  ) => {
    let controller = controllers.get(name);
    // A part that binds before the clip itself (custom elements make what a clip holds as they connect) starts the controller without what the clip was given: the clip starts it again, with it.
    if (controller && owner && provisional.has(name)) {
      provisional.delete(name);
      controller = undefined;
      // The parts that read the early one read this one now.
      queueMicrotask(bump);
    }
    if (controller) {
      if (owner) {
        const before = controller.getSnapshot().value;
        controller.setOptions(options);
        // The parts inside the clip read its value too (a fade's shape, an input's value): they are told, once this render is done, when it changed.
        if (!sameClip(before, controller.getSnapshot().value)) {
          queueMicrotask(bump);
        }
      }
    } else {
      controller = createClipController(options);
      controller.subscribe(bump);
      controllers.set(name, controller);
      if (!owner) {
        provisional.add(name);
      }
    }
    return controller;
  };
  return {
    clipFor: (state, props, owner = false) => {
      const name = String(props.clip);
      const own = props as ClipProps;
      const { duration, grid, largeStep, step } = settings();
      if (owner) {
        clipProps.set(name, own);
      }
      const options = {
        additive: own.additive ?? false,
        defaultSelected: own.defaultSelected ?? false,
        defaultValue: own.defaultValue,
        disabled: state.view.disabled || Boolean(own.disabled),
        duration,
        grid,
        largeStep,
        minLength: own.minLength ?? (grid.step > 0 ? grid.step : step),
        movable: own.movable ?? true,
        onDragEnd: dropCarried,
        onDragOffsetChange: (offset: number) => {
          dispatch(context, "onClipDragOffsetChange", offset, {
            clip: name,
            reason: "drag",
          });
        },
        onRemove: (event: KeyboardEvent) => {
          dispatch(context, "onClipRemove", name, {
            clip: name,
            event,
            reason: { event, reason: "keyboard" }.reason,
          });
        },
        onSelectedChange: (
          selected: boolean,
          details: { event: PointerEvent; reason: string }
        ) =>
          !dispatch(context, "onClipSelectedChange", selected, {
            clip: name,
            event: details.event,
            reason: details.reason,
          }),
        onValueChange: (
          value: ClipValue,
          details: {
            event?: Event;
            reason: string;
          }
        ) =>
          !dispatch(context, "onClipChange", value, {
            ...details,
            carry,
            clip: name,
          }),
        onValueCommit: (
          value: ClipValue,
          details: { event?: Event; reason: string }
        ) => {
          dispatch(context, "onClipCommitted", value, {
            ...details,
            clip: name,
          });
        },
        reversed: own.reversed ?? false,
        selected: own.selected,
        sourceLength: own.sourceLength,
        step,
        value: own.value,
        // Read when a gesture needs it: a clip is not drawn again at each step of a zoom.
        get zoom() {
          return context.store.get().frame.zoom as number | null;
        },
      };
      return controllerFor(name, options, owner);
    },
    clipProps,
  };
}

/** Which fade a drag is on, if any. */
function fadingOf(target: string | null | undefined): "in" | "out" | undefined {
  if (target === "fade-in") {
    return "in";
  }
  return target === "fade-out" ? "out" : undefined;
}

/** What a clip part reads of its clip. */
function stateOf(
  state: TimelineState,
  api: TimelineApi,
  props: ClipRef
): ClipPublicState {
  const view = api.clipFor(state, props).getSnapshot();
  const fading = fadingOf(view.dragTarget);
  return {
    carried: view.carried,
    disabled: view.disabled,
    dragging: view.dragging,
    fading,
    fitted: state.view.fitted,
    scrubbing: state.view.scrubbing,
    selected: view.selected,
  };
}

const attrsOf = (state: ClipPublicState, clip: string) => ({
  "data-carried": state.carried ? "" : undefined,
  "data-clip": clip,
  "data-disabled": state.disabled ? "" : undefined,
  "data-dragging": state.dragging ? "" : undefined,
  "data-fading": state.fading,
  "data-fitted": state.fitted ? "" : undefined,
  "data-selected": state.selected ? "" : undefined,
});

/** The slots of the clip and its parts. */
export function clipSlots(slot: SlotFactory<TimelineState, TimelineApi>) {
  const focusInput = (el: HTMLElement | undefined) =>
    el
      ?.querySelector<HTMLInputElement>('input[type="range"]')
      ?.focus({ preventScroll: true });

  /** A drag of `target` from a part of the clip: the press stops here, so the lane underneath takes none. */
  const press =
    (target: ClipTarget, focus: "clip" | "own") =>
    (
      event: PointerEvent,
      context: {
        api: TimelineApi;
        el: HTMLElement | undefined;
        props: ClipRef;
        store: { get: () => TimelineState };
      }
    ) => {
      const { api, el, props, store } = context;
      if (event.button !== 0) {
        return;
      }
      event.stopPropagation();
      const controller = api.clipFor(store.get(), props);
      const own = api.clipProps.get(String(props.clip));
      const { disabled } = controller.getSnapshot();
      const enabled =
        !disabled && (target !== "move" || (own?.movable ?? true));
      if (!(el && enabled)) {
        return;
      }
      event.preventDefault();
      if (focus === "own") {
        focusInput(el);
      } else {
        focusInput(
          el.closest<HTMLElement>('[data-slot="timeline-clip"]') ?? el
        );
      }
      controller.press(target, event, el, laneOf(el));
    };

  /** A native input of the clip that works on `edge`. */
  const edgeInput = (edge: "end" | "in" | "out" | "start") => {
    const target = TARGETS[edge];
    return slot<ClipRef & { getAriaValueText?: DescribePosition }>({
      attrs: (state, { api, props }) => {
        const controller = api.clipFor(state, props);
        const view = controller.getSnapshot();
        const { value } = view;
        const describe = props.getAriaValueText ?? describeNumber;
        const current = {
          end: clipEnd(value),
          in: value.fadeIn,
          out: value.fadeOut,
          start: value.start,
        }[edge];
        const [min, max] =
          edge === "in" || edge === "out"
            ? [
                0,
                Math.max(
                  0,
                  value.length - (edge === "in" ? value.fadeOut : value.fadeIn)
                ),
              ]
            : controller.edgeRange(target);
        return {
          "aria-valuetext": describe(current, state.duration),
          disabled: view.disabled ? "" : undefined,
          max: String(max),
          min: String(min),
          step: "any",
          style: css(hiddenInput),
          type: "range",
          value: String(current),
        };
      },
      on: {
        change: (
          event: Event,
          {
            api,
            el,
            props,
            store,
          }: {
            api: TimelineApi;
            el: HTMLElement | undefined;
            props: ClipRef;
            store: { get: () => TimelineState };
          }
        ) =>
          api
            .clipFor(store.get(), props)
            .edgeTypeAt(target, Number((el as HTMLInputElement).value), event),
        keydown: (
          event: KeyboardEvent,
          {
            api,
            props,
            store,
          }: {
            api: TimelineApi;
            props: ClipRef;
            store: { get: () => TimelineState };
          }
        ) => {
          const controller = api.clipFor(store.get(), props);
          if (controller.getSnapshot().disabled) {
            return;
          }
          if ((edge === "in" || edge === "out") && event.key === "Enter") {
            // Enter steps the shape, as a click on the handle does.
            event.preventDefault();
            controller.cycleFadeShape(edge, "keyboard", event);
            return;
          }
          if (controller.edgeKeyDown(target, event)) {
            event.preventDefault();
            // Delete took the fade away: it is not for the clip, or the page, to remove anything too.
            if (
              (edge === "in" || edge === "out") &&
              (event.key === "Delete" || event.key === "Backspace")
            ) {
              event.stopPropagation();
            }
          }
        },
      },
      props: { clip: "key", getAriaValueText: "value" },
    });
  };

  /** A handle that trims or fades an edge by dragging. */
  const edgeHandle = (edge: "end" | "in" | "out" | "start") => {
    const fade = edge === "in" || edge === "out";
    return slot({
      attrs: (
        state: TimelineState,
        { api, props }: { api: TimelineApi; props: ClipRef }
      ) => {
        const view = stateOf(state, api, props);
        let place = {};
        if (fade) {
          place =
            edge === "in"
              ? {
                  "inset-inline-start":
                    "calc(var(--clip-unit) * var(--clip-fade-in))",
                }
              : {
                  "inset-inline-end":
                    "calc(var(--clip-unit) * var(--clip-fade-out))",
                };
        }
        return {
          ...attrsOf(view, String(props.clip)),
          "data-edge": edge,
          "data-shape": fade
            ? shapeOf(api.clipFor(state, props).getSnapshot().value, edge)
            : undefined,
          style: css({
            ...place,
            ...(fade ? { position: "absolute" } : {}),
            "touch-action": "none",
          }),
        };
      },
      // A fade's handle draws its curve, as the waveform's does.
      bind: fade
        ? (el, part) => {
            const svg = el.ownerDocument.createElementNS(SVG, "svg");
            svg.setAttribute("aria-hidden", "true");
            svg.setAttribute("viewBox", "-0.25 -0.25 1.5 1.5");
            const path = el.ownerDocument.createElementNS(SVG, "path");
            path.setAttribute("fill", "none");
            path.setAttribute("stroke", "currentColor");
            path.setAttribute("stroke-linecap", "round");
            path.setAttribute("stroke-width", "1.5");
            path.setAttribute("vector-effect", "non-scaling-stroke");
            svg.append(path);
            el.append(svg);
            const paint = () => {
              const { value } = part.api
                .clipFor(part.store.get(), part.props)
                .getSnapshot();
              const { line } = fadePaths(shapeOf(value, edge), edge);
              if (path.getAttribute("d") !== line) {
                path.setAttribute("d", line);
              }
            };
            paint();
            const off = part.store.subscribe(paint);
            return () => {
              off();
              svg.remove();
            };
          }
        : undefined,
      on: {
        pointerdown: press(TARGETS[edge], "own"),
      },
      props: { clip: "key" },
      state: (
        state: TimelineState,
        { api, props }: { api: TimelineApi; props: ClipRef }
      ) => ({ ...stateOf(state, api, props), edge }),
    });
  };

  /** The handle on the middle of a fade's curve: drag it up for a faster fade, down for a slower one. */
  const curveHandle = (edge: "in" | "out") =>
    slot({
      attrs: (
        state: TimelineState,
        { api, props }: { api: TimelineApi; props: ClipRef }
      ) => {
        const view = stateOf(state, api, props);
        const { value } = api.clipFor(state, props).getSnapshot();
        const shape =
          (edge === "in" ? value.fadeInShape : value.fadeOutShape) ?? "linear";
        const length = edge === "in" ? "--clip-fade-in" : "--clip-fade-out";
        const along = `calc(var(--clip-unit) * var(${length}) / 2)`;
        return {
          ...attrsOf(view, String(props.clip)),
          "data-edge": edge,
          "data-shape": shape,
          style: css({
            [edge === "in" ? "inset-inline-start" : "inset-inline-end"]: along,
            position: "absolute",
            top: `calc(var(--clip-fade-top, 0px) + (100% - var(--clip-fade-top, 0px)) * ${1 - fadeGain(shape, 0.5)})`,
            "touch-action": "none",
          }),
        };
      },
      on: {
        pointerdown: (
          event: PointerEvent,
          {
            api,
            el,
            props,
            store,
          }: {
            api: TimelineApi;
            el: HTMLElement | undefined;
            props: ClipRef;
            store: { get: () => TimelineState };
          }
        ) => {
          if (event.button !== 0 || !el) {
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          focusInput(el);
          api.clipFor(store.get(), props).fadeCurvePress(edge, event, el);
        },
      },
      props: { clip: "key" },
      state: (
        state: TimelineState,
        { api, props }: { api: TimelineApi; props: ClipRef }
      ) => ({ ...stateOf(state, api, props), edge }),
    });

  /** The native input of a fade's curve handle: its shape, from the slowest to the fastest. */
  const curveInput = (edge: "in" | "out") =>
    slot({
      attrs: (
        state: TimelineState,
        { api, props }: { api: TimelineApi; props: ClipRef }
      ) => {
        const view = api.clipFor(state, props).getSnapshot();
        const shape =
          (edge === "in" ? view.value.fadeInShape : view.value.fadeOutShape) ??
          "linear";
        return {
          "aria-valuetext": FADE_SHAPE_LABELS[shape],
          disabled: view.disabled ? "" : undefined,
          max: String(MIDDLE_SHAPES.length - 1),
          min: "0",
          step: "1",
          style: css(hiddenInput),
          type: "range",
          value: String(shapeIndex(shape)),
        };
      },
      on: {
        change: (
          event: Event,
          {
            api,
            el,
            props,
            store,
          }: {
            api: TimelineApi;
            el: HTMLElement | undefined;
            props: ClipRef;
            store: { get: () => TimelineState };
          }
        ) =>
          api
            .clipFor(store.get(), props)
            .fadeCurveTypeAt(
              edge,
              Number((el as HTMLInputElement).value),
              event
            ),
        keydown: (
          event: KeyboardEvent,
          {
            api,
            props,
            store,
          }: {
            api: TimelineApi;
            props: ClipRef;
            store: { get: () => TimelineState };
          }
        ) => {
          if (api.clipFor(store.get(), props).fadeCurveKeyDown(edge, event)) {
            event.preventDefault();
            event.stopPropagation();
          }
        },
      },
      props: { clip: "key" },
    });

  /** The shade of a fade: its curve, in a 1 by 1 box. */
  const fadeShade = (edge: "in" | "out") =>
    slot({
      attrs: (
        state: TimelineState,
        { api, props }: { api: TimelineApi; props: ClipRef }
      ) => {
        const view = api.clipFor(state, props).getSnapshot();
        const length = edge === "in" ? view.value.fadeIn : view.value.fadeOut;
        const property = edge === "in" ? "--clip-fade-in" : "--clip-fade-out";
        return {
          ...attrsOf(stateOf(state, api, props), String(props.clip)),
          "aria-hidden": "true",
          // What a framework that cannot draw from the state draws the curve from.
          "data-edge-in": edge === "in" ? "" : undefined,
          "data-shape":
            (edge === "in"
              ? view.value.fadeInShape
              : view.value.fadeOutShape) ?? "linear",
          focusable: "false",
          preserveAspectRatio: "none",
          style: css({
            // A positioned svg does not stretch between top and bottom without a height. `--clip-fade-top` leaves room above it, from a class: a style given to the part replaces this one.
            display: length > 0 ? undefined : "none",
            height: "calc(100% - var(--clip-fade-top, 0px))",
            "pointer-events": "none",
            position: "absolute",
            top: "var(--clip-fade-top, 0px)",
            width: `calc(var(--clip-unit) * var(${property}))`,
            ...(edge === "in"
              ? { "inset-inline-start": "0" }
              : { "inset-inline-end": "0" }),
          }),
          viewBox: "0 0 1 1",
        };
      },
      props: { clip: "key" },
      state: (
        state: TimelineState,
        { api, props }: { api: TimelineApi; props: ClipRef }
      ) => {
        const { value } = api.clipFor(state, props).getSnapshot();
        const shape =
          (edge === "in" ? value.fadeInShape : value.fadeOutShape) ?? "linear";
        return {
          ...stateOf(state, api, props),
          edge,
          ...fadePaths(shape, edge),
        };
      },
    });

  return {
    clip: slot({
      attrs: (
        state: TimelineState,
        { api, props }: { api: TimelineApi; props: ClipProps }
      ) => {
        const view = api.clipFor(state, props, true).getSnapshot();
        const { value } = view;
        const { fadeIn, fadeOut, length, offset, start } = value;
        const fading = fadingOf(view.dragTarget);
        return {
          ...attrsOf(
            {
              carried: view.carried,
              disabled: view.disabled,
              dragging: view.dragging,
              fading,
              fitted: state.view.fitted,
              scrubbing: state.view.scrubbing,
              selected: view.selected,
            },
            String(props.clip)
          ),
          "data-timeline-clip": "",
          style: css({
            ...placedOver(start, length),
            "--clip-drag-y": `${view.dragOffset}px`,
            "--clip-fade-in": String(fadeIn),
            // How long each fade can grow: up to where the other one begins.
            "--clip-fade-in-max": String(length - fadeOut),
            "--clip-fade-out": String(fadeOut),
            "--clip-fade-out-max": String(length - fadeIn),
            "--clip-offset": String(offset),
            // A unit inside the clip: fitted, the timeline's unit is a share of the lane, which inside the clip would be a share of the clip.
            "--clip-unit": state.view.fitted
              ? unitLength(null, length)
              : `var(${UNIT_PROPERTY})`,
            ...(props.sourceLength === undefined
              ? {}
              : { "--clip-source-length": String(props.sourceLength) }),
            "touch-action": "none",
            transform:
              view.dragging || view.carried
                ? "translateY(var(--clip-drag-y))"
                : undefined,
            ...(view.dragHeight === undefined
              ? {}
              : { height: `${view.dragHeight}px` }),
          }),
        };
      },
      on: {
        // A press on the body selects the clip and puts the cursor there, and a drag scrubs it: the header moves the clip.
        pointerdown: (
          event: PointerEvent,
          {
            api,
            el,
            props,
            store,
          }: {
            api: TimelineApi;
            el: HTMLElement | undefined;
            props: ClipProps;
            store: { get: () => TimelineState };
          }
        ) => {
          const state = store.get();
          const controller = api.clipFor(state, props, true);
          if (
            !el ||
            controller.getSnapshot().disabled ||
            state.view.disabled ||
            event.button !== 0
          ) {
            return;
          }
          controller.select(event);
          const lane = laneOf(el);
          if (lane) {
            api.controller.pressSeek(event, el, lane);
          }
          focusInput(el);
        },
      },
      props: {
        additive: "boolean",
        clip: "key",
        defaultSelected: "boolean",
        defaultValue: "value",
        disabled: "boolean",
        minLength: "number",
        movable: "boolean",
        reversed: "boolean",
        selected: "boolean",
        sourceLength: "number",
        value: "value",
      },
      state: (
        state: TimelineState,
        { api, props }: { api: TimelineApi; props: ClipProps }
      ) => ({ ...stateOf(state, api, props) }),
    }),
    "clip-fade-in": fadeShade("in"),
    "clip-fade-in-curve": curveHandle("in"),
    "clip-fade-in-curve-input": curveInput("in"),
    "clip-fade-in-handle": edgeHandle("in"),
    "clip-fade-in-input": edgeInput("in"),
    "clip-fade-out": fadeShade("out"),
    "clip-fade-out-curve": curveHandle("out"),
    "clip-fade-out-curve-input": curveInput("out"),
    "clip-fade-out-handle": edgeHandle("out"),
    "clip-fade-out-input": edgeInput("out"),
    // The strip of the clip that moves it by dragging.
    "clip-header": slot({
      attrs: (
        state: TimelineState,
        { api, props }: { api: TimelineApi; props: ClipRef }
      ) => ({
        ...attrsOf(stateOf(state, api, props), String(props.clip)),
        "data-timeline-clip-header": "",
        style: css({ "touch-action": "none" }),
      }),
      on: { pointerdown: press("move", "clip") },
      props: { clip: "key" },
      state: (
        state: TimelineState,
        { api, props }: { api: TimelineApi; props: ClipRef }
      ) => stateOf(state, api, props),
    }),
    // The clip's own native input: it moves the clip from the keyboard and carries its name.
    "clip-input": slot<ClipRef & { getAriaValueText?: DescribePosition }>({
      attrs: (state, { api, props }) => {
        const controller = api.clipFor(state, props);
        const view = controller.getSnapshot();
        const { value } = view;
        const describe = props.getAriaValueText ?? describeNumber;
        return {
          "aria-valuetext": `${describe(value.start, state.duration)} to ${describe(value.start + value.length, state.duration)}`,
          disabled: view.disabled ? "" : undefined,
          max: String(Math.max(0, state.duration - value.length)),
          min: "0",
          step: "any",
          style: css(hiddenInput),
          type: "range",
          value: String(value.start),
        };
      },
      on: {
        change: (
          event: Event,
          {
            api,
            el,
            props,
            store,
          }: {
            api: TimelineApi;
            el: HTMLElement | undefined;
            props: ClipRef;
            store: { get: () => TimelineState };
          }
        ) =>
          api
            .clipFor(store.get(), props)
            .moveTypeAt(Number((el as HTMLInputElement).value), event),
        keydown: (
          event: KeyboardEvent,
          {
            api,
            props,
            store,
          }: {
            api: TimelineApi;
            props: ClipRef;
            store: { get: () => TimelineState };
          }
        ) => {
          if (api.clipFor(store.get(), props).keyDown(event)) {
            event.preventDefault();
          }
        },
      },
      props: { clip: "key", getAriaValueText: "value" },
    }),
    "clip-trim-end": edgeHandle("end"),
    "clip-trim-end-input": edgeInput("end"),
    "clip-trim-start": edgeHandle("start"),
    "clip-trim-start-input": edgeInput("start"),
  } as ClipSlots;
}
