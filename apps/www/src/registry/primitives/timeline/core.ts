import type { ChangeDetails, CommitDetails } from "@ui-sdk/core";
import {
  createChange,
  createViewport,
  css,
  definePrimitive,
  dispatch,
  type PrimitiveInstance,
  type PropSpec,
  type SlotDefinition,
} from "@ui-sdk/core";
import { clampFinite, type Grid } from "../grid";
import { createStore, type Source, type Store } from "../primitive";
import type { ClipValue } from "./clip";
import {
  type ClipApi,
  type ClipChangeDetails,
  type ClipCommitDetails,
  type ClipSlots,
  clipSlots,
  createClipApi,
} from "./clips";
import {
  LENGTH_PROPERTY,
  laneOf,
  movedTo,
  OFFSET_PROPERTY,
  paintScale,
  placedAt,
  UNIT_PROPERTY,
  UNIT_X_PROPERTY,
  unitLength,
} from "./layout";
import type {
  TimelineSignature,
  TimelineSignatureChange,
  TimelineTempoChange,
} from "./meter";
import { pageTurn, selectionSpan, wheelThroughTime } from "./navigation";
import { createPlayheadGlide } from "./playhead";
import {
  createTimelineController,
  type TimelineController,
  type TimelineSelectionHandlers,
  type TimelineSnapshot,
  type TimelineZoomChangeEventDetails,
} from "./position";
import { changesOf, readsIts, readsNone } from "./reads";
import {
  createRegionController,
  type RegionController,
} from "./region-controller";
import {
  createRegionApi,
  type RegionApi,
  type RegionChangeDetails,
  type RegionCommitDetails,
  type RegionSlots,
  regionSlots,
} from "./regions";
import { anchoredScroll, valueAtOffset, type ZoomAnchor } from "./scale";
import {
  createScrollbarApi,
  type ScrollbarApi,
  type ScrollbarSlots,
  scrollbarSlots,
  watchTracks,
} from "./scrollbar";
import { type TicksSlots, ticksSlots } from "./ticks";
import {
  createTrackController,
  type TrackController,
} from "./track-controller";
import {
  cameraOf,
  type TimelineWindow,
  visibleRange,
  type WindowCamera,
  windowAt,
  windowOfCamera,
  zoomFor,
} from "./window";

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
 * The timeline, over its controllers, beside it (`position.ts`,
 * `track-controller.ts`, `region-controller.ts` and `clip-controller.ts`):
 * the position and the zoom, a track's height, a mark's drag. The primitive routes the elements' events to them and reports
 * what they change through the kernel.
 *
 * Everything that moves every frame reaches the DOM outside any render: the
 * playhead follows the position through a CSS variable, a lane is sized by its
 * unit, and the viewport measures and scrolls itself.
 *
 * Parts that hold a controller of their own (a track, a mark) are named by a
 * prop and report through the Root, with their name in the details.
 */

export type { ChangeDetails, CommitDetails } from "@ui-sdk/core";
export type { Grid } from "../grid";
export type { ClipValue, FadeShape } from "./clip";
export { fadeGain } from "./clip";
export type {
  ClipApi,
  ClipChangeDetails,
  ClipCommitDetails,
  ClipEdgeState,
  ClipFadeState,
  ClipProps,
  ClipPublicState,
  ClipRef,
  ClipSlots,
} from "./clips";
export { fadePaths } from "./clips";
export {
  type MeterPlace,
  type MeterSection,
  placeAt,
  quartersAt,
  quartersAtSeconds,
  secondsAt,
  sectionsOf,
  type TimelineSignature,
  type TimelineSignatureChange,
  type TimelineTempoChange,
  tempoAt,
} from "./meter";
export type {
  RangeValue,
  RegionApi,
  RegionChangeDetails,
  RegionCommitDetails,
  RegionEdgeState,
  RegionProps,
  RegionPublicState,
  RegionRef,
  RegionSlots,
} from "./regions";
export type { RulerTick } from "./ruler";
export type { ScrollbarApi, ScrollbarSlots } from "./scrollbar";
export type { TicksScale, TicksSlots } from "./ticks";
export type { TimelineWindow } from "./window";

const noop = () => undefined;

const describeAsNumber = (value: number) =>
  String(Math.round(value * 100) / 100);

export type DescribePosition = (value: number, duration: number) => string;

/** A live position, in the timeline's units. */
export type PositionSource = Source<number>;

/** A zoom held outside the timeline, such as a time axis several views read: px per unit, or `null` while it fits. */
export type ZoomSource = Source<number | null>;

/** The names of the clips selected, held outside the timeline. */
export type SelectedClipsSource = Source<readonly string[]>;

/** How the viewport is scrolled and zoomed, as last laid out. */
export interface ViewportMetrics {
  /** Where value 0 sits in the scrolled content, in px. */
  origin: number;
  scrollStart: number;
  /** Visible width, in px. */
  width: number;
  /** px per unit as drawn: the zoom, or what fitting the width gives. */
  zoom: number;
}

export interface TimelinePrimitiveOptions {
  defaultPosition?: number;
  defaultZoom?: number | null;
  disabled?: boolean;
  /** Length of the timeline, in your units. @default 1 */
  duration?: number;
  largeStep?: number;
  /** @default Infinity */
  maxZoom?: number;
  /** @default 0 */
  minZoom?: number;
  onClipChange?: (value: ClipValue, details: ClipChangeDetails) => void;
  onClipCommitted?: (value: ClipValue, details: ClipCommitDetails) => void;
  onClipDragOffsetChange?: (offset: number, details: { clip: string }) => void;
  /** Delete or Backspace on a clip: removing it is up to you. */
  onClipRemove?: (clip: string, details: { clip: string }) => void;
  onClipSelectedChange?: (
    selected: boolean,
    details: { clip: string; event: PointerEvent; reason: string }
  ) => void;
  onMarkChange?: (value: number, details: MarkChangeDetails) => void;
  onMarkCommitted?: (value: number, details: MarkCommitDetails) => void;
  onPositionChange?: (value: number, details: ChangeDetails) => void;
  onPositionCommitted?: (value: number, details: CommitDetails) => void;
  /** The window shown moved: scrolled, zoomed, or set by an agent. */
  onRangeChange?: (range: TimelineWindow, details: { reason: string }) => void;
  onRegionChange?: (
    value: readonly [number, number],
    details: RegionChangeDetails
  ) => void;
  onRegionCommitted?: (
    value: readonly [number, number],
    details: RegionCommitDetails
  ) => void;
  /** A Shift drag on the ruler, or on a seekable lane, selected a stretch. */
  onSelectionChange?: (
    range: readonly [number, number],
    details: ChangeDetails & { event: PointerEvent }
  ) => void;
  onSelectionCommitted?: (
    range: readonly [number, number],
    details: CommitDetails & { event: PointerEvent }
  ) => void;
  onTrackHeightChange?: (
    height: number | undefined,
    details: TrackChangeDetails
  ) => void;
  onTrackHeightCommitted?: (
    height: number | undefined,
    details: TrackCommitDetails
  ) => void;
  onZoomChange?: (zoom: number, details: ChangeDetails) => void;
  position?: number;
  /** A window to bring into view: each new array is shown, the same window too, then the window moves with the person and the page, as `onRangeChange` reports. */
  reveal?: TimelineWindow;
  /**
   * The names of the clips selected, held outside: a change is told to the
   * clips it takes and lets go, and no other part. A press goes to
   * `onClipSelectedChange`. Under a clip's own `selected`.
   */
  selectedClipsSource?: SelectedClipsSource;
  /** The bar the ruler counts in from the start. @default { beatsPerBar: 4, beatUnit: 4 } */
  signature?: TimelineSignature;
  /** Where the signature changes, in quarter notes: the bars are counted through them. */
  signatures?: readonly TimelineSignatureChange[];
  snapOffset?: number;
  snapPoints?: readonly number[];
  snapStep?: number;
  source?: PositionSource;
  step?: number;
  /** Where the tempo changes, in quarter notes: the ruler's time is read through them. */
  tempi?: readonly TimelineTempoChange[];
  /** Quarter notes a minute from the start, which the ruler's time is read at. @default 120 */
  tempo?: number;
  zoom?: number | null;
  /**
   * The zoom held outside, which the timeline follows with no render: a zoom
   * step goes to `onZoomChange`, and the timeline zooms once the source says
   * so. Over `zoom` and `defaultZoom`.
   */
  zoomSource?: ZoomSource;
}

export interface MarkChangeDetails extends ChangeDetails {
  mark: string;
}
export interface MarkCommitDetails extends CommitDetails {
  mark: string;
}
export interface TrackChangeDetails extends ChangeDetails {
  track: string;
}
export interface TrackCommitDetails extends CommitDetails {
  track: string;
}

export interface TimelineState {
  /** ui-sdk's viewport over the window: what its wheel, pinch and keys ask for becomes a window shown. */
  camera: WindowCamera;
  duration: number;
  /** The latest snapshot on every step. Live: a zoom writes the lanes' scale straight to them, and no part renders for it. */
  frame: TimelineSnapshot;
  /** How many changes the controller of each track, mark, region and clip made, by its name (`changesOf`): its own parts read it again, and no other's. */
  parts: Readonly<Record<string, number>>;
  position: number;
  /** The stretch the viewport shows, in units: the whole timeline until it is laid out. */
  range: TimelineWindow;
  signature: TimelineSignature;
  signatures: readonly TimelineSignatureChange[];
  /** The live position the timeline follows, when it has one. */
  source: PositionSource | undefined;
  tempi: readonly TimelineTempoChange[];
  tempo: number;
  /** The snapshot the parts last rendered: a zoom or a position since is in `frame`. */
  view: TimelineSnapshot;
  zoom: number | null;
}

/** What a part reads of the timeline. */
export interface TimelinePublicState {
  disabled: boolean;
  /** Whether no zoom is set, so the timeline fits the width it is given. */
  fitted: boolean;
  /** Whether a pointer is moving the position. */
  scrubbing: boolean;
}

/** The props every part takes. */
interface PartProps {
  id?: string;
}

/** The props of a track's parts. */
export interface TrackProps extends PartProps {
  height?: number;
  largeStep?: number;
  maxHeight?: number;
  minHeight?: number;
  selected?: boolean;
  step?: number;
  /** The name of the track: what keys it and what its changes report. */
  track: string;
}

export interface TrackPublicState extends TimelinePublicState {
  resizing: boolean;
  selected: boolean;
}

/** The props of the parts that belong to a track, beside the track itself. */
export interface TrackRef extends PartProps {
  /** The name of the track it belongs to. */
  track: string;
}

/** The props of a mark. */
export interface MarkProps extends PartProps {
  /** The name of the mark: what keys it and what its changes report. */
  mark: string;
  /** Whether a drag, or the arrows, move it. @default false */
  movable?: boolean;
  step?: number;
  value: number;
}

export interface MarkPublicState extends TimelinePublicState {
  dragging: boolean;
}

/** What a timeline's `api` gives an adapter. */
export interface TimelineApi extends ClipApi, RegionApi, ScrollbarApi {
  /** Where the next zoom should hold still; the viewport applies it once laid out. */
  anchor: { current: ZoomAnchor | null };
  /** `+`, `-` and `0` on the viewport, which ui-sdk's viewport reads. Returns whether it zoomed. */
  cameraKey: (event: KeyboardEvent) => boolean;
  /** Ctrl or Cmd and the wheel, or a pinch, zooming under the pointer through ui-sdk's viewport. */
  cameraWheel: (event: WheelEvent) => boolean;
  controller: TimelineController;
  /** The lanes mounted: the first in the document is where value 0 is measured from. */
  lanes: Set<HTMLElement>;
  /** The latest snapshot, read when it is needed: a render's `state` keeps live keys as they were. */
  latest: () => TimelineSnapshot;
  markFor: (state: TimelineState, props: MarkProps) => RegionController;
  /** Where each mark's press began, so a press that stays one still clicks. */
  markPress: Map<string, { moved: boolean; x: number }>;
  /** The position, observable outside any render. */
  position: Store<number>;
  /** Scrolls the viewport to `left` px and reports where it landed. */
  scrollerTo: { current: ((left: number) => void) | null };
  /** Scrolls the window, keeping its length, so it starts at `start`. */
  scrollTo: (start: number) => boolean;
  /** Shift and the wheel, through time; without Shift the browser scrolls the tracks. Returns whether it scrolled. */
  scrollWheel: (event: WheelEvent) => boolean;
  /** What a selection reports to the app, for a gesture that makes one. */
  selecting: () => TimelineSelectionHandlers;
  /** Sets the position as typed, or as an agent sets it: reporting an `"input-change"` change and commit. */
  setPosition: (value: number, event?: Event) => void;
  /** Shows `[from, to]`: zooms so it fills the lanes, and scrolls to it. */
  setRange: (range: TimelineWindow) => boolean;
  /** Shows the whole timeline. */
  showAll: () => boolean;
  trackFor: (
    props: TrackProps,
    /** Whether `props` are the track part's own, which hold what the track is given. */
    owner?: boolean
  ) => TrackController;
  /** What each track was given by its own part. */
  trackProps: Map<string, TrackProps>;
  /** The element of a part, by its name, once it binds. */
  tracks: Map<string, HTMLElement>;
  viewport: Store<ViewportMetrics>;
  viewportEl: { current: HTMLElement | null };
  /** Follows `zoomSource` and `selectedClipsSource` until the stop it returns, as the root does while it is in the page: a timeline never shown keeps no listener on them. */
  watchSources: () => () => void;
  /** px per unit, or null while fitted: read when needed, or followed. */
  zoom: { get: () => number | null; subscribe: (l: () => void) => () => void };
  /** Shows the window shown before the last `zoomToSelection`. */
  zoomBack: () => boolean;
  /** Shows half as much, around the middle of the window. */
  zoomIn: () => boolean;
  /** Shows twice as much, around the middle of the window. */
  zoomOut: () => boolean;
  zoomTo: (
    next: number,
    details: Parameters<TimelineController["zoomTo"]>[1],
    anchor?: ZoomAnchor
  ) => boolean;
  /** Shows the clips selected, keeping the window shown for `zoomBack`. */
  zoomToSelection: () => boolean;
}

type Slot<Props, Public = TimelinePublicState> = SlotDefinition<
  TimelineState,
  TimelineApi,
  Props,
  Public
>;

/** The timeline's slots, by name, with the props and the public state of each. */
export type TimelineSlots = ClipSlots &
  ScrollbarSlots &
  TicksSlots &
  RegionSlots & {
    lane: Slot<PartProps & { seekable?: boolean; selects?: boolean }>;
    mark: Slot<MarkProps, MarkPublicState>;
    playhead: Slot<
      PartProps & {
        /** Writes the position to `--timeline-offset` every frame, for a playhead whose own style reads it; otherwise, while the position runs, it glides on an animation the compositor runs and writes nothing. */
        everyFrame?: boolean;
      }
    >;
    root: Slot<PartProps>;
    ruler: Slot<PartProps>;
    "ruler-input": Slot<
      PartProps & { getAriaValueText?: DescribePosition },
      object
    >;
    track: Slot<TrackProps, TrackPublicState>;
    "track-header": Slot<PartProps, TrackPublicState>;
    "track-resize-handle": Slot<TrackRef, TrackPublicState>;
    "track-resize-input": Slot<TrackRef, object>;
    viewport: Slot<PartProps>;
  };

/** The type of `timeline`, written out so a declaration can print it. */
export interface TimelinePrimitive {
  options: Record<string, PropSpec> | undefined;
  slots: TimelineSlots;
  (
    initialOptions: TimelinePrimitiveOptions & { id: string }
  ): Omit<PrimitiveInstance, "api" | "get" | "types"> & {
    api: TimelineApi;
    get: () => TimelineState;
    types: {
      api: TimelineApi;
      options: TimelinePrimitiveOptions;
      slots: TimelineSlots;
      state: TimelineState;
    };
  };
}

/** The options the controller needs, with the defaults the React timeline gave. */
function adjustOptions(options: TimelinePrimitiveOptions) {
  const duration = options.duration ?? 1;
  const snapStep = options.snapStep ?? 0;
  const step = options.step ?? (snapStep > 0 ? snapStep : duration / 100);
  const grid: Grid = {
    offset: options.snapOffset ?? 0,
    points: options.snapPoints,
    step: snapStep,
  };
  return {
    defaultPosition: options.defaultPosition ?? 0,
    defaultZoom: options.defaultZoom ?? null,
    disabled: options.disabled ?? false,
    duration,
    grid,
    largeStep: options.largeStep ?? step * 10,
    maxZoom: options.maxZoom ?? Number.POSITIVE_INFINITY,
    minZoom: options.minZoom ?? 0,
    source: options.source,
    step,
  };
}

function viewOf(options: TimelinePrimitiveOptions): TimelineSnapshot {
  return createTimelineController({
    ...adjustOptions(options),
    position: options.position,
    zoom: options.zoomSource ? options.zoomSource.getSnapshot() : options.zoom,
  }).getSnapshot();
}

const publicState = (state: TimelineState): TimelinePublicState => ({
  disabled: state.view.disabled,
  fitted: state.view.fitted,
  scrubbing: state.view.scrubbing,
});

const stateAttrs = (state: TimelineState) => ({
  "data-disabled": state.view.disabled ? "" : undefined,
  "data-fitted": state.view.fitted ? "" : undefined,
  "data-scrubbing": state.view.scrubbing ? "" : undefined,
});

/**
 * How much the transforms of the element's ancestors scale it, such as a
 * dialog that zooms in: what `getBoundingClientRect` gives is divided by it to
 * get back to layout px, which `scrollLeft` and `clientWidth` are in.
 */
function layoutScale(element: HTMLElement) {
  const drawn = element.getBoundingClientRect().width;
  const laid = element.offsetWidth;
  return drawn > 0 && laid > 0 ? drawn / laid : 1;
}

const PRESS_SLOP_PX = 3;

/** The width the lanes are shown in: the viewport's, past where they start. */
const roomOf = ({ origin, width }: ViewportMetrics) => width - origin;

/** Writes a lane's scale on it at each step of a zoom, which then renders nothing, and as the width shown changes. Returns how to stop. */
function followScale(
  el: HTMLElement,
  { viewport }: Pick<TimelineApi, "viewport">,
  store: Store<TimelineState>
) {
  let room = roomOf(viewport.get());
  const paint = () => {
    const { duration, frame } = store.get();
    paintScale(el, frame.zoom, duration, room);
  };
  const offs = [
    store.subscribe(paint),
    viewport.subscribe(() => {
      const now = roomOf(viewport.get());
      if (now !== room) {
        room = now;
        paint();
      }
    }),
  ];
  return () => {
    for (const off of offs) {
      off();
    }
  };
}

const inField = (target: EventTarget | null) =>
  target instanceof HTMLInputElement ||
  target instanceof HTMLTextAreaElement ||
  (target instanceof HTMLElement && target.isContentEditable);

export { LENGTH_PROPERTY, OFFSET_PROPERTY, UNIT_PROPERTY };

const COMMON_TIME: TimelineSignature = { beatsPerBar: 4, beatUnit: 4 };
const DEFAULT_TEMPO = 120;
/** No change of signature or tempo: one list, so the ruler sees no change from it. */
const NO_CHANGES: readonly never[] = [];

/** The keys ui-sdk's viewport zooms with. */
const ZOOM_KEYS = new Set(["+", "=", "-", "_", "0"]);

export const timeline: TimelinePrimitive = definePrimitive({
  agent: {
    actions: [
      "setPosition",
      "setRange",
      "showAll",
      "zoomIn",
      "zoomOut",
      "scrollTo",
      "zoomToSelection",
      "zoomBack",
    ],
  },
  // What moves at every frame of a gesture or of playback: the parts follow it in the DOM, and none renders for it.
  live: ["camera", "frame", "position", "range", "zoom"],
  api: (context) => {
    const options = () => context.options() as TimelinePrimitiveOptions;
    const controller: TimelineController = createTimelineController({
      ...adjustOptions(options()),
      position: options().position,
      zoom: options().zoom,
    });
    const change = createChange(context);

    // The parts render from the snapshot: it is set only when what they draw from it differs. A step of a zoom and a move of the position are theirs to follow with no render.
    const publish = () => {
      const next = controller.getSnapshot();
      const held = context.store.get().view;
      const drawn =
        next.disabled !== held.disabled ||
        next.duration !== held.duration ||
        next.fitted !== held.fitted ||
        next.scrubbing !== held.scrubbing;
      context.store.set(drawn ? { frame: next, view: next } : { frame: next });
    };

    // The controller always works controlled: the kernel holds the position and the zoom.
    const configure = () => {
      const wanted = options();
      const held = context.store.get();
      controller.setOptions({
        ...adjustOptions(wanted),
        onPositionChange: (value, details) =>
          change("position", value, {
            event: details.event,
            reason: details.reason,
          }),
        onPositionCommitted: (value, details) => {
          dispatch(context, "onPositionCommitted", value, {
            event: details.event,
            reason: details.reason,
          });
        },
        onZoomChange: (zoom, details) => {
          const reported = { event: details.event, reason: details.reason };
          // A zoom held outside changes when its owner sets the source, which the store then follows.
          return options().zoomSource
            ? !dispatch(context, "onZoomChange", zoom, reported)
            : change("zoom", zoom, reported);
        },
        position: held.position,
        zoom: held.zoom,
      });
      publish();
    };
    configure();
    context.onOptions(configure);
    const bump = (name: string) => {
      const { parts } = context.store.get();
      context.store.set({
        parts: { ...parts, [name]: (parts[name] ?? 0) + 1 },
      });
    };
    // What is held outside is followed while the root is in the page, and only then: an instance never shown, as one a render made and threw away, keeps no listener on it.
    let watchers = 0;
    /** Follows the source an option gives: `take` hears each change of it, and what it says when it is first followed. Returns what looks at the option again. */
    const follow = <Value>(
      sourceOf: () => Source<Value> | undefined,
      take: (value: Value | undefined) => void
    ) => {
      let followed: Source<Value> | undefined;
      let unfollow: () => void = noop;
      const look = () => {
        const source = watchers > 0 ? sourceOf() : undefined;
        if (source === followed) {
          return;
        }
        unfollow();
        followed = source;
        const hear = () => take(source?.getSnapshot());
        unfollow = source?.subscribe(hear) ?? noop;
        if (watchers > 0) {
          hear();
        }
      };
      context.onOptions(look);
      context.onDestroy(() => unfollow());
      return look;
    };
    // The store takes the zoom, and the parts follow the store with no render.
    const followZoom = follow(
      () => options().zoomSource,
      (zoom) => {
        if (zoom !== undefined && context.store.get().zoom !== zoom) {
          context.store.set({ zoom });
        }
      }
    );
    // The clips a selection takes and lets go are told, and no other part. What they first said is what they were drawn with.
    let selectedClips = options().selectedClipsSource?.getSnapshot() ?? [];
    const followSelected = follow(
      () => options().selectedClipsSource,
      (names = []) => {
        const before = selectedClips;
        selectedClips = names;
        for (const name of new Set([...before, ...names])) {
          if (before.includes(name) !== names.includes(name)) {
            bump(changesOf("clip", name));
          }
        }
      }
    );
    const watchSources = () => {
      const watch = (by: number) => {
        watchers += by;
        followZoom();
        followSelected();
      };
      watch(1);
      let stopped = false;
      return () => {
        if (!stopped) {
          stopped = true;
          watch(-1);
        }
      };
    };
    // A zoom that was given and is not any more goes back to where the timeline began: to the fit, or its default.
    let zoomGiven = options().zoom !== undefined;
    context.onOptions(() => {
      const given = options().zoom !== undefined;
      if (zoomGiven && !given) {
        context.store.set({ zoom: options().defaultZoom ?? null });
      }
      zoomGiven = given;
    });
    let lastPosition = context.store.get().position;
    let lastZoom = context.store.get().zoom;
    context.onDestroy(
      context.store.subscribe(() => {
        const { position, zoom } = context.store.get();
        if (position !== lastPosition || zoom !== lastZoom) {
          lastPosition = position;
          lastZoom = zoom;
          configure();
        }
      })
    );
    context.onDestroy(controller.subscribe(publish));

    // A selection is made only when the app listens for it.
    const selecting = (): TimelineSelectionHandlers => {
      const wanted = options();
      return {
        onSelectionChange: wanted.onSelectionChange
          ? (range, details) =>
              !dispatch(context, "onSelectionChange", range, {
                event: details.event,
                reason: details.reason,
              })
          : undefined,
        onSelectionCommitted: wanted.onSelectionCommitted
          ? (range, details) => {
              dispatch(context, "onSelectionCommitted", range, {
                event: details.event,
                reason: details.reason,
              });
            }
          : undefined,
      };
    };
    // A Shift drag selects.
    const listen = () => controller.setSelection(selecting());
    listen();
    context.onOptions(listen);

    const zoomListeners = new Set<() => void>();
    let toldZoom = lastZoom;
    context.onDestroy(
      context.store.subscribe(() => {
        const { zoom } = context.store.get().frame;
        if (zoom === toldZoom) {
          return;
        }
        toldZoom = zoom;
        for (const listener of [...zoomListeners]) {
          listener();
        }
      })
    );

    const anchor: { current: ZoomAnchor | null } = { current: null };
    const tracks = new Map<string, HTMLElement>();
    const trackControllers = new Map<string, TrackController>();
    const trackProps = new Map<string, TrackProps>();
    const markControllers = new Map<string, RegionController>();
    const markPress = new Map<string, { moved: boolean; x: number }>();

    // ---- the window shown

    const detailsOf = (reason: string, event?: Event) =>
      ({
        event: event ?? new Event("change"),
        reason,
      }) as unknown as TimelineZoomChangeEventDetails;
    /** Shows `[from, to]` held inside the timeline: zoomed to fill the lanes, its start at theirs. */
    const showWindow = (
      [from, to]: TimelineWindow,
      reason = "imperative",
      event?: Event
    ) => {
      const metrics = result.viewport.get();
      const { duration } = context.store.get();
      if (
        !(metrics.width > 0 && duration > 0) ||
        context.store.get().view.disabled
      ) {
        return false;
      }
      const [start, end] = windowAt(from, to - from, duration);
      if (!(end > start)) {
        return false;
      }
      const [shownFrom, shownTo] = context.store.get().range;
      if (start === shownFrom && end === shownTo) {
        return false;
      }
      const zoom = zoomFor(metrics, end - start);
      if (
        Math.abs(zoom - metrics.zoom) > 1e-9 &&
        result.zoomTo(zoom, detailsOf(reason, event), {
          offset: metrics.origin,
          value: start,
        })
      ) {
        return true;
      }
      result.scrollerTo.current?.(start * metrics.zoom);
      return true;
    };
    // The windows `zoomToSelection` left, for `zoomBack`.
    const shownBefore: TimelineWindow[] = [];
    const stretchOf = (range: unknown): TimelineWindow => {
      if (
        !Array.isArray(range) ||
        range.length !== 2 ||
        !range.every(Number.isFinite) ||
        !(range[1] > range[0])
      ) {
        throw new Error(
          "A range is [from, to] in the timeline's units, from before to."
        );
      }
      return [range[0], range[1]];
    };
    // ui-sdk's viewport does the gestures; the timeline keeps what it asks for inside the song, on one axis.
    const lane = () => {
      const metrics = result.viewport.get();
      return Math.max(1, metrics.width - metrics.origin);
    };
    const camera = createViewport(context, {
      key: "camera",
      maxZoom: () =>
        Math.max(
          1,
          (adjustOptions(options()).maxZoom * context.store.get().duration) /
            lane()
        ),
      message: (zoom) => `Zoom ${Math.round(zoom * 100)}%`,
      minZoom: () => 1,
      set: (next, { event, reason }) => {
        const { duration } = context.store.get();
        const metrics = result.viewport.get();
        const moved = showWindow(
          windowOfCamera(next, duration, metrics),
          reason,
          event
        );
        syncCamera();
        return moved;
      },
      surface: () => result.viewportEl.current,
    });
    /** Tells the viewport where the window is, which a scroll or an app may have moved since. */
    const syncCamera = () => {
      const { camera: held, duration, range } = context.store.get();
      const next = cameraOf(range, duration, result.viewport.get());
      // The same one is not told again: each telling asks every part what it shows.
      if (next.x !== held.x || next.zoom !== held.zoom) {
        context.store.set({ camera: next });
      }
    };
    /** The window `factor` times as long, around its middle. */
    const zoomBy = (factor: number) => {
      const [from, to] = context.store.get().range;
      const middle = (from + to) / 2;
      const half = ((to - from) * factor) / 2;
      return showWindow([middle - half, middle + half]);
    };

    const result: TimelineApi = {
      watchSources,
      cameraKey: (event: KeyboardEvent) => {
        if (
          context.store.get().view.disabled ||
          event.ctrlKey ||
          event.metaKey ||
          !ZOOM_KEYS.has(event.key)
        ) {
          return false;
        }
        syncCamera();
        return camera.keydown(event);
      },
      cameraWheel: (event: WheelEvent) => {
        if (
          context.store.get().view.disabled ||
          !(event.ctrlKey || event.metaKey)
        ) {
          return false;
        }
        syncCamera();
        camera.wheel(event);
        return true;
      },
      ...createClipApi(context, () => adjustOptions(options()), bump),
      ...createRegionApi(context, () => adjustOptions(options()), bump),
      ...createScrollbarApi({
        disabled: () => context.store.get().view.disabled,
        duration: () => context.store.get().duration,
        range: () => context.store.get().range,
        scrollTo: (start) => result.scrollTo(start),
        viewport: () => result.viewportEl.current,
      }),
      anchor,
      controller,
      selecting,
      scrollTo: (start: number) => {
        if (!Number.isFinite(start)) {
          throw new Error("A start is a number in the timeline's units.");
        }
        const [from, to] = context.store.get().range;
        return showWindow([start, start + (to - from)]);
      },
      setPosition: (value: number, event?: Event) =>
        controller.typeAt(value, event ?? new Event("change")),
      setRange: (range: TimelineWindow) => showWindow(stretchOf(range)),
      showAll: () => showWindow([0, context.store.get().duration]),
      scrollWheel: (event: WheelEvent) => {
        const el = result.viewportEl.current;
        const asked = wheelThroughTime(event);
        if (!el || asked === null || context.store.get().view.disabled) {
          return false;
        }
        el.scrollLeft += asked;
        return true;
      },
      zoomBack: () => {
        const back = shownBefore.pop();
        return back ? showWindow(back) : false;
      },
      zoomIn: () => zoomBy(0.5),
      zoomOut: () => zoomBy(2),
      zoomToSelection: () => {
        const state = context.store.get();
        const span = selectionSpan(
          [...result.clipProps.values()].map((props) => {
            const { selected, value } = result
              .clipFor(state, props)
              .getSnapshot();
            return { length: value.length, selected, start: value.start };
          })
        );
        if (!span) {
          return false;
        }
        const shown = state.range;
        if (!showWindow(span)) {
          return false;
        }
        shownBefore.push(shown);
        return true;
      },
      lanes: new Set<HTMLElement>(),
      latest: () => context.store.get().frame,
      markFor: (state: TimelineState, props: MarkProps) => {
        const name = String(props.mark);
        const settings = adjustOptions(options());
        const rangeOptions = {
          disabled: state.view.disabled,
          duration: settings.duration,
          grid: settings.grid,
          largeStep: settings.largeStep,
          minLength: 0,
          movable: true,
          onValueChange: (
            range: readonly [number, number],
            details: {
              event: Event;
              reason: string;
            }
          ) => {
            const pointer = details.event as PointerEvent;
            const held = markPress.get(name) ?? { moved: false, x: 0 };
            if (details.reason === "drag" && !held.moved) {
              if (Math.abs(pointer.clientX - held.x) < PRESS_SLOP_PX) {
                return false;
              }
              held.moved = true;
            }
            return !dispatch(context, "onMarkChange", range[0], {
              event: details.event,
              mark: name,
              reason: details.reason,
            });
          },
          onValueCommit: (
            range: readonly [number, number],
            details: { event: Event; reason: string }
          ) => {
            dispatch(context, "onMarkCommitted", range[0], {
              event: details.event,
              mark: name,
              reason: details.reason,
            });
          },
          step: props.step ?? settings.step,
          value: [props.value, props.value] as [number, number],
          get zoom() {
            return context.store.get().frame.zoom;
          },
        };
        let mark = markControllers.get(name);
        if (mark) {
          mark.setOptions(rangeOptions);
        } else {
          mark = createRegionController(rangeOptions);
          mark.subscribe(() => bump(changesOf("mark", name)));
          markControllers.set(name, mark);
        }
        return mark;
      },
      markPress,
      position: createStore(
        clampFinite(
          controller.getSnapshot().position,
          0,
          context.store.get().duration
        )
      ),
      scrollerTo: { current: null as ((left: number) => void) | null },
      trackFor: (props: TrackProps, owner = false) => {
        const name = String(props.track);
        const trackOptions = {
          height: props.height,
          largeStep: props.largeStep ?? 32,
          max: props.maxHeight ?? 480,
          measure: () => tracks.get(name)?.getBoundingClientRect().height ?? 0,
          min: props.minHeight ?? 32,
          onHeightChange: (
            height: number | undefined,
            details: { event?: Event; reason: string }
          ) =>
            !dispatch(context, "onTrackHeightChange", height, {
              event: details.event,
              reason: details.reason,
              track: name,
            }),
          onHeightCommitted: (
            height: number | undefined,
            details: { event?: Event; reason: string }
          ) => {
            dispatch(context, "onTrackHeightCommitted", height, {
              event: details.event,
              reason: details.reason,
              track: name,
            });
          },
          step: props.step ?? 8,
        };
        if (owner) {
          // The parts inside the track (its handle's input) read this height: they are told, once this render is done, when it changed.
          if (
            trackProps.has(name) &&
            trackProps.get(name)?.height !== props.height
          ) {
            queueMicrotask(() => bump(changesOf("track", name)));
          }
          trackProps.set(name, props);
        }
        let track = trackControllers.get(name);
        if (track) {
          if (owner) {
            track.setOptions(trackOptions);
          }
        } else {
          track = createTrackController(trackOptions);
          track.subscribe(() => bump(changesOf("track", name)));
          trackControllers.set(name, track);
        }
        return track;
      },
      trackProps,
      tracks,
      viewport: createStore<ViewportMetrics>({
        origin: 0,
        scrollStart: 0,
        width: 0,
        zoom: 0,
      }),
      viewportEl: { current: null as HTMLElement | null },
      zoom: {
        get: () => context.store.get().frame.zoom,
        subscribe: (listener: () => void) => {
          zoomListeners.add(listener);
          return () => {
            zoomListeners.delete(listener);
          };
        },
      },
      zoomTo: (
        next: number,
        details: Parameters<TimelineController["zoomTo"]>[1],
        at?: ZoomAnchor
      ) => {
        if (!controller.zoomTo(next, details)) {
          return false;
        }
        anchor.current = at ?? null;
        return true;
      },
    };
    // The window follows the viewport, and the app is told.
    context.onDestroy(
      result.viewport.subscribe(() => {
        const { duration, range } = context.store.get();
        const metrics = result.viewport.get();
        const next = visibleRange(metrics, duration);
        if (next[0] === range[0] && next[1] === range[1]) {
          return;
        }
        // With the camera that shows it, told once: the next step of a zoom finds it in place.
        context.store.set({
          camera: cameraOf(next, duration, metrics),
          range: next,
        });
        dispatch(context, "onRangeChange", next, { reason: "scroll" });
      })
    );
    // A position that leaves the window turns the page: played past its end, or sent out of it. Not while a person scrubs.
    let heldAt = result.position.get();
    context.onDestroy(
      result.position.subscribe(() => {
        const now = result.position.get();
        const before = heldAt;
        heldAt = now;
        if (context.store.get().view.scrubbing) {
          return;
        }
        const start = pageTurn(before, now, context.store.get().range);
        if (start !== null) {
          result.scrollTo(start);
        }
      })
    );
    // A window the app asks for, shown once laid out: each new array, so the same window can be asked for again.
    let revealed: TimelineWindow | undefined;
    const reveal = () => {
      const asked = options().reveal;
      if (!asked || asked === revealed || !(result.viewport.get().width > 0)) {
        return;
      }
      revealed = asked;
      showWindow(stretchOf(asked));
    };
    context.onOptions(reveal);
    context.onDestroy(result.viewport.subscribe(reveal));
    return result;
  },
  // The agent reads these keys of the state: `duration` is what a time is between.
  controlled: [
    "position",
    "zoom",
    "range",
    "duration",
    "signature",
    "signatures",
    "tempo",
    "tempi",
  ],
  name: "timeline",
  options: {
    defaultPosition: "number",
    defaultZoom: "value",
    disabled: "boolean",
    duration: "number",
    largeStep: "number",
    maxZoom: "number",
    minZoom: "number",
    onClipChange: "callback",
    onClipCommitted: "callback",
    onClipDragOffsetChange: "callback",
    onClipRemove: "callback",
    onClipSelectedChange: "callback",
    onMarkChange: "callback",
    onRegionChange: "callback",
    onRegionCommitted: "callback",
    onMarkCommitted: "callback",
    onPositionChange: "callback",
    onPositionCommitted: "callback",
    onRangeChange: "callback",
    onSelectionChange: "callback",
    onSelectionCommitted: "callback",
    onTrackHeightChange: "callback",
    onTrackHeightCommitted: "callback",
    onZoomChange: "callback",
    position: "number",
    reveal: "value",
    snapOffset: "number",
    snapPoints: "value",
    snapStep: "number",
    source: "value",
    signature: "value",
    signatures: "value",
    step: "number",
    tempo: "number",
    tempi: "value",
    zoom: "value",
    zoomSource: "value",
    selectedClipsSource: "value",
  },
  slots: (slot) => {
    const trackView = (api: TimelineApi, props: object) =>
      api.trackFor(props as TrackProps).getSnapshot();

    return {
      ...clipSlots(slot),
      ...scrollbarSlots(slot),
      ...ticksSlots(slot),
      ...regionSlots(slot),
      lane: slot<
        { seekable?: boolean; selects?: boolean },
        TimelinePublicState
      >({
        // The zoom as the parts last rendered it, not the live frame: a step of a zoom renders no lane, its bind paints the scale.
        attrs: (state: TimelineState, { api }) => ({
          ...stateAttrs(state),
          "data-timeline-lane": "",
          style: css({
            [UNIT_PROPERTY]: unitLength(
              state.view.zoom,
              state.duration,
              roomOf(api.viewport.get())
            ),
            // What changes inside a lane is laid out and styled without the rest of the page.
            contain: "layout style",
            "overflow-x": "clip",
            position: "relative",
            ...(state.view.zoom === null
              ? {}
              : {
                  "min-width": `${state.duration * (state.view.zoom ?? 0)}px`,
                }),
          }),
        }),
        bind: (el, part) => {
          part.api.lanes.add(el);
          const off = followScale(el, part.api, part.store);
          return () => {
            off();
            part.api.lanes.delete(el);
          };
        },
        on: {
          pointerdown: (event, { api, el, props, store }) => {
            if (
              !(el && props.seekable) ||
              store.get().view.disabled ||
              event.button !== 0 ||
              event.target !== el
            ) {
              return;
            }
            api.controller.pressSeek(
              event,
              el,
              el,
              props.selects ? api.selecting() : undefined
            );
          },
        },
        // An id of its own for each lane: parts that share their props share one element.
        props: { id: "id", seekable: "boolean", selects: "boolean" },
        selects: readsNone,
        state: (state: TimelineState) => publicState(state),
      }),
      mark: slot<MarkProps, MarkPublicState>({
        attrs: (state: TimelineState, { api, props }) => {
          const moving = props.movable
            ? api.markFor(state, props).getSnapshot()
            : undefined;
          return {
            ...stateAttrs(state),
            "data-dragging": moving?.dragging ? "" : undefined,
            style: css(placedAt(moving ? moving.value[0] : props.value)),
          };
        },
        // A press that became a drag keeps its click from reaching what is under it.
        bind: (el, part) => {
          const swallow = (event: Event) => {
            const held = part.api.markPress.get(String(part.props.mark));
            if (held?.moved) {
              held.moved = false;
              event.preventDefault();
              event.stopPropagation();
            }
          };
          el.addEventListener("click", swallow, true);
          return () => el.removeEventListener("click", swallow, true);
        },
        on: {
          keydown: (event, { api, props, store }) => {
            if (
              !props.movable ||
              (event.key !== "ArrowLeft" && event.key !== "ArrowRight") ||
              event.altKey ||
              event.ctrlKey ||
              event.metaKey ||
              inField(event.target)
            ) {
              return;
            }
            if (api.markFor(store.get(), props).keyDown(event)) {
              event.preventDefault();
              event.stopPropagation();
            }
          },
          pointerdown: (event, { api, el, props, store }) => {
            if (
              !(el && props.movable) ||
              event.button !== 0 ||
              inField(event.target)
            ) {
              return;
            }
            // The press stops here, so the lane underneath doesn't take it.
            event.stopPropagation();
            api.markPress.set(String(props.mark), {
              moved: false,
              x: event.clientX,
            });
            api
              .markFor(store.get(), props)
              .press("both", event, el, laneOf(el));
          },
        },
        props: {
          mark: "key",
          movable: "boolean",
          step: "number",
          value: "number",
        },
        selects: readsIts("mark"),
        state: (state: TimelineState, { api, props }) => ({
          ...publicState(state),
          dragging: props.movable
            ? api.markFor(state, props).getSnapshot().dragging
            : false,
        }),
      }),
      // A marker at the playback position, following it straight in the DOM by a transform: a frame of playback lays nothing out, and while the position runs it glides on an animation the compositor runs.
      playhead: slot<
        { everyFrame?: boolean; id?: string },
        TimelinePublicState
      >({
        attrs: (state: TimelineState, { api }) => {
          // Zoomed, a unit's width is known before any layout; fitted, it is a share of the lane, which the bind reads. The zoom as the parts last rendered it, not the live frame: a step of a zoom renders no playhead, its bind writes the unit.
          const { zoom } = state.view;
          return {
            ...stateAttrs(state),
            "aria-hidden": "true",
            style: css(movedTo(api.position.get(), zoom ?? undefined)),
          };
        },
        bind: (el, part) => {
          const lane = laneOf(el) ?? el.parentElement;
          // The lane's width as its observer last gave it: a frame reads no layout.
          let width = 0;
          let unit = "";
          const place = (position: number, px: number) => {
            el.style.setProperty(OFFSET_PROPERTY, String(position));
            const next = `${px}px`;
            if (next !== unit) {
              unit = next;
              el.style.setProperty(UNIT_X_PROPERTY, next);
            }
          };
          const glide = createPlayheadGlide(el, place);
          const follow = () => {
            const { zoom } = part.api.latest();
            const { duration } = part.store.get();
            const px = zoom ?? (duration > 0 ? width / duration : 0);
            if (part.props.everyFrame) {
              place(part.api.position.get(), px);
            } else {
              glide.follow(part.api.position.get(), px);
            }
          };
          const observer =
            lane && typeof ResizeObserver !== "undefined"
              ? new ResizeObserver(() => {
                  width = lane.clientWidth;
                  follow();
                })
              : undefined;
          if (lane) {
            observer?.observe(lane);
          }
          follow();
          const offPosition = part.api.position.subscribe(follow);
          const offStore = part.store.subscribe(follow);
          return () => {
            observer?.disconnect();
            offPosition();
            offStore();
            glide.stop();
          };
        },
        // An id of its own for each: parts that share their props share one element.
        props: { everyFrame: "boolean", id: "id" },
        selects: readsNone,
        state: (state: TimelineState) => publicState(state),
      }),
      root: slot<object, TimelinePublicState>({
        attrs: (state: TimelineState) => stateAttrs(state),
        // The position reaches the DOM outside any render: a live source paints every frame.
        bind: (_el, part) => {
          const { controller, position } = part.api;
          const paint = () =>
            position.set(
              clampFinite(
                controller.getSnapshot().position,
                0,
                part.store.get().duration
              )
            );
          let followed: PositionSource | undefined;
          let unfollow: () => void = noop;
          const watch = () => {
            const live = (
              part.store.get() as TimelineState & {
                source?: PositionSource;
              }
            ).source;
            if (live !== followed) {
              unfollow();
              followed = live;
              unfollow = live ? live.subscribe(paint) : () => undefined;
            }
            paint();
          };
          watch();
          const offController = controller.subscribe(paint);
          const offStore = part.store.subscribe(watch);
          const offSources = part.api.watchSources();
          return () => {
            offController();
            offStore();
            unfollow();
            offSources();
          };
        },
        selects: readsNone,
        state: (state: TimelineState) => publicState(state),
      }),
      // The lane that moves the position: a press jumps to the pointer and a drag scrubs.
      ruler: slot<object, TimelinePublicState>({
        attrs: (state: TimelineState, { api }) => ({
          ...stateAttrs(state),
          "data-timeline-lane": "",
          style: css({
            [UNIT_PROPERTY]: unitLength(
              state.view.zoom,
              state.duration,
              roomOf(api.viewport.get())
            ),
            contain: "layout style",
            "overflow-x": "clip",
            position: "relative",
            "touch-action": "none",
            ...(state.view.zoom === null
              ? {}
              : {
                  "min-width": `${state.duration * (state.view.zoom ?? 0)}px`,
                }),
          }),
        }),
        bind: (el, part) => {
          part.api.lanes.add(el);
          const off = followScale(el, part.api, part.store);
          return () => {
            off();
            part.api.lanes.delete(el);
          };
        },
        on: {
          pointerdown: (event, { api, el, store }) => {
            if (!el || store.get().view.disabled || event.button !== 0) {
              return;
            }
            event.preventDefault();
            el.querySelector<HTMLInputElement>('input[type="range"]')?.focus({
              preventScroll: true,
            });
            api.controller.pressRuler(event, el, el);
          },
        },
        selects: readsNone,
        state: (state: TimelineState) => publicState(state),
      }),
      "ruler-input": slot<{ getAriaValueText?: DescribePosition }>({
        attrs: (state: TimelineState, { api, props }) => ({
          "aria-valuetext": (props.getAriaValueText ?? describeAsNumber)(
            api.position.get(),
            state.duration
          ),
          disabled: state.view.disabled ? "" : undefined,
          max: String(state.duration),
          min: "0",
          step: "any",
          style: css(hiddenInput),
          type: "range",
          value: String(api.position.get()),
        }),
        // The input follows the position outside any render, like the playhead, its value only as often as the words it reads: a range's value lays its thumb out again.
        bind: (el, part) => {
          const input = el as HTMLInputElement;
          const follow = () => {
            const value = part.api.position.get();
            const text = (part.props.getAriaValueText ?? describeAsNumber)(
              value,
              part.store.get().duration
            );
            if (input.getAttribute("aria-valuetext") !== text) {
              input.setAttribute("aria-valuetext", text);
              input.value = String(value);
            }
          };
          follow();
          return part.api.position.subscribe(follow);
        },
        on: {
          change: (event, { api, el }) =>
            api.controller.typeAt(
              Number((el as HTMLInputElement).value),
              event
            ),
          keydown: (event, { api }) => {
            if (api.controller.keyDown(event)) {
              event.preventDefault();
            }
          },
        },
        props: { getAriaValueText: "value" },
        selects: readsNone,
      }),
      // One track of the arrangement: a row holding a header beside a lane.
      track: slot<TrackProps, TrackPublicState>({
        attrs: (state: TimelineState, { api, props }) => ({
          ...stateAttrs(state),
          "data-resizing": api.trackFor(props, true).getSnapshot().resizing
            ? ""
            : undefined,
          "data-selected": props.selected ? "" : undefined,
          "data-track-name": String(props.track),
          style: css({
            display: "flex",
            "min-width": "100%",
            ...(props.height === undefined
              ? {}
              : { height: `${props.height}px` }),
          }),
        }),
        bind: (el, part) => {
          const name = String(part.props.track);
          part.api.tracks.set(name, el);
          return () => part.api.tracks.delete(name);
        },
        props: {
          height: "number",
          largeStep: "number",
          maxHeight: "number",
          minHeight: "number",
          selected: "boolean",
          step: "number",
          track: "key",
        },
        selects: readsIts("track"),
        state: (state: TimelineState, { api, props }) => ({
          ...publicState(state),
          resizing: trackView(api, props).resizing,
          selected: Boolean(props.selected),
        }),
      }),
      // The strip beside a track's lane that names it: it stays at the left edge while the lane scrolls.
      "track-header": slot<object, TrackPublicState>({
        attrs: (state: TimelineState) => ({
          ...stateAttrs(state),
          style: css({
            "flex-shrink": "0",
            left: "0",
            position: "sticky",
            "z-index": "var(--timeline-track-header-z, 20)",
          }),
        }),
        selects: readsNone,
        state: (state: TimelineState) => ({
          ...publicState(state),
          resizing: false,
          selected: false,
        }),
      }),
      "track-resize-handle": slot<TrackRef, TrackPublicState>({
        attrs: (state: TimelineState, { api, props }) => ({
          ...stateAttrs(state),
          "data-resizing": trackView(api, props).resizing ? "" : undefined,
          style: css({ "touch-action": "none" }),
        }),
        on: {
          dblclick: (event, { api, props }) => api.trackFor(props).reset(event),
          pointerdown: (event, { api, el, props }) => {
            // The track's own press (to pick it) is not this one.
            event.stopPropagation();
            if (!el || event.button !== 0) {
              return;
            }
            el.querySelector<HTMLInputElement>('input[type="range"]')?.focus({
              preventScroll: true,
            });
            api.trackFor(props).press(event, el);
          },
        },
        props: { track: "key" },
        selects: readsIts("track"),
        state: (state: TimelineState, { api, props }) => ({
          ...publicState(state),
          resizing: trackView(api, props).resizing,
          selected: false,
        }),
      }),
      "track-resize-input": slot<TrackRef>({
        attrs: (_state: TimelineState, { api, props }) => {
          const given = api.trackProps.get(String(props.track));
          return {
            "aria-orientation": "vertical",
            max: String(given?.maxHeight ?? 480),
            min: String(given?.minHeight ?? 32),
            step: "any",
            style: css(hiddenInput),
            type: "range",
            value: String(given?.height ?? given?.minHeight ?? 32),
          };
        },
        on: {
          change: (event, { api, el, props }) =>
            api
              .trackFor(props)
              .typeAt(Number((el as HTMLInputElement).value), event),
          keydown: (event, { api, props }) => {
            if (api.trackFor(props).keyDown(event)) {
              event.preventDefault();
            }
          },
        },
        props: { track: "key" },
        selects: readsIts("track"),
      }),
      // The scrolling window onto the timeline: Cmd/Ctrl + wheel zooms around the pointer.
      viewport: slot<object, TimelinePublicState>({
        attrs: (state: TimelineState) => ({
          ...stateAttrs(state),
          "data-timeline-viewport": "",
          style: css({ "overflow-x": "auto" }),
        }),
        bind: (el, part) => {
          const { api, store } = part;
          api.viewportEl.current = el;
          const offTracks = watchTracks(el, api.tracksMoved);
          let previous: { scrollStart: number; zoom: number } | null = null;

          const measureOrigin = () => {
            const lane = el.querySelector<HTMLElement>("[data-timeline-lane]");
            if (!lane) {
              return 0;
            }
            return (
              (lane.getBoundingClientRect().left -
                el.getBoundingClientRect().left) /
                layoutScale(el) +
              el.scrollLeft
            );
          };
          // Where the lanes start does not move with the zoom: it is measured once, and again when the viewport is resized, so a zoom reads no layout.
          let knownOrigin: number | null = null;
          const origin = () => {
            knownOrigin ??= measureOrigin();
            return knownOrigin;
          };
          const drawnZoom = () => {
            const { duration, frame } = store.get();
            if (frame.zoom !== null) {
              return frame.zoom;
            }
            const width =
              (el
                .querySelector<HTMLElement>("[data-timeline-lane]")
                ?.getBoundingClientRect().width ?? 0) / layoutScale(el);
            return width / Math.max(duration, Number.MIN_VALUE);
          };

          const report = () => {
            const next = {
              origin: origin(),
              scrollStart: el.scrollLeft,
              width: el.clientWidth,
              zoom: drawnZoom(),
            };
            // Bound while it had no width, as a hidden timeline is: the first zoom is measured from the layout it got since.
            if (previous?.zoom === 0) {
              previous.zoom = next.zoom;
            }
            const current = api.viewport.get();
            if (
              current.origin !== next.origin ||
              current.scrollStart !== next.scrollStart ||
              current.width !== next.width ||
              current.zoom !== next.zoom
            ) {
              api.viewport.set(next);
            }
          };
          api.scrollerTo.current = (left: number) => {
            el.scrollLeft = left;
            if (previous) {
              previous.scrollStart = el.scrollLeft;
            }
            report();
          };

          // A resize is reported on the next frame, so the lanes are not styled inside the layout pass that measured them.
          let frame = 0;
          const observer =
            typeof ResizeObserver === "undefined"
              ? null
              : new ResizeObserver(() => {
                  knownOrigin = null;
                  cancelAnimationFrame(frame);
                  frame = requestAnimationFrame(report);
                });
          observer?.observe(el);

          // The one place that reacts to the zoom changing, once the lanes are laid out again.
          let applying = false;
          // Where a zoom asked the scroll to be: the browser puts it on a whole pixel, and says so.
          let asked: number | null = null;
          // Measured once at bind, by `settle` below: each read more, while the page mounts, lays it out again.
          const settle = () => {
            const current = drawnZoom();
            if (previous && previous.zoom > 0 && previous.zoom !== current) {
              const middle = api.viewport.get().width / 2;
              const at = api.anchor.current ?? {
                offset: middle,
                value: valueAtOffset(
                  middle,
                  previous.scrollStart,
                  previous.zoom,
                  origin()
                ),
              };
              api.anchor.current = null;
              // Written and not read back: read after the zoom changed the lanes' width, the scroll and the viewport's width made the browser lay the timeline out on every step of a zoom. A zoom leaves the width and the origin as they are, and a scroll the browser clamps reports itself through `handleScroll`.
              const scrollStart = Math.max(
                0,
                anchoredScroll(at, current, origin())
              );
              previous = { scrollStart, zoom: current };
              const view = api.viewport.get();
              if (view.scrollStart !== scrollStart || view.zoom !== current) {
                api.viewport.set({ ...view, scrollStart, zoom: current });
              }
              // Written last, once the parts are placed for the new window: the one layout the scroll forces lays them all out, and the frame has none left to do.
              el.scrollLeft = scrollStart;
              asked = scrollStart;
              return;
            }
            previous = { scrollStart: el.scrollLeft, zoom: current };
            report();
          };
          settle();
          let lastZoom = store.get().frame.zoom;
          const offStore = store.subscribe(() => {
            const { zoom } = store.get().frame;
            if (zoom !== lastZoom) {
              lastZoom = zoom;
              // Before the next frame, so a scroll the app puts there in its own frame has the last word, and once for the steps of one task.
              if (!applying) {
                applying = true;
                queueMicrotask(() => {
                  applying = false;
                  settle();
                });
              }
            }
          });

          // Attached natively: a passive listener could not stop the page from scrolling while it zooms.
          const handleWheel = (event: WheelEvent) => {
            if (!api.cameraWheel(event) && api.scrollWheel(event)) {
              event.preventDefault();
            }
          };
          const handleKey = (event: KeyboardEvent) => {
            const target = event.target as HTMLInputElement | null;
            if (
              target?.isContentEditable ||
              (target?.tagName === "INPUT" && target.type !== "range")
            ) {
              return;
            }
            if (api.cameraKey(event)) {
              event.preventDefault();
              return;
            }
            const plain = !(event.altKey || event.ctrlKey || event.metaKey);
            const key = event.key.toLowerCase();
            if (
              plain &&
              ((key === "z" && api.zoomToSelection()) ||
                (key === "x" && api.zoomBack()))
            ) {
              event.preventDefault();
            }
          };
          el.addEventListener("keydown", handleKey);
          el.addEventListener("wheel", handleWheel, { passive: false });
          const handleScroll = () => {
            const rounded =
              asked !== null && Math.abs(el.scrollLeft - asked) < 1;
            asked = null;
            // The window is the one the zoom asked for, already told: told again a fraction of a pixel away, every part would be placed twice.
            if (rounded) {
              return;
            }
            if (previous) {
              previous.scrollStart = el.scrollLeft;
            }
            report();
          };
          el.addEventListener("scroll", handleScroll);
          return () => {
            offStore();
            offTracks();
            cancelAnimationFrame(frame);
            observer?.disconnect();
            el.removeEventListener("wheel", handleWheel);
            el.removeEventListener("keydown", handleKey);
            el.removeEventListener("scroll", handleScroll);
            api.viewportEl.current = null;
            api.scrollerTo.current = null;
          };
        },
        selects: readsNone,
        state: (state: TimelineState) => publicState(state),
      }),
    };
  },
  state: (options: TimelinePrimitiveOptions): TimelineState => {
    const view = viewOf(options);
    return {
      duration: options.duration ?? 1,
      frame: view,
      parts: {},
      position: view.position,
      camera: { x: 0, y: 0, zoom: 1 },
      range: [0, options.duration ?? 1],
      signature: options.signature ?? COMMON_TIME,
      signatures: options.signatures ?? NO_CHANGES,
      source: options.source,
      tempi: options.tempi ?? NO_CHANGES,
      tempo: options.tempo ?? DEFAULT_TEMPO,
      view,
      zoom: view.zoom,
    } as TimelineState;
  },
  sync: (options: TimelinePrimitiveOptions) => ({
    duration: options.duration ?? 1,
    ...(options.position === undefined ? {} : { position: options.position }),
    signature: options.signature ?? COMMON_TIME,
    signatures: options.signatures ?? NO_CHANGES,
    source: options.source,
    tempi: options.tempi ?? NO_CHANGES,
    tempo: options.tempo ?? DEFAULT_TEMPO,
    ...(options.zoom === undefined ? {} : { zoom: options.zoom }),
  }),
});
