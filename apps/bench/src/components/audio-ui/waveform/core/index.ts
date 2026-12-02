import type { ChangeDetails, CommitDetails } from "@ui-sdk/core";
import {
  bindDrag,
  createChange,
  createViewport,
  css,
  definePrimitive,
  dispatch,
  type PointerSample,
  type PrimitiveContext,
  type PrimitiveInstance,
  type PropSpec,
  type SlotDefinition,
} from "@ui-sdk/core";
import { clamp } from "@ui-sdk/core/number";
import {
  moveRange,
  normalizeRange,
  type RangeEdge,
  type RangeValue,
} from "./grid";
import {
  attachWaveformGl,
  type WaveformChannels,
  type WaveformPainter,
} from "./paint-gl";
import { formatTime, rulerTicks } from "./ruler";
import type { Source } from "./source";
import { createStore, type Store } from "./store";
import {
  revealed,
  shownWindow,
  viewportOf,
  type WaveformWindow,
  windowAt,
  windowOf,
} from "./window";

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
  displayed: (state: State) => Value,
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
    if (same?.(value, displayed(state()))) {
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
    /** Drops the gesture that runs, with no end heard. */
    cancel() {
      const dropped = running;
      running = null;
      dropped?.stop();
    },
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

export type { WaveformChannels } from "./paint-gl";
export { formatTime } from "./ruler";
export type { WaveformWindow } from "./window";

/** The most pixels one sample is drawn over, at the closest zoom. */
const SAMPLE_PIXELS = 16;
/** How far a finger goes before it is scrubbing, not about to pinch. */
const TOUCH_SLOP = 6;
/** The closest zoom with no samples to measure it by. */
const MOST_ZOOM = 100;
/** The pixels in a line and a page of wheel delta, for a wheel that counts in those. */
const WHEEL_UNIT = [1, 16, 400] as const;

/**
 * The waveform: a position to seek, a stretch of the audio shown, regions to
 * move and resize, and the canvas and the bars painted outside any render.
 * The press, the scrub, the keys, the Shift + drag selection and the regions
 * are the primitive's own (`waveform.ts`); the painters are beside it.
 *
 * The position reaches the DOM in one place, the Root's `bind`: the
 * `--waveform-position` CSS variable the playhead and thumb follow, the store
 * the painters read, and the input assistive technology reads. A live `source`
 * therefore paints every frame with no render.
 *
 * A region is named, by its `region` prop, and holds a value of its own.
 * What it reports goes through the Root, `onRegionChange` and
 * `onRegionCommitted`, with the region's name and the edge in the details.
 */

/** What a change to a region moves: its start, its end, or the whole region with `"both"`. */
export type WaveformRegionEdge = RangeEdge;
/** A region as `[start, end]`, in `duration` units. */
export type WaveformRegionValue = RangeValue;

const noop = () => undefined;

const POSITION_PROPERTY = "--waveform-position";

/** A share of the track is meaningful whatever unit `duration` is in. */
const describeAsPercent = (value: number, duration: number) =>
  `${Math.round((duration > 0 ? value / duration : 0) * 100)}%`;

export type DescribeValue = (value: number, duration: number) => string;

/** A live position, in `duration` units. */
export type PositionSource = Source<number>;

export interface WaveformPrimitiveOptions {
  /** The audio's samples, a channel each, drawn as the real shape of the sound by the `wave` part: the exact highest and lowest of each column, their RMS inside, a row a channel. */
  channels?: WaveformChannels;
  /** The stretch shown at first, when the waveform holds it. */
  defaultRange?: WaveformWindow;
  defaultValue?: number;
  disabled?: boolean;
  /** Length of the audio, in the unit `value` is in. @default 1 */
  duration?: number;
  /** Step for Page Up/Page Down and Shift + arrow keys. Defaults to a tenth of `duration`. */
  largeStep?: number;
  /** Whether the audio is still on its way. @default false */
  loading?: boolean;
  /** The form field's name. */
  name?: string;
  /** The stretch shown moved: by the wheel, a pinch, a key, the scrollbar, or following the position. */
  onRangeChange?: (range: WaveformWindow, details: ChangeDetails) => void;
  /** A Shift + drag moved the selection: `[start, end]`, with `details.cancel()` to keep it. */
  onRegionChange?: (
    value: WaveformRegionValue,
    details: RegionChangeDetails
  ) => void;
  onRegionCommitted?: (
    value: WaveformRegionValue,
    details: RegionCommitDetails
  ) => void;
  onSelectionChange?: (
    range: readonly [number, number],
    details: ChangeDetails
  ) => void;
  onSelectionCommitted?: (
    range: readonly [number, number],
    details: CommitDetails
  ) => void;
  onValueChange?: (value: number, details: ChangeDetails) => void;
  onValueCommit?: (value: number, details: CommitDetails) => void;
  /** The stretch of the audio shown, `[start, end]` in `duration` units. */
  range?: WaveformWindow;
  /** A live position followed outside any render; takes precedence over `value`. */
  source?: PositionSource;
  /** Step for the arrow keys. Defaults to a hundredth of `duration`. */
  step?: number;
  value?: number;
  /** Whether the person can zoom and scroll through time: the wheel, Ctrl or ⌘ and the wheel, a pinch, the keys `+` `-` `0`, the scrollbar. @default false */
  zoomable?: boolean;
}

/** What a region's change reports. */
export interface RegionChangeDetails extends ChangeDetails {
  edge: WaveformRegionEdge;
  /** The name of the region that moved. */
  region: string;
}

/** What a region's commit reports. */
export interface RegionCommitDetails extends CommitDetails {
  edge: WaveformRegionEdge;
  region: string;
}

export interface WaveformState {
  /** The samples the `wave` part draws. */
  channels: WaveformChannels | undefined;
  disabled: boolean;
  /** Where a drag has taken the position, held until release so a controlled position that lags cannot pull the waveform back. */
  draft: number | null;
  /** Whether a pointer is scrubbing or selecting. */
  dragging: boolean;
  duration: number;
  largeStep: number;
  loading: boolean;
  name: string | undefined;
  /** The stretch of the audio shown, as held: `null` shows all of it. Read it with `shownOf`. */
  range: WaveformWindow | null;
  /** Counts the changes a region made, so the parts read them again. */
  regions: number;
  /** The live position the waveform follows, when it has one. */
  source: PositionSource | undefined;
  step: number;
  /** The position the app holds, or the waveform's own. */
  value: number;
  /** The window as ui-sdk's viewport reads it, written before each gesture. */
  viewport: { x: number; y: number; zoom: number };
  zoomable: boolean;
}

/** What a view draws a waveform from. */
export interface WaveformView {
  disabled: boolean;
  dragging: boolean;
  duration: number;
  largeStep: number;
  loading: boolean;
  range: readonly [number, number];
  step: number;
  /** The position as displayed: the dragged one while a pointer moves it, or the live source's. */
  value: number;
}

/** What a part reads of the waveform. */
export interface WaveformPublicState {
  disabled: boolean;
  /** Whether a pointer is scrubbing the waveform. */
  dragging: boolean;
  /** Whether the audio is still on its way: there is nothing to seek yet. */
  loading: boolean;
}

/** What a region's parts read of it. */
export interface RegionPublicState extends WaveformPublicState {
  /** The region, as `[start, end]`. */
  value: WaveformRegionValue;
}

/** The props every part takes. */
interface PartProps {
  id?: string;
}

/** The props of a region part: its name, and what it holds. */
export interface RegionProps extends PartProps {
  defaultValue?: WaveformRegionValue;
  disabled?: boolean;
  minLength?: number;
  movable?: boolean;
  /** The name of the region: what keys it and what its changes report. */
  region: string;
  value?: WaveformRegionValue;
}

/** What a region reads, and every way of moving it. */
export interface RegionHandle {
  /** How far an edge can go: the limits of its position, which stop short of the other edge. */
  edgeRange: (edge: WaveformRegionEdge) => readonly [number, number];
  getSnapshot: () => RegionView;
  /** Handles a key on an edge's input: arrows and Page keys move it, Home and End go to its ends. Returns whether the edge took the key. */
  keyDown: (edge: WaveformRegionEdge, event: KeyboardEvent) => boolean;
  /** Starts a drag of `edge` (or of the whole region, `"both"`) from `handle`; `track` is the element the region sits on, which turns pixels into `duration` units. */
  press: (
    edge: WaveformRegionEdge,
    event: PointerEvent,
    handle: HTMLElement,
    track: Element | null
  ) => void;
  /** Moves an edge to a position from an input. */
  typeAt: (edge: WaveformRegionEdge, position: number, event: Event) => void;
}

/** What a view draws a region from. */
export interface RegionView {
  disabled: boolean;
  dragging: boolean;
  duration: number;
  largeStep: number;
  minLength: number;
  step: number;
  /** The region as displayed: the dragged one while a pointer moves it. */
  value: WaveformRegionValue;
}

/** What a waveform's `api` gives an adapter. */
export interface WaveformApi {
  /** How the position is announced; set by the input. */
  describe: { current: DescribeValue };
  /** The position under the pointer while it hovers, in `duration` units, or null. */
  hover: Store<number | null>;
  /** Sets the hover from a pointer over `element`. */
  hoverAt: (clientX: number, element: Element) => void;
  /** Which key a `"key"` prop is keyed by. */
  internal: { keyOf: (value: unknown) => string };
  /** Handles a key on the seekable surface's input. Returns whether the seek took the key. */
  keyDown: (event: KeyboardEvent) => boolean;
  /** The pointer left the surface: the hover goes. */
  leave: () => void;
  /** The played share, 0 to 1, observable outside any render. */
  position: Store<number>;
  /** Starts a press on `element`: a press seeks, a drag scrubs; with Shift held and a selection listener, a drag selects a stretch instead. */
  pressSeek: (event: PointerEvent, element: HTMLElement) => void;
  /** The region named in `props`, with the latest props when they are the region part's own. */
  regionFor: (
    props: RegionProps | RegionPartProps,
    /** Whether `props` are the region part's own, which hold what the region is given. */
    owner?: boolean
  ) => RegionHandle;
  /** Handles a key on the scrollbar's input. Returns whether it scrolled. */
  scrollKey: (event: KeyboardEvent) => boolean;
  /** Starts a drag of the scrollbar from `element`, its track; a press off the thumb brings the window there first. */
  scrollPress: (event: PointerEvent, element: HTMLElement) => void;
  /** Moves the window so it starts at `start`, keeping its length. */
  scrollTo: (start: number, reason: string, event?: Event) => boolean;
  /** Sets the position as typed, or as an agent sets it: reporting an `"input-change"` change and commit. */
  setValue: (value: number, event?: Event) => void;
  /** Sets the position from an input, reporting an `"input-change"` change and commit. */
  typeAt: (value: number, event: Event) => void;
  /** The position as displayed. */
  value: () => number;
  /** Takes a wheel: with Ctrl or ⌘ it zooms under the pointer, else it scrolls. Returns whether the window could move. */
  wheel: (event: WheelEvent) => boolean;
}

/** The props of a region's edge parts. */
export interface RegionPartProps extends PartProps {
  getAriaValueText?: DescribeValue;
  region: string;
}

type Slot<Props, Public = WaveformPublicState> = SlotDefinition<
  WaveformState,
  WaveformApi,
  Props,
  Public
>;

/** The waveform's slots, by name, with the props and the public state of each. */
export type WaveformSlots = {
  wave: Slot<PartProps>;
  control: Slot<PartProps>;
  hover: Slot<PartProps & { format?: (value: number) => string }>;
  input: Slot<PartProps & { getAriaValueText?: DescribeValue }, object>;
  marker: Slot<PartProps & { value: number }>;
  playhead: Slot<PartProps>;
  ruler: Slot<PartProps & { format?: (value: number, step: number) => string }>;
  scrollbar: Slot<PartProps>;
  "scroll-input": Slot<
    PartProps & { getAriaValueText?: DescribeValue },
    object
  >;
  "scroll-thumb": Slot<PartProps>;
  region: Slot<RegionProps, RegionPublicState>;
  "region-end": Slot<RegionPartProps, RegionPublicState>;
  "region-end-input": Slot<RegionPartProps, object>;
  "region-start": Slot<RegionPartProps, RegionPublicState>;
  "region-start-input": Slot<RegionPartProps, object>;
  root: Slot<PartProps>;
  thumb: Slot<PartProps>;
};

/** The type of `waveform`, written out so a declaration can print it. */
export interface WaveformPrimitive {
  options: Record<string, PropSpec> | undefined;
  slots: WaveformSlots;
  (
    initialOptions: WaveformPrimitiveOptions & { id: string }
  ): Omit<PrimitiveInstance, "api" | "get" | "types"> & {
    api: WaveformApi;
    get: () => WaveformState;
    types: {
      api: WaveformApi;
      options: WaveformPrimitiveOptions;
      slots: WaveformSlots;
      state: WaveformState;
    };
  };
}

/** The position the waveform shows: the dragged one, or the live source's, or the held one. */
const positionOf = (state: WaveformState) =>
  state.draft ??
  clampFinite(
    state.source ? state.source.getSnapshot() : state.value,
    0,
    state.duration
  );

/** `value` within `min` and `max`, or `min` when it is not a number. */
const clampFinite = (value: number, min: number, max: number) =>
  Number.isFinite(value) ? clamp(value, min, max) : min;

const views = new WeakMap<WaveformState, WaveformView>();

/** What the parts draw from `state`, worked out once per state. */
export function viewOf(state: WaveformState): WaveformView {
  const cached = views.get(state);
  if (cached) {
    return cached;
  }
  const view: WaveformView = {
    disabled: state.disabled,
    dragging: state.dragging,
    duration: state.duration,
    largeStep: state.largeStep,
    loading: state.loading,
    range: shownOf(state),
    step: state.step,
    value: positionOf(state),
  };
  views.set(state, view);
  return view;
}

/** The stretch of the audio shown. */
export const shownOf = (state: WaveformState) =>
  shownWindow(state.range, state.duration);

/** How far across the shown stretch `value` is: 0 at its start, 1 at its end. */
function shareOf(state: WaveformState, value: number) {
  const [start, end] = shownOf(state);
  return end > start ? (value - start) / (end - start) : 0;
}

/** The value at `share` of the way across the shown stretch. */
function atShare(state: WaveformState, share: number) {
  const [start, end] = shownOf(state);
  return start + share * (end - start);
}

/** The state an options object asks for, with the defaults of the waveform. */
function stateOf(options: WaveformPrimitiveOptions) {
  const duration = options.duration ?? 1;
  return {
    channels: options.channels,
    disabled: options.disabled ?? false,
    duration,
    largeStep: options.largeStep ?? duration / 10,
    loading: options.loading ?? false,
    name: options.name,
    source: options.source,
    step: options.step ?? duration / 100,
    zoomable: options.zoomable ?? false,
  };
}

const publicState = (state: WaveformState): WaveformPublicState => ({
  disabled: state.disabled,
  dragging: state.dragging,
  loading: state.loading,
});

const stateAttrs = (state: WaveformState) => ({
  "data-disabled": state.disabled ? "" : undefined,
  "data-dragging": state.dragging ? "" : undefined,
  "data-loading": state.loading ? "" : undefined,
});

const percentOf = (share: number) =>
  `${Math.min(1, Math.max(0, share)) * 100}%`;

/** The element a region's pixels are measured on: the track it is positioned in. */
const trackOf = (region: Element | null): Element | null =>
  region
    ? ((region as HTMLElement).offsetParent ?? region.parentElement)
    : null;

/**
 * Runs `attach` again whenever what it draws from changes: the root's state, a
 * part's props (written as `data-paint`), or the part's element.
 */
function repaint(
  el: HTMLElement,
  store: Store<WaveformState>,
  signature: () => unknown[],
  attach: () => () => void
) {
  let last: unknown[] = [];
  let detach: () => void = noop;
  const run = () => {
    const next = signature();
    if (
      next.length === last.length &&
      next.every((value, index) => Object.is(value, last[index]))
    ) {
      return;
    }
    last = next;
    detach();
    detach = attach();
  };
  run();
  const off = store.subscribe(run);
  const observer = new MutationObserver(run);
  observer.observe(el, { attributeFilter: ["data-paint"], attributes: true });
  return () => {
    off();
    observer.disconnect();
    detach();
    last = [];
  };
}

/** One pointer gesture on the waveform: a seek, or a Shift + drag selection. */
interface SeekGesture {
  /** Where a selection began. */
  anchor: number;
  /** Whether it moved the position, or selected a stretch, at least once; if so its end commits. */
  changed: boolean;
  kind: "seek" | "select";
  /** Whether the pointer moved after the press: the commit reason is "drag", else "press". */
  moved: boolean;
  /** The stretch selected so far. */
  selected: readonly [number, number] | null;
}

/** One drag of a region or of one of its edges. */
interface RegionGesture {
  changed: boolean;
  edge: WaveformRegionEdge;
  /** The region when the pointer went down: the drag is measured from it. */
  origin: WaveformRegionValue;
  startX: number;
  /** The last region the drag applied, which its end commits. */
  value: WaveformRegionValue | null;
}

/** What the waveform keeps of one region. */
interface RegionState {
  dragging: boolean;
  gestures: ReturnType<typeof createGestures<RegionGesture>>;
  /** The region as the gesture under way left it: a controlled region that lags behind must not pull it back mid-drag. */
  latest: WaveformRegionValue | null;
  /** The props of the region part's newest render. */
  props: RegionProps;
  snapshot: RegionView | null;
  /** Held by the region, unless its `value` is given. */
  uncontrolled: WaveformRegionValue | undefined;
}

/** A region's state, and the handle its parts read it through. */
interface RegionRecord extends RegionState {
  handle: RegionHandle;
}

export const waveform: WaveformPrimitive = definePrimitive({
  agent: { actions: ["setValue"] },
  api: (context) => {
    const { commit, report, setAtOnce, state } = createReporter(
      context,
      positionOf,
      Object.is
    );
    const changeKey = createChange(context);
    const set = (next: Partial<WaveformState>) => context.store.set(next);
    const options = () => context.options() as WaveformPrimitiveOptions;
    const gestures = createGestures<SeekGesture>(context);
    const hover = createStore<number | null>(null);
    const position = createStore(shareOf(state(), positionOf(state())));
    const inert = () => state().disabled || state().loading;

    // ---- the window shown

    const surfaces = () =>
      context.element("control") ?? context.element("root") ?? null;
    const surfaceWidth = () => surfaces()?.getBoundingClientRect().width ?? 0;
    const mostZoom = () => {
      const samples = state().channels?.[0]?.length;
      const width = surfaceWidth();
      return samples && width
        ? Math.max(1, (samples * SAMPLE_PIXELS) / width)
        : MOST_ZOOM;
    };
    const showWindow = (
      next: WaveformWindow,
      reason: string,
      event?: Event
    ) => {
      const [start, end] = shownOf(state());
      if (next[0] === start && next[1] === end) {
        return false;
      }
      return changeKey("range", next, detailsOf(reason, event));
    };
    // ui-sdk's viewport does the gestures; this waveform keeps what it asks for inside the audio, on one axis.
    const viewport = createViewport(context, {
      key: "viewport",
      maxZoom: mostZoom,
      message: (zoom) => `Zoom ${Math.round(zoom * 100)}%`,
      minZoom: () => 1,
      set: (next, { event, reason }) => {
        const { duration } = state();
        const width = surfaceWidth();
        const wanted = windowOf(next, duration, width);
        const moved = showWindow(wanted, reason, event);
        set({ viewport: viewportOf(shownOf(state()), duration, width) });
        return moved;
      },
      surface: surfaces,
    });
    /** Tells the viewport where the window is, which an app may have moved since. */
    const syncViewport = () =>
      set({
        viewport: viewportOf(
          shownOf(state()),
          state().duration,
          surfaceWidth()
        ),
      });
    const scrollTo = (start: number, reason: string, event?: Event) => {
      const [from, to] = shownOf(state());
      return showWindow(
        windowAt(start, to - from, state().duration),
        reason,
        event
      );
    };
    const scrolls = createGestures<null>(context);
    const toDuration = (value: number) =>
      clampFinite(value, 0, state().duration);
    const valueAt = (element: Element, clientX: number) => {
      const rect = element.getBoundingClientRect();
      return atShare(
        state(),
        clamp((clientX - rect.left) / Math.max(rect.width, 1), 0, 1)
      );
    };

    /** Proposes a position during a gesture; keeps it unless refused, and says whether it was applied. */
    const moveTo = (raw: number, reason: string, event: Event) => {
      const next = toDuration(raw);
      if (next === positionOf(state()) || !report(next, reason, event)) {
        return false;
      }
      set({ draft: next });
      return true;
    };

    /** Ends a gesture, committing what it changed. */
    const finish = (gesture: SeekGesture, end: PointerEvent) => {
      firstTouch = null;
      if (gesture.kind === "seek") {
        // Read before settling: the position falls back to the known value after.
        const committed = positionOf(state());
        set({ dragging: false, draft: null });
        if (gesture.changed) {
          commit(committed, gesture.moved ? "drag" : "press", end);
        }
        return;
      }
      set({ dragging: false });
      if (gesture.changed && gesture.selected) {
        dispatch(context, "onSelectionCommitted", gesture.selected, {
          event: end,
          reason: "drag",
        });
      }
    };

    // ---- regions

    const records = new Map<string, RegionRecord>();
    let firstTouch: PointerEvent | null = null;
    const bump = () => set({ regions: state().regions + 1 });

    const createRecord = (name: string, props: RegionProps) => {
      const record: RegionState = {
        dragging: false,
        gestures: createGestures<RegionGesture>(context),
        latest: null,
        props,
        snapshot: null,
        uncontrolled: undefined,
      };
      const limits = () => ({
        duration: state().duration,
        minLength: record.props.minLength ?? state().step,
      });
      const disabled = () => state().disabled || Boolean(record.props.disabled);
      const held = (): WaveformRegionValue =>
        normalizeRange(
          record.props.value ??
            record.uncontrolled ??
            record.props.defaultValue ?? [0, state().duration],
          state().duration
        );
      const current = () => record.latest ?? held();

      /** Proposes a region; keeps it unless refused. Returns the region applied, or null. */
      const change = (
        next: WaveformRegionValue,
        edge: WaveformRegionEdge,
        reason: string,
        event: Event
      ) => {
        const [start, end] = current();
        if (next[0] === start && next[1] === end) {
          return null;
        }
        const canceled = dispatch(context, "onRegionChange", next, {
          edge,
          event,
          reason,
          region: name,
        });
        if (canceled) {
          return null;
        }
        record.latest = next;
        if (record.props.value === undefined) {
          record.uncontrolled = next;
        }
        bump();
        return next;
      };
      // A commit reports the region just applied: the region may have been
      // drawn again, from props that lag, before it is made.
      const commitRegion = (
        value: WaveformRegionValue,
        edge: WaveformRegionEdge,
        reason: string,
        event: Event
      ) =>
        dispatch(context, "onRegionCommitted", value, {
          edge,
          event,
          reason,
          region: name,
        });
      const settle = (
        next: WaveformRegionValue,
        edge: WaveformRegionEdge,
        reason: string,
        event: Event
      ) => {
        const applied = change(next, edge, reason, event);
        if (applied) {
          commitRegion(applied, edge, reason, event);
        }
      };

      /** The region with `edge` moved to `position`, measured from the region as it is now, within its limits. */
      const withEdgeAt = (edge: WaveformRegionEdge, target: number) => {
        const now = current();
        return moveRange(
          now,
          edge,
          target - (edge === "start" ? now[0] : now[1]),
          limits()
        );
      };
      const edgeRange = (edge: WaveformRegionEdge) => {
        const [start, end] = current();
        const { duration } = state();
        const { minLength } = limits();
        return edge === "start"
          ? ([0, Math.max(0, end - minLength)] as const)
          : ([Math.min(duration, start + minLength), duration] as const);
      };
      const finishRegion = (gesture: RegionGesture, end: PointerEvent) => {
        record.dragging = false;
        record.latest = null;
        bump();
        if (gesture.changed && gesture.value) {
          commitRegion(gesture.value, gesture.edge, "drag", end);
        }
      };

      const regionHandle: RegionHandle = {
        edgeRange,
        getSnapshot: () => {
          const now = state();
          const next: RegionView = {
            disabled: disabled(),
            dragging: record.dragging,
            duration: now.duration,
            largeStep: now.largeStep,
            minLength: limits().minLength,
            step: now.step,
            value: record.dragging && record.latest ? record.latest : held(),
          };
          const known = record.snapshot;
          if (
            known &&
            known.value[0] === next.value[0] &&
            known.value[1] === next.value[1] &&
            known.disabled === next.disabled &&
            known.dragging === next.dragging &&
            known.duration === next.duration &&
            known.largeStep === next.largeStep &&
            known.minLength === next.minLength &&
            known.step === next.step
          ) {
            return known;
          }
          record.snapshot = next;
          return next;
        },
        keyDown: (edge, event) => {
          if (disabled()) {
            return false;
          }
          const [min, max] = edgeRange(edge);
          const now = current();
          const at = edge === "start" ? now[0] : now[1];
          const { largeStep, step } = state();
          const arrowStep = event.shiftKey ? largeStep : step;
          const target = {
            ArrowDown: at - arrowStep,
            ArrowLeft: at - arrowStep,
            ArrowRight: at + arrowStep,
            ArrowUp: at + arrowStep,
            End: max,
            Home: min,
            PageDown: at - largeStep,
            PageUp: at + largeStep,
          }[event.key];
          if (target === undefined) {
            return false;
          }
          settle(withEdgeAt(edge, target), edge, "keyboard", event);
          return true;
        },
        press: (edge, event, handle, track) => {
          if (
            disabled() ||
            event.button !== 0 ||
            !record.gestures.accepts(event, (stale) =>
              finishRegion(stale, event)
            )
          ) {
            return;
          }
          const gesture: RegionGesture = {
            changed: false,
            edge,
            origin: current(),
            startX: event.clientX,
            value: null,
          };
          record.dragging = true;
          bump();
          // Pixels become `duration` units by the stretch shown, over the track it sits on.
          const unitsPerPixel = () => {
            const width = track?.getBoundingClientRect().width ?? 0;
            const [from, to] = shownOf(state());
            return (to - from) / Math.max(width, 1);
          };
          record.gestures.start(handle, event, gesture, {
            onEnd: (end) => finishRegion(gesture, end),
            onMove: (move) => {
              const delta = (move.clientX - gesture.startX) * unitsPerPixel();
              const applied = change(
                moveRange(gesture.origin, edge, delta, limits()),
                edge,
                "drag",
                move
              );
              if (applied) {
                gesture.changed = true;
                gesture.value = applied;
              }
            },
          });
        },
        typeAt: (edge, at, event) => {
          if (!state().disabled) {
            settle(withEdgeAt(edge, at), edge, "input-change", event);
          }
        },
      };
      return Object.assign(record, { handle: regionHandle });
    };

    return {
      describe: { current: describeAsPercent },
      hover,
      hoverAt: (clientX: number, element: Element) => {
        if (!inert()) {
          hover.set(valueAt(element, clientX));
        }
      },
      internal: { keyOf: (value: unknown) => String(value) },
      keyDown: (event: KeyboardEvent) => {
        if (inert()) {
          return false;
        }
        const now = positionOf(state());
        const { duration, largeStep, step, zoomable } = state();
        // A window the person moves lets the keys leave it, and follows them; one the app set holds them.
        const [start, end] = zoomable ? [0, duration] : shownOf(state());
        if (zoomable && !(event.ctrlKey || event.metaKey)) {
          syncViewport();
          if (viewport.keydown(event)) {
            return true;
          }
        }
        const arrowStep = event.shiftKey ? largeStep : step;
        const target = {
          ArrowDown: now - arrowStep,
          ArrowLeft: now - arrowStep,
          ArrowRight: now + arrowStep,
          ArrowUp: now + arrowStep,
          End: end,
          Home: start,
          PageDown: now - largeStep,
          PageUp: now + largeStep,
        }[event.key];
        if (target === undefined) {
          return false;
        }
        const next = toDuration(clamp(target, start, end));
        setAtOnce(next, "keyboard", event);
        if (zoomable) {
          showWindow(
            revealed(shownOf(state()), next, duration),
            "keyboard",
            event
          );
        }
        return true;
      },
      leave: () => hover.set(null),
      scrollKey: (event: KeyboardEvent) => {
        if (inert() || !state().zoomable) {
          return false;
        }
        const [start, end] = shownOf(state());
        const page = end - start;
        const target = {
          ArrowDown: start - page / 10,
          ArrowLeft: start - page / 10,
          ArrowRight: start + page / 10,
          ArrowUp: start + page / 10,
          End: state().duration,
          Home: 0,
          PageDown: start - page,
          PageUp: start + page,
        }[event.key];
        if (target === undefined) {
          return false;
        }
        scrollTo(target, "keyboard", event);
        return true;
      },
      scrollPress: (event: PointerEvent, element: HTMLElement) => {
        if (
          inert() ||
          !state().zoomable ||
          event.button !== 0 ||
          !scrolls.accepts(event)
        ) {
          return;
        }
        const rect = element.getBoundingClientRect();
        const perPixel = () => state().duration / Math.max(rect.width, 1);
        const pressed = (event.clientX - rect.left) * perPixel();
        const [from, to] = shownOf(state());
        // Off the thumb, the window comes centred under the pointer, and the drag goes on from there.
        if (pressed < from || pressed > to) {
          scrollTo(pressed - (to - from) / 2, "press", event);
        }
        const [origin] = shownOf(state());
        const startX = event.clientX;
        scrolls.start(element, event, null, {
          onEnd: () => undefined,
          onMove: (move) =>
            scrollTo(
              origin + (move.clientX - startX) * perPixel(),
              "drag",
              move
            ),
        });
      },
      scrollTo,
      wheel: (event: WheelEvent) => {
        if (inert() || !state().zoomable) {
          return false;
        }
        syncViewport();
        const unit = WHEEL_UNIT[event.deltaMode] ?? 1;
        if (event.ctrlKey || event.metaKey) {
          // ui-sdk zooms under the pointer, and takes a trackpad's pinch.
          viewport.wheel(event);
          return true;
        }
        // Up and down scrolls time too, as an audio editor does; with nothing to scroll, the page keeps the wheel.
        const delta =
          Math.abs(event.deltaX) > Math.abs(event.deltaY)
            ? event.deltaX
            : event.deltaY;
        const [start, end] = shownOf(state());
        const moved = scrollTo(
          start +
            ((delta * unit) / Math.max(surfaceWidth(), 1)) * (end - start),
          "wheel",
          event
        );
        if (moved) {
          event.preventDefault();
        }
        return moved;
      },
      position,
      pressSeek: (event: PointerEvent, element: HTMLElement) => {
        const first = firstTouch;
        if (
          first &&
          state().zoomable &&
          event.pointerType === "touch" &&
          event.pointerId !== first.pointerId
        ) {
          // A second finger: the seek stops where it is and both go to ui-sdk's viewport, which pinches.
          gestures.cancel();
          set({ dragging: false, draft: null });
          syncViewport();
          viewport.pointerdown(first);
          viewport.pointerdown(event);
          firstTouch = null;
          return;
        }
        firstTouch = event.pointerType === "touch" ? event : null;
        if (
          inert() ||
          event.button !== 0 ||
          !gestures.accepts(event, (stale) => finish(stale, event))
        ) {
          return;
        }
        const gesture: SeekGesture = {
          anchor: 0,
          changed: false,
          kind: "seek",
          moved: false,
          selected: null,
        };
        // Shift selects a stretch, as in an audio editor, when the app listens for it; a plain press seeks.
        if (event.shiftKey && options().onSelectionChange) {
          gesture.kind = "select";
          gesture.anchor = valueAt(element, event.clientX);
          set({ dragging: true });
          gestures.start(element, event, gesture, {
            onEnd: (end) => finish(gesture, end),
            onMove: (move) => {
              const at = valueAt(element, move.clientX);
              const range = [
                Math.min(gesture.anchor, at),
                Math.max(gesture.anchor, at),
              ] as const;
              const canceled = dispatch(context, "onSelectionChange", range, {
                event: move,
                reason: "drag",
              });
              if (!canceled) {
                gesture.changed = true;
                gesture.selected = range;
              }
            },
          });
          return;
        }
        set({ dragging: true });
        // A finger on a zoomable surface may be the first of a pinch: it seeks once it drags, or on lifting.
        const { clientX } = event;
        let waiting = event.pointerType === "touch" && state().zoomable;
        if (!waiting) {
          gesture.changed = moveTo(valueAt(element, clientX), "press", event);
        }
        gestures.start(element, event, gesture, {
          onEnd: (end, _gesture, canceled) => {
            if (waiting && !canceled) {
              gesture.changed = moveTo(valueAt(element, clientX), "press", end);
            }
            finish(gesture, end);
          },
          onMove: (move) => {
            if (waiting && Math.abs(move.clientX - clientX) < TOUCH_SLOP) {
              return;
            }
            waiting = false;
            gesture.moved = true;
            if (moveTo(valueAt(element, move.clientX), "drag", move)) {
              gesture.changed = true;
            }
          },
        });
      },
      regionFor: (props: RegionProps | RegionPartProps, owner = false) => {
        const name = String(props.region);
        let record = records.get(name);
        if (!record) {
          record = createRecord(name, props as RegionProps);
          records.set(name, record);
        } else if (owner) {
          // The region is told the props of its newest render.
          const known = record.props.value;
          record.props = props as RegionProps;
          if (!record.dragging) {
            record.latest = null;
          }
          // A controlled region that moved is news to the parts that draw it from the record, its edges' inputs: a framework that does not draw them again with it would show them one move behind.
          const next = (props as RegionProps).value;
          if (known && next && (known[0] !== next[0] || known[1] !== next[1])) {
            queueMicrotask(bump);
          }
        }
        return record.handle;
      },
      setValue: (value: number, event?: Event) => {
        if (!inert()) {
          setAtOnce(
            toDuration(value),
            "input-change",
            event ?? new Event("change")
          );
        }
      },
      typeAt: (value: number, event: Event) => {
        if (!inert()) {
          setAtOnce(toDuration(value), "input-change", event);
        }
      },
      value: () => positionOf(state()),
    };
  },
  controlled: ["value", "range"],
  live: ["viewport"],
  name: "waveform",
  options: {
    defaultValue: "number",
    disabled: "boolean",
    duration: "number",
    largeStep: "number",
    loading: "boolean",
    name: "string",
    onRegionChange: "callback",
    onRegionCommitted: "callback",
    defaultRange: "value",
    onRangeChange: "callback",
    onSelectionChange: "callback",
    onSelectionCommitted: "callback",
    onValueChange: "callback",
    onValueCommit: "callback",
    channels: "value",
    range: "value",
    source: "value",
    step: "number",
    value: "number",
    zoomable: "boolean",
  },
  slots: (slot) => {
    /** A part that follows the region named in its props. */
    const regionState = (api: WaveformApi, props: object) =>
      api.regionFor(props as RegionProps).getSnapshot();

    const edgeSlot = (edge: "end" | "start") =>
      slot<RegionPartProps, RegionPublicState>({
        attrs: (_state: WaveformState, { api, props }) => {
          const view = regionState(api, props);
          return {
            "data-disabled": view.disabled ? "" : undefined,
            "data-dragging": view.dragging ? "" : undefined,
            "data-edge": edge,
            "data-region": String(props.region),
            style: css({ "touch-action": "none" }),
          };
        },
        on: {
          pointerdown: (event, { api, el, props }) => {
            if (event.button !== 0) {
              return;
            }
            // The press stops here, so the control underneath takes no seek.
            event.stopPropagation();
            const handle = api.regionFor(props);
            if (!el || handle.getSnapshot().disabled) {
              return;
            }
            event.preventDefault();
            el.querySelector<HTMLInputElement>('input[type="range"]')?.focus({
              preventScroll: true,
            });
            const regionEl = el.closest<HTMLElement>(
              '[data-slot="waveform-region"]'
            );
            handle.press(edge, event, el, trackOf(regionEl));
          },
        },
        props: { getAriaValueText: "value", region: "key" },
        state: (state: WaveformState, { api, props }) => ({
          ...publicState(state),
          value: regionState(api, props).value,
        }),
      });

    const edgeInputSlot = (edge: "end" | "start") =>
      slot<RegionPartProps>({
        attrs: (state: WaveformState, { api, props }) => {
          const handle = api.regionFor(props);
          const view = handle.getSnapshot();
          const current = edge === "start" ? view.value[0] : view.value[1];
          const [min, max] = handle.edgeRange(edge);
          return {
            "aria-valuetext": (props.getAriaValueText ?? describeAsPercent)(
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
          change: (event, { api, el, props }) =>
            api
              .regionFor(props)
              .typeAt(edge, Number((el as HTMLInputElement).value), event),
          keydown: (event, { api, props }) => {
            if (api.regionFor(props).keyDown(edge, event)) {
              event.preventDefault();
            }
          },
        },
        props: { getAriaValueText: "value", region: "key" },
      });

    return {
      // The real shape of the sound, drawn by gl-waveform from its samples.
      wave: slot<PartProps, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
        }),
        bind: (el, part) => {
          let painter: WaveformPainter | undefined;
          // The samples are read once; a zoom or a scroll only moves the painter's range.
          const unpaint = repaint(
            el,
            part.store,
            () => {
              const { channels, duration } = part.store.get();
              return [channels, duration];
            },
            () => {
              const { channels, duration } = part.store.get();
              painter = channels
                ? attachWaveformGl(el as HTMLCanvasElement, {
                    channels,
                    duration,
                    range: shownOf(part.store.get()),
                  })
                : undefined;
              return () => painter?.destroy();
            }
          );
          let shown = shownOf(part.store.get());
          const follow = part.store.subscribe(() => {
            const next = shownOf(part.store.get());
            if (next[0] !== shown[0] || next[1] !== shown[1]) {
              shown = next;
              painter?.setRange(next);
            }
          });
          return () => {
            follow();
            unpaint();
          };
        },
        state: (state: WaveformState) => publicState(state),
      }),
      control: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          style: css({ position: "relative", "touch-action": "none" }),
        }),
        on: {
          pointerdown: (event, { api, el, store }) => {
            const now = store.get();
            if (!el || now.disabled || now.loading || event.button !== 0) {
              return;
            }
            event.preventDefault();
            el.querySelector<HTMLInputElement>('input[type="range"]')?.focus({
              preventScroll: true,
            });
            api.pressSeek(event, el);
          },
          pointerleave: (_event, { api }) => api.leave(),
          wheel: (event, { api }) => {
            api.wheel(event);
          },
          pointermove: (event, { api, el, store }) => {
            if (!el || store.get().disabled || store.get().loading) {
              return;
            }
            api.hoverAt(event.clientX, el);
          },
        },
        state: (state: WaveformState) => publicState(state),
      }),
      // Shown while the pointer is over the control, at the hovered point.
      hover: slot<{ format?: (value: number) => string }, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          hidden: "",
          style: css({ position: "absolute" }),
        }),
        bind: (el, part) => {
          const text = document.createTextNode("");
          el.appendChild(text);
          const paint = () => {
            const hovered = part.api.hover.get();
            const state = part.store.get();
            const shown =
              hovered !== null && !(state.disabled || state.loading);
            el.toggleAttribute("hidden", !shown);
            if (!shown) {
              return;
            }
            el.style.left = percentOf(shareOf(state, hovered));
            const next = part.props.format?.(hovered) ?? "";
            if (text.nodeValue !== next) {
              text.nodeValue = next;
            }
          };
          paint();
          const off = part.api.hover.subscribe(paint);
          return () => {
            off();
            text.remove();
          };
        },
        props: { format: "value" },
        state: (state: WaveformState) => publicState(state),
      }),
      input: slot<{ getAriaValueText?: DescribeValue }>({
        attrs: (state: WaveformState, { api, props }) => {
          // Kept current for the paints that happen outside any render.
          api.describe.current = props.getAriaValueText ?? describeAsPercent;
          return {
            "aria-valuetext": api.describe.current(
              viewOf(state).value,
              state.duration
            ),
            disabled: state.disabled ? "" : undefined,
            max: String(state.zoomable ? state.duration : shownOf(state)[1]),
            min: String(state.zoomable ? 0 : shownOf(state)[0]),
            name: state.name,
            step: "any",
            style: css(hiddenInput),
            type: "range",
            value: String(viewOf(state).value),
          };
        },
        on: {
          change: (event, { api, el }) =>
            api.typeAt(Number((el as HTMLInputElement).value), event),
          keydown: (event, { api }) => {
            if (api.keyDown(event)) {
              event.preventDefault();
            }
          },
        },
        props: { getAriaValueText: "value" },
      }),
      marker: slot<{ value: number }, WaveformPublicState>({
        attrs: (state: WaveformState, { props }) => ({
          ...stateAttrs(state),
          style: css({
            // Not held to the edges: out of view, the surface clips it.
            left: `${
              shareOf(
                state,
                clampFinite(Number(props.value), 0, state.duration)
              ) * 100
            }%`,
            position: "absolute",
          }),
        }),
        props: { value: "number" },
        state: (state: WaveformState) => publicState(state),
      }),
      playhead: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          style: css({
            left: `var(${POSITION_PROPERTY})`,
            position: "absolute",
          }),
        }),
        state: (state: WaveformState) => publicState(state),
      }),
      // The times of the window shown, under the sound.
      ruler: slot<
        { format?: (value: number, step: number) => string },
        WaveformPublicState
      >({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          style: css({
            overflow: "hidden",
            position: "relative",
          }),
        }),
        bind: (el, part) => {
          let drawn = "";
          const paint = () => {
            const [start, end] = shownOf(part.store.get());
            const width = el.clientWidth;
            const format = part.props.format ?? formatTime;
            const next = `${start} ${end} ${width}`;
            if (next === drawn) {
              return;
            }
            drawn = next;
            el.replaceChildren(
              ...rulerTicks([start, end], width, format).map((tick) => {
                const mark = el.ownerDocument.createElement("span");
                mark.dataset.slot = "waveform-tick";
                mark.style.position = "absolute";
                mark.style.left = `${((tick.value - start) / (end - start)) * 100}%`;
                if (tick.label !== null) {
                  mark.dataset.major = "";
                  mark.textContent = tick.label;
                }
                return mark;
              })
            );
          };
          paint();
          const off = part.store.subscribe(paint);
          const observer =
            typeof ResizeObserver === "undefined"
              ? undefined
              : new ResizeObserver(paint);
          observer?.observe(el);
          return () => {
            off();
            observer?.disconnect();
            el.replaceChildren();
          };
        },
        on: {
          wheel: (event, { api }) => {
            api.wheel(event);
          },
        },
        props: { format: "value" },
        state: (state: WaveformState) => publicState(state),
      }),
      // Where the window is in the whole sound; there only while it shows part of it.
      scrollbar: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => {
          const [from, to] = shownOf(state);
          return {
            ...stateAttrs(state),
            "data-whole": to - from >= state.duration ? "" : undefined,
            style: css({ position: "relative", "touch-action": "none" }),
          };
        },
        on: {
          pointerdown: (event, { api, el }) => {
            if (!el || event.button !== 0) {
              return;
            }
            event.preventDefault();
            el.querySelector<HTMLInputElement>('input[type="range"]')?.focus({
              preventScroll: true,
            });
            api.scrollPress(event, el);
          },
        },
        state: (state: WaveformState) => publicState(state),
      }),
      "scroll-thumb": slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => {
          const [from, to] = shownOf(state);
          const { duration } = state;
          return {
            ...stateAttrs(state),
            style: css({
              left: percentOf(duration > 0 ? from / duration : 0),
              position: "absolute",
              width: percentOf(duration > 0 ? (to - from) / duration : 1),
            }),
          };
        },
        state: (state: WaveformState) => publicState(state),
      }),
      "scroll-input": slot<{ getAriaValueText?: DescribeValue }>({
        attrs: (state: WaveformState, { props }) => {
          const [from, to] = shownOf(state);
          return {
            "aria-valuetext": (props.getAriaValueText ?? describeAsPercent)(
              from,
              state.duration
            ),
            disabled: state.disabled || !state.zoomable ? "" : undefined,
            max: String(Math.max(0, state.duration - (to - from))),
            min: "0",
            step: "any",
            style: css(hiddenInput),
            type: "range",
            value: String(from),
          };
        },
        on: {
          change: (event, { api, el }) =>
            api.scrollTo(
              Number((el as HTMLInputElement).value),
              "input-change",
              event
            ),
          keydown: (event, { api }) => {
            if (api.scrollKey(event)) {
              event.preventDefault();
            }
          },
        },
        props: { getAriaValueText: "value" },
      }),
      region: slot<RegionProps, RegionPublicState>({
        attrs: (state: WaveformState, { api, props }) => {
          const view = api.regionFor(props as RegionProps, true).getSnapshot();
          const [from, to] = shownOf(state);
          const span = to - from;
          const share = (length: number) =>
            `${(span > 0 ? length / span : 0) * 100}%`;
          return {
            "data-disabled": view.disabled ? "" : undefined,
            "data-dragging": view.dragging ? "" : undefined,
            "data-region": String(props.region),
            style: css({
              left: share(view.value[0] - from),
              position: "absolute",
              "touch-action": "none",
              width: share(view.value[1] - view.value[0]),
            }),
          };
        },
        on: {
          pointerdown: (event, { api, el, props }) => {
            if (event.button !== 0) {
              return;
            }
            event.stopPropagation();
            const handle = api.regionFor(props, true);
            if (
              !el ||
              props.movable === false ||
              handle.getSnapshot().disabled
            ) {
              return;
            }
            event.preventDefault();
            handle.press("both", event, el, trackOf(el));
          },
        },
        props: {
          defaultValue: "value",
          disabled: "boolean",
          minLength: "number",
          movable: "boolean",
          region: "key",
          value: "value",
        },
        state: (state: WaveformState, { api, props }) => ({
          ...publicState(state),
          value: regionState(api, props).value,
        }),
      }),
      "region-end": edgeSlot("end"),
      "region-end-input": edgeInputSlot("end"),
      "region-start": edgeSlot("start"),
      "region-start-input": edgeInputSlot("start"),
      root: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          style: css({
            [POSITION_PROPERTY]: percentOf(shareOf(state, viewOf(state).value)),
          }),
        }),
        // The single place a position reaches the DOM, outside any render.
        bind: (el, part) => {
          const { position } = part.api;
          // The position and the window painted last, which tell a playhead that ran off from a view scrolled away.
          let last: { position: number; window: WaveformWindow } | undefined;
          const paint = () => {
            const now = part.store.get();
            const { duration } = now;
            const next = clampFinite(positionOf(now), 0, duration);
            const shown = shownOf(now);
            const ranOff =
              now.zoomable &&
              now.source !== undefined &&
              !now.dragging &&
              last !== undefined &&
              last.window[0] === shown[0] &&
              last.window[1] === shown[1] &&
              last.position >= shown[0] &&
              last.position <= shown[1] &&
              (next < shown[0] || next > shown[1]);
            last = { position: next, window: shown };
            if (ranOff) {
              part.api.scrollTo(next, "follow");
            }
            const share = shareOf(part.store.get(), next);
            el.style.setProperty(POSITION_PROPERTY, percentOf(share));
            // Outside the stretch shown, a playhead has nowhere true to stand.
            el.toggleAttribute("data-outside", share < 0 || share > 1);
            position.set(share);
            const input = el.querySelector<HTMLInputElement>(
              '[data-slot="waveform-input"]'
            );
            if (input) {
              const text = part.api.describe.current(next, duration);
              if (input.getAttribute("aria-valuetext") !== text) {
                input.setAttribute("aria-valuetext", text);
                input.value = String(next);
              }
            }
          };
          let followed: PositionSource | undefined;
          let unfollow: () => void = noop;
          const watch = () => {
            const live = part.store.get().source;
            if (live !== followed) {
              unfollow();
              followed = live;
              unfollow = live ? live.subscribe(paint) : () => undefined;
            }
            paint();
          };
          watch();
          const offStore = part.store.subscribe(watch);
          return () => {
            offStore();
            unfollow();
          };
        },
        state: (state: WaveformState) => publicState(state),
      }),
      thumb: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          style: css({
            left: `var(${POSITION_PROPERTY})`,
            position: "absolute",
            // Centering stays in `transform`, so `translate` remains free for styling.
            transform: "translateX(-50%)",
          }),
        }),
        state: (state: WaveformState) => publicState(state),
      }),
    };
  },
  state: (options: WaveformPrimitiveOptions): WaveformState => ({
    ...stateOf(options),
    range: options.range ?? options.defaultRange ?? null,
    viewport: { x: 0, y: 0, zoom: 1 },
    draft: null,
    dragging: false,
    regions: 0,
    value: options.value ?? options.defaultValue ?? 0,
  }),
  sync: (options: WaveformPrimitiveOptions) => ({
    ...stateOf(options),
    ...(options.range === undefined ? {} : { range: options.range }),
    ...(options.value === undefined ? {} : { value: options.value }),
  }),
});
