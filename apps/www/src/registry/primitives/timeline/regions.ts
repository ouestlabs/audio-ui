import {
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
} from "./core";
import { laneOf, placedOver } from "./layout";
import { changesOf, readsIts } from "./reads";
import {
  createRegionController,
  type RegionController,
  type RegionOptions,
} from "./region-controller";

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
 * The regions of the timeline: a stretch laid over a lane, such as a loop or a
 * selection. A region is named by its `region` prop and holds a controller of
 * its own; its edges and its input carry the same name, and what they report
 * goes through the Root, `onRegionChange` and `onRegionCommitted`, with the
 * name and the edge in the details.
 */

export type RangeValue = readonly [number, number];

/** The props every part of a region takes. */
export interface RegionRef {
  id?: string;
  /** The name of the region it belongs to. */
  region: string;
}

/** The props of the region part: its name, and what it holds. */
export interface RegionProps extends RegionRef {
  defaultValue?: RangeValue;
  disabled?: boolean;
  /** Whether dragging across empty lane draws a new region. @default false */
  drawable?: boolean;
  /** The least room the region is drawn with, in px. @default 0 */
  minDrawnWidth?: number;
  /** The shortest the region can be. Defaults to the grid step. */
  minLength?: number;
  /** Whether dragging the body, or the keys, moves the region. @default true */
  movable?: boolean;
  value?: RangeValue;
}

export interface RegionPublicState extends TimelinePublicState {
  /** Whether a pointer is moving, resizing or drawing the region. */
  dragging: boolean;
}

export interface RegionEdgeState extends RegionPublicState {
  edge: "end" | "start";
}

/** What a region's change reports. */
export interface RegionChangeDetails {
  edge: "both" | "end" | "start";
  event?: Event;
  reason: string;
  /** The name of the region that moved. */
  region: string;
  source?: string;
}

export interface RegionCommitDetails {
  edge: "both" | "end" | "start";
  event?: Event;
  reason: string;
  region: string;
}

type Slot<Props, Public = RegionPublicState> = SlotDefinition<
  TimelineState,
  TimelineApi,
  Props,
  Public
>;

type InputSlot = Slot<
  RegionRef & { getAriaValueText?: DescribePosition },
  object
>;

/** The region slots, by name. */
export type RegionSlots = {
  region: Slot<RegionProps>;
  "region-end": Slot<RegionRef, RegionEdgeState>;
  "region-end-input": InputSlot;
  "region-input": InputSlot;
  "region-start": Slot<RegionRef, RegionEdgeState>;
  "region-start-input": InputSlot;
};

/** What the timeline's `api` gives the region parts. */
export interface RegionApi {
  /** The controller of the region named in `props`; the region part's own props give it its options. */
  regionFor: (
    state: TimelineState,
    props: RegionProps | RegionRef,
    owner?: boolean
  ) => RegionController;
  /** What each region was given by its own part. */
  regionProps: Map<string, RegionProps>;
}

const describeNumber = (value: number) => String(Math.round(value * 100) / 100);

export function createRegionApi(
  context: PrimitiveContext<TimelinePrimitiveOptions, TimelineState, string>,
  settings: () => {
    duration: number;
    grid: { offset: number; points?: readonly number[]; step: number };
    largeStep: number;
    step: number;
  },
  bump: (name: string) => void
): RegionApi {
  const controllers = new Map<string, RegionController>();
  const regionProps = new Map<string, RegionProps>();
  const provisional = new Set<string>();
  /** The controller of a region: made once, and again when the region itself first binds after a part that started it. */
  const controllerFor = (
    name: string,
    options: RegionOptions,
    owner: boolean
  ) => {
    let controller = controllers.get(name);
    // A part that binds before the region itself starts the controller without what the region was given: the region starts it again, with it.
    if (controller && owner && provisional.has(name)) {
      provisional.delete(name);
      controller = undefined;
      queueMicrotask(() => bump(changesOf("region", name)));
    }
    if (controller) {
      if (owner) {
        const before = controller.getSnapshot();
        controller.setOptions(options);
        // What the region was given changes what its other parts show, its handles' inputs: they draw it again, as a view that draws only the part given new props would leave them as they were.
        if (controller.getSnapshot() !== before) {
          queueMicrotask(() => bump(changesOf("region", name)));
        }
      }
    } else {
      controller = createRegionController(options);
      controller.subscribe(() => bump(changesOf("region", name)));
      controllers.set(name, controller);
      if (!owner) {
        provisional.add(name);
      }
    }
    return controller;
  };
  return {
    regionFor: (state, props, owner = false) => {
      const name = String(props.region);
      const own = props as RegionProps;
      const { duration, grid, largeStep, step } = settings();
      if (owner) {
        regionProps.set(name, own);
      }
      const options = {
        defaultValue: own.defaultValue,
        disabled: state.view.disabled || Boolean(own.disabled),
        drawable: own.drawable ?? false,
        duration,
        grid,
        largeStep,
        minDrawnWidth: own.minDrawnWidth ?? 0,
        minLength: own.minLength ?? (grid.step > 0 ? grid.step : step),
        movable: own.movable ?? true,
        onValueChange: (
          value: RangeValue,
          details: { event?: Event; reason: string }
        ) =>
          !dispatch(context, "onRegionChange", value, {
            ...details,
            region: name,
          }),
        onValueCommit: (
          value: RangeValue,
          details: { event?: Event; reason: string }
        ) => {
          dispatch(context, "onRegionCommitted", value, {
            ...details,
            region: name,
          });
        },
        step,
        value: own.value,
        get zoom() {
          return context.store.get().frame.zoom as number | null;
        },
      };
      return controllerFor(name, options, owner);
    },
    regionProps,
  };
}

const publicOf = (
  state: TimelineState,
  api: TimelineApi,
  props: RegionRef
): RegionPublicState => ({
  disabled: api.regionFor(state, props).getSnapshot().disabled,
  dragging: api.regionFor(state, props).getSnapshot().dragging,
  fitted: state.view.fitted,
  scrubbing: state.view.scrubbing,
});

const attrsOf = (state: RegionPublicState, region: string) => ({
  "data-disabled": state.disabled ? "" : undefined,
  "data-dragging": state.dragging ? "" : undefined,
  "data-fitted": state.fitted ? "" : undefined,
  "data-region": region,
  "data-scrubbing": state.scrubbing ? "" : undefined,
});

export function regionSlots(slot: SlotFactory<TimelineState, TimelineApi>) {
  /** A drag of `edge` from a part of the region: the press stops here, so the lane underneath takes none. */
  const press =
    (side: "both" | "end" | "start") =>
    (
      event: PointerEvent,
      {
        api,
        el,
        props,
        store,
      }: {
        api: TimelineApi;
        el: HTMLElement | undefined;
        props: RegionRef;
        store: { get: () => TimelineState };
      }
    ) => {
      if (event.button !== 0) {
        return;
      }
      event.stopPropagation();
      const controller = api.regionFor(store.get(), props);
      const own = api.regionProps.get(String(props.region));
      const enabled =
        !controller.getSnapshot().disabled &&
        (side !== "both" || (own?.movable ?? true));
      if (!(el && enabled)) {
        return;
      }
      event.preventDefault();
      if (side !== "both") {
        el.querySelector<HTMLInputElement>('input[type="range"]')?.focus({
          preventScroll: true,
        });
      }
      controller.press(side, event, el, laneOf(el));
    };

  const edge = (kind: "end" | "start") =>
    slot({
      attrs: (
        state: TimelineState,
        { api, props }: { api: TimelineApi; props: RegionRef }
      ) => ({
        ...attrsOf(publicOf(state, api, props), String(props.region)),
        "data-edge": kind,
        style: css({ "touch-action": "none" }),
      }),
      on: { pointerdown: press(kind) },
      props: { region: "key" },
      selects: readsIts("region"),
      state: (
        state: TimelineState,
        { api, props }: { api: TimelineApi; props: RegionRef }
      ) => ({ ...publicOf(state, api, props), edge: kind }),
    });

  const edgeInput = (kind: "end" | "start") =>
    slot<RegionRef & { getAriaValueText?: DescribePosition }>({
      attrs: (state, { api, props }) => {
        const controller = api.regionFor(state, props);
        const view = controller.getSnapshot();
        const current = kind === "start" ? view.value[0] : view.value[1];
        const [min, max] = controller.edgeRange(kind);
        return {
          "aria-valuetext": (props.getAriaValueText ?? describeNumber)(
            current,
            state.duration
          ),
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
            props: RegionRef;
            store: { get: () => TimelineState };
          }
        ) =>
          api
            .regionFor(store.get(), props)
            .edgeTypeAt(kind, Number((el as HTMLInputElement).value), event),
        keydown: (
          event: KeyboardEvent,
          {
            api,
            props,
            store,
          }: {
            api: TimelineApi;
            props: RegionRef;
            store: { get: () => TimelineState };
          }
        ) => {
          if (api.regionFor(store.get(), props).edgeKeyDown(kind, event)) {
            event.preventDefault();
          }
        },
      },
      props: { getAriaValueText: "value", region: "key" },
      selects: readsIts("region"),
    });

  return {
    region: slot<RegionProps, RegionPublicState>({
      attrs: (
        state: TimelineState,
        { api, props }: { api: TimelineApi; props: RegionProps }
      ) => {
        const view = api.regionFor(state, props, true).getSnapshot();
        const [start, end] = view.value;
        const placed = placedOver(start, end - start);
        const minDrawn = props.minDrawnWidth ?? 0;
        return {
          ...attrsOf(
            {
              disabled: view.disabled,
              dragging: view.dragging,
              fitted: state.view.fitted,
              scrubbing: state.view.scrubbing,
            },
            String(props.region)
          ),
          style: css({
            ...placed,
            ...(minDrawn > 0
              ? {
                  width: `max(${placed.width}, calc(${minDrawn}px + ${placed.width} / 2))`,
                }
              : {}),
            "touch-action": "none",
          }),
        };
      },
      // Drawing a new region across empty lane: the press is listened for on the lane itself, which the region does not render.
      bind: (el, part) => {
        const handleDown = (event: PointerEvent) => {
          const given = part.props as RegionProps;
          const controller = part.api.regionFor(part.store.get(), given, true);
          const lane = event.currentTarget as HTMLElement;
          if (given.drawable && !controller.getSnapshot().disabled) {
            controller.pressDraw(event, lane);
          }
        };
        let lane: HTMLElement | null = null;
        let disposed = false;
        // The lane is looked for once the region is in the document: a framework may bind it before.
        queueMicrotask(() => {
          lane = laneOf(el);
          if (!disposed) {
            lane?.addEventListener("pointerdown", handleDown);
          }
        });
        return () => {
          disposed = true;
          lane?.removeEventListener("pointerdown", handleDown);
        };
      },
      on: { pointerdown: press("both") },
      props: {
        defaultValue: "value",
        disabled: "boolean",
        drawable: "boolean",
        minDrawnWidth: "number",
        minLength: "number",
        movable: "boolean",
        region: "key",
        value: "value",
      },
      selects: readsIts("region"),
      state: (
        state: TimelineState,
        { api, props }: { api: TimelineApi; props: RegionProps }
      ) => ({
        disabled: api.regionFor(state, props, true).getSnapshot().disabled,
        dragging: api.regionFor(state, props, true).getSnapshot().dragging,
        fitted: state.view.fitted,
        scrubbing: state.view.scrubbing,
      }),
    }),
    "region-end": edge("end"),
    "region-end-input": edgeInput("end"),
    // The region's own native input: it moves the region from the keyboard and carries its name.
    "region-input": slot<RegionRef & { getAriaValueText?: DescribePosition }>({
      attrs: (state, { api, props }) => {
        const view = api.regionFor(state, props).getSnapshot();
        const [start, end] = view.value;
        const describe = props.getAriaValueText ?? describeNumber;
        return {
          "aria-valuetext": `${describe(start, state.duration)} to ${describe(end, state.duration)}`,
          disabled: view.disabled ? "" : undefined,
          max: String(Math.max(0, state.duration - (end - start))),
          min: "0",
          step: "any",
          style: css(hiddenInput),
          type: "range",
          value: String(start),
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
            props: RegionRef;
            store: { get: () => TimelineState };
          }
        ) =>
          api
            .regionFor(store.get(), props)
            .moveTypeAt(Number((el as HTMLInputElement).value), event),
        keydown: (
          event: KeyboardEvent,
          {
            api,
            props,
            store,
          }: {
            api: TimelineApi;
            props: RegionRef;
            store: { get: () => TimelineState };
          }
        ) => {
          if (api.regionFor(store.get(), props).keyDown(event)) {
            event.preventDefault();
          }
        },
      },
      props: { getAriaValueText: "value", region: "key" },
      selects: readsIts("region"),
    }),
    "region-start": edge("start"),
    "region-start-input": edgeInput("start"),
  } as RegionSlots;
}
