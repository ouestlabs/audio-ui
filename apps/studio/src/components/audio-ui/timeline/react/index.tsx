import { CurveIcon } from "@audio-ui/icons/react";
import { createParts } from "@ui-sdk/react/primitive";
import {
  type ComponentProps,
  type ComponentType,
  type CSSProperties,
  createContext,
  type ReactNode,
  type RefObject,
  use,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import {
  Menu,
  MenuContent,
  MenuContextTrigger,
  MenuRadioGroup,
  MenuRadioItem,
} from "@/components/ui/menu";
import { cn } from "@/lib/utils";
import { timeline } from "../core";
import { FADE_SHAPES, type FadeShape, fadeGain } from "../core/clip";
import {
  FADE_CURVE_CLASS,
  FADE_HANDLE_CLASS,
  FADE_SHAPE_LABELS,
} from "../core/fade-curve";

const noop = () => undefined;

/** The parts that are native inputs: `input`, `rulerInput`, `inputX`. */
const INPUT_PART = /input[xy]?$/i;

/**
 * The kernel listens to the native inputs itself, so React sees a `value` and
 * no `onChange`: this tells it the field is read elsewhere, and keeps it from
 * warning of one.
 */
function quietInputs<Parts extends object>(source: Parts): Parts {
  const quiet: Record<string, unknown> = {};
  for (const [name, Part] of Object.entries(source)) {
    const Component = Part as ComponentType<{ onChange?: () => void }>;
    quiet[name] = INPUT_PART.test(name)
      ? (props: object) => <Component {...props} onChange={noop} />
      : Part;
  }
  return quiet as Parts;
}

/** Which element each part is. */
const parts = quietInputs(
  createParts(timeline, {
    "bar-ticks": "div",
    clip: "div",
    "clip-fade-in": "svg",
    "clip-fade-in-curve": "div",
    "clip-fade-in-curve-input": "input",
    "clip-fade-in-handle": "div",
    "clip-fade-in-input": "input",
    "clip-fade-out": "svg",
    "clip-fade-out-curve": "div",
    "clip-fade-out-curve-input": "input",
    "clip-fade-out-handle": "div",
    "clip-fade-out-input": "input",
    "clip-header": "div",
    "clip-input": "input",
    "clip-trim-end": "div",
    "clip-trim-end-input": "input",
    "clip-trim-start": "div",
    "clip-trim-start-input": "input",
    lane: "div",
    mark: "div",
    region: "div",
    "region-end": "div",
    "region-end-input": "input",
    "region-input": "input",
    "region-start": "div",
    "region-start-input": "input",
    playhead: "div",
    root: "div",
    "scroll-input": "input",
    "scroll-thumb": "div",
    "time-ticks": "div",
    scrollbar: "div",
    ruler: "div",
    "ruler-input": "input",
    track: "div",
    "track-header": "div",
    "track-scrollbar": "div",
    "track-resize-handle": "div",
    "track-resize-input": "input",
    viewport: "div",
  })
);

type Naming = {
  "aria-describedby"?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
};

type RulerProps = ComponentProps<typeof parts.Ruler> &
  Naming & {
    /** Returns how the position is announced, e.g. `"bar 3, beat 2"`. Defaults to the number. */
    getAriaValueText?: (value: number, duration: number) => string;
  };

/**
 * The lane that moves the position: a press jumps to the pointer and a drag
 * scrubs, on the grid unless Cmd/Ctrl is held. It holds the native
 * `<input type="range">` that takes focus and the keys and carries the name.
 */
function Ruler({
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children,
  getAriaValueText,
  ...props
}: RulerProps) {
  return (
    <parts.Ruler {...props}>
      {children as ReactNode}
      <parts.RulerInput
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        getAriaValueText={getAriaValueText}
      />
    </parts.Ruler>
  );
}

type TrackResizeHandleProps = Omit<
  ComponentProps<typeof parts.TrackResizeHandle>,
  "children"
> &
  Naming & { children?: ReactNode };

/** Sets the track's height: by dragging, or from the keyboard through its native input. A double-click gives the height up. */
function TrackResizeHandle({
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children,
  track,
  ...props
}: TrackResizeHandleProps) {
  return (
    <parts.TrackResizeHandle {...props} track={track}>
      {children}
      <parts.TrackResizeInput
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        track={track}
      />
    </parts.TrackResizeHandle>
  );
}

type MarkProps = Omit<ComponentProps<typeof parts.Mark>, "mark"> & {
  /** The name of the mark. Defaults to its value, which is enough for one that does not move. */
  mark?: string;
};

/** A point of interest at a `value`, such as a cue or a loop edge. With `movable`, a drag or the arrows move it. */
function Mark({ mark, value, ...props }: MarkProps) {
  return <parts.Mark {...props} mark={mark ?? String(value)} value={value} />;
}

type ClipProps = Omit<ComponentProps<typeof parts.Clip>, "children"> &
  Naming & {
    children?: ReactNode;
    /** Returns how a position is announced. Defaults to the number. */
    getAriaValueText?: (value: number, duration: number) => string;
  };

/**
 * A stretch of a source laid on a lane: a recording, a pattern. Its parts
 * (the header, the handles, the fades) take the same `clip` name. Its own
 * native `<input type="range">` moves it from the keyboard and carries its
 * name, unless it is not `movable`; Delete and Backspace on it call `onClipRemove`.
 */
function Clip({
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children,
  clip,
  getAriaValueText,
  movable = true,
  ...props
}: ClipProps) {
  return (
    <parts.Clip {...props} clip={clip} movable={movable}>
      {children}
      {movable ? (
        <parts.ClipInput
          aria-describedby={describedBy}
          aria-label={label}
          aria-labelledby={labelledBy}
          clip={clip}
          getAriaValueText={getAriaValueText}
        />
      ) : null}
    </parts.Clip>
  );
}

type ClipHandleProps = Omit<
  ComponentProps<typeof parts.ClipTrimStart>,
  "children"
> &
  Naming & {
    children?: ReactNode;
    /** The edge of the clip this handle trims. */
    edge: "end" | "start";
    getAriaValueText?: (value: number, duration: number) => string;
  };

/** Trims one edge of the clip, by dragging or from the keyboard through its native input: it moves where in the source the clip begins instead of stretching it. */
function ClipHandle({
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children,
  clip,
  edge,
  getAriaValueText,
  ...props
}: ClipHandleProps) {
  const Handle = edge === "start" ? parts.ClipTrimStart : parts.ClipTrimEnd;
  const Input =
    edge === "start" ? parts.ClipTrimStartInput : parts.ClipTrimEndInput;
  return (
    <Handle {...props} clip={clip}>
      {children}
      <Input
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        clip={clip}
        getAriaValueText={getAriaValueText}
      />
    </Handle>
  );
}

type ClipFadeHandleProps = Omit<
  ComponentProps<typeof parts.ClipFadeInHandle>,
  "children"
> &
  Naming & {
    children?: ReactNode;
    /** The fade of the clip this handle sets: the one at its start or at its end. */
    edge: "in" | "out";
    getAriaValueText?: (value: number, duration: number) => string;
  };

/** Sets one fade of the clip, by dragging or from the keyboard through its native input. A click, or Enter, steps its shape. */
function ClipFadeHandle({
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children,
  clip,
  edge,
  getAriaValueText,
  ...props
}: ClipFadeHandleProps) {
  const Handle =
    edge === "in" ? parts.ClipFadeInHandle : parts.ClipFadeOutHandle;
  const Input = edge === "in" ? parts.ClipFadeInInput : parts.ClipFadeOutInput;
  return (
    <Handle {...props} clip={clip}>
      {children}
      <Input
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        clip={clip}
        getAriaValueText={getAriaValueText}
      />
    </Handle>
  );
}

type ClipFadeCurveProps = Omit<
  ComponentProps<typeof parts.ClipFadeInCurve>,
  "children"
> &
  Naming & {
    children?: ReactNode;
    /** The fade whose curve this shapes: the one at the clip's start or at its end. */
    edge: "in" | "out";
  };

/** A handle on the middle of a fade's curve: drag it up for a faster fade, down for a slower one, or step the shape with the arrows through its native input. Put it in the clip, while the fade has a length. */
function ClipFadeCurve({
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children,
  clip,
  edge,
  ...props
}: ClipFadeCurveProps) {
  const Handle = edge === "in" ? parts.ClipFadeInCurve : parts.ClipFadeOutCurve;
  const Input =
    edge === "in" ? parts.ClipFadeInCurveInput : parts.ClipFadeOutCurveInput;
  return (
    <Handle {...props} clip={clip}>
      {children}
      <Input
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        clip={clip}
      />
    </Handle>
  );
}

type ClipFadeProps = Omit<
  ComponentProps<typeof parts.ClipFadeIn>,
  "children"
> & {
  /** The fade of the clip this shades: the one at its start or at its end. */
  edge: "in" | "out";
};

/** Shades a fade of the clip: its curve, in a 1 by 1 box. Style its `color` for the line, and `--clip-fade-shade` for the fill. */
function ClipFade({ clip, edge, ...props }: ClipFadeProps) {
  const Fade = edge === "in" ? parts.ClipFadeIn : parts.ClipFadeOut;
  return (
    <Fade {...props} clip={clip}>
      {({ fill, line }: { fill: string; line: string }) => (
        <>
          <path
            d={fill}
            style={{ fill: "var(--clip-fade-shade, currentColor)" }}
          />
          <path
            d={line}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
          />
        </>
      )}
    </Fade>
  );
}

type ScrollbarProps = Omit<ComponentProps<typeof parts.Scrollbar>, "children"> &
  Naming & {
    children?: ReactNode;
    /** Returns how the window's start is announced. */
    getAriaValueText?: (value: number, duration: number) => string;
  };

/** Where the window is in the whole timeline: a drag, a press off its thumb or its native input's keys scroll it. */
function Scrollbar({
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children,
  getAriaValueText,
  ...props
}: ScrollbarProps) {
  return (
    <parts.Scrollbar {...props}>
      {children}
      <parts.ScrollInput
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        getAriaValueText={getAriaValueText}
      />
    </parts.Scrollbar>
  );
}

type RegionProps = Omit<ComponentProps<typeof parts.Region>, "children"> &
  Naming & {
    children?: ReactNode;
    getAriaValueText?: (value: number, duration: number) => string;
  };

/**
 * A stretch laid over a lane, such as a loop or a selection. Its edges take
 * the same `region` name. Its own native `<input type="range">` moves it from
 * the keyboard and carries its name, unless it is not `movable`.
 */
function Region({
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children,
  getAriaValueText,
  movable = true,
  region,
  ...props
}: RegionProps) {
  return (
    <parts.Region {...props} movable={movable} region={region}>
      {children}
      {movable ? (
        <parts.RegionInput
          aria-describedby={describedBy}
          aria-label={label}
          aria-labelledby={labelledBy}
          getAriaValueText={getAriaValueText}
          region={region}
        />
      ) : null}
    </parts.Region>
  );
}

type RegionHandleProps = Omit<
  ComponentProps<typeof parts.RegionStart>,
  "children"
> &
  Naming & {
    children?: ReactNode;
    /** The edge of the region this handle resizes. */
    edge: "end" | "start";
    getAriaValueText?: (value: number, duration: number) => string;
  };

/** Resizes one edge of a region, by dragging or from the keyboard through its native input. */
function RegionHandle({
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children,
  edge,
  getAriaValueText,
  region,
  ...props
}: RegionHandleProps) {
  const Handle = edge === "start" ? parts.RegionStart : parts.RegionEnd;
  const Input =
    edge === "start" ? parts.RegionStartInput : parts.RegionEndInput;
  return (
    <Handle {...props} region={region}>
      {children}
      <Input
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        getAriaValueText={getAriaValueText}
        region={region}
      />
    </Handle>
  );
}

/** The parts with no look: the styled ones below wear them, and so can a look of your own. */
export const TimelinePrimitive = {
  BarTicks: parts.BarTicks,
  Clip,
  ClipFade,
  ClipFadeCurve,
  ClipFadeHandle,
  ClipHandle,
  ClipHeader: parts.ClipHeader,
  Lane: parts.Lane,
  Mark,
  Playhead: parts.Playhead,
  Region,
  RegionHandle,
  Root: parts.Root,
  Ruler,
  ScrollThumb: parts.ScrollThumb,
  TrackScrollbar: parts.TrackScrollbar,
  Scrollbar,
  TimeTicks: parts.TimeTicks,
  Track: parts.Track,
  TrackHeader: parts.TrackHeader,
  TrackResizeHandle,
  Viewport: parts.Viewport,
};

/**
 * How each part of the timeline is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the timeline's props: the React timeline
 * applies these classes, and a Vue or a custom-element one wears the same.
 */
export const timelineParts = Object.freeze({
  timeline:
    "[--timeline-grid-color:color-mix(in_oklab,var(--border)_70%,transparent)] [--timeline-grid-accent-color:color-mix(in_oklab,var(--foreground)_16%,transparent)] flex w-full min-w-0 flex-col data-disabled:opacity-50",
  "timeline-viewport":
    "bg-background relative min-h-0 min-w-0 overscroll-x-contain",
  "timeline-ruler":
    "h-7 border-b bg-background text-muted-foreground text-xs has-focus-visible:bg-muted shrink-0 cursor-pointer touch-none select-none data-disabled:pointer-events-none",
  "timeline-lane": "h-14 border-b bg-muted/30",
  "timeline-track-header":
    "w-44 border-e bg-background text-sm data-[selected]:bg-muted hover:[--timeline-track-header-z:30] focus-within:[--timeline-track-header-z:30]",
  "timeline-track-resize-handle":
    "-bottom-px inset-x-0 z-10 h-0.5 cursor-row-resize bg-primary/0 hover:bg-primary/40 has-focus-visible:bg-primary/60 data-[resizing]:bg-primary/60 absolute touch-none outline-none before:absolute before:inset-x-0 before:-top-2 before:bottom-0 before:content-['']",
  "timeline-mark":
    "border-s ps-1.5 tabular-nums pointer-events-none inset-y-0 flex items-center data-dragging:z-10",
  "timeline-playhead": "bg-primary pointer-events-none inset-y-0 w-px",
  "timeline-region":
    "bg-primary/25 ring-inset hover:bg-primary/35 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 @container/region inset-y-0 cursor-grab touch-none data-dragging:cursor-grabbing data-disabled:cursor-not-allowed",
  // Over a marker's label at the same place (z-10), under the sticky track headers (z-20).
  // Punch in and out are the loop's edges: the edge that punches is the recording colour, and wider.
  // The room to aim at grows away from the other handle, never over it.
  "timeline-region-handle":
    "bg-primary/60 transition-colors hover:bg-primary has-focus-visible:bg-primary active:bg-primary motion-reduce:transition-none absolute inset-y-0 z-15 w-0.5 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0 in-data-punch-in:data-[edge=start]:w-1 in-data-punch-in:data-[edge=start]:bg-destructive in-data-punch-out:data-[edge=end]:w-1 in-data-punch-out:data-[edge=end]:bg-destructive after:absolute after:inset-y-0 data-[edge=end]:after:-right-1.5 data-[edge=end]:after:left-0 data-[edge=start]:after:right-0 data-[edge=start]:after:-left-1.5 pointer-coarse:data-[edge=end]:after:-right-3 pointer-coarse:data-[edge=start]:after:-left-3",
  "timeline-clip":
    "overflow-hidden bg-primary/25 data-[selected]:bg-primary/40 after:pointer-events-none after:absolute after:inset-0 after:z-40 after:ring-1 after:ring-primary/60 after:ring-inset data-[selected]:after:ring-2 data-[selected]:after:ring-primary has-focus-visible:after:ring-2 has-focus-visible:after:ring-ring group/clip isolate inset-y-0 touch-none [--clip-fade-top:1.25rem] data-dragging:z-10 data-disabled:cursor-not-allowed",
  "timeline-clip-header":
    "bg-primary/30 data-[selected]:bg-primary/50 relative z-10 flex h-5 cursor-grab border-primary/60 border-b items-center truncate px-2 text-xs data-dragging:cursor-grabbing data-disabled:cursor-not-allowed",
  "timeline-clip-handle":
    "bg-primary/0 hover:bg-primary/60 has-focus-visible:bg-primary absolute inset-y-0 z-10 w-2 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0 after:absolute after:-inset-x-1.5 after:inset-y-0 pointer-coarse:after:-inset-x-3",
  "timeline-clip-fade":
    "text-primary/60 [--clip-fade-shade:color-mix(in_oklab,var(--background)_55%,transparent)] overflow-visible [&_path]:[stroke-linecap:round] [&_path]:[stroke-width:1px] !top-[calc(var(--clip-fade-top)-0.5px)] !h-[calc(100%-var(--clip-fade-top)+0.5px)]",
  "timeline-ticks":
    "select-none text-[0.625rem] text-muted-foreground tabular-nums *:top-auto *:bottom-0 *:h-1 *:border-s *:border-foreground/30 *:whitespace-nowrap [&>[data-major]]:h-full [&>[data-major]]:ps-1 [&>[data-major]]:leading-5",
  "timeline-scrollbar":
    "h-2 w-full shrink-0 cursor-pointer border-y bg-muted data-whole:cursor-default has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
  "timeline-track-scrollbar":
    "w-2 shrink-0 cursor-pointer border-s bg-muted [&>[data-slot=timeline-track-scroll-thumb]]:min-h-2 [&>[data-slot=timeline-track-scroll-thumb]]:bg-foreground/25 [&>[data-slot=timeline-track-scroll-thumb]]:hover:bg-foreground/40 [&[hidden]]:hidden",
  "timeline-region-extent":
    "bg-primary pointer-events-none absolute start-0 bottom-0 h-0.5 w-[calc(var(--timeline-unit)*var(--timeline-length))] @min-[4rem]/range:hidden",
  "timeline-scroll-thumb":
    "inset-y-0 min-w-2 bg-foreground/25 hover:bg-foreground/40 in-data-whole:invisible",
  "timeline-clip-fade-handle": FADE_HANDLE_CLASS,
});

type RootProps = ComponentProps<typeof TimelinePrimitive.Root>;

type ClipCallbacks = {
  onDragOffsetChange?: (offset: number) => void;
  onRemove?: (details: { clip: string }) => void;
  onSelectedChange?: RootProps["onClipSelectedChange"];
  onValueChange?: RootProps["onClipChange"];
  onValueCommit?: RootProps["onClipCommitted"];
};
type RegionCallbacks = {
  onValueChange?: RootProps["onRegionChange"];
  onValueCommit?: RootProps["onRegionCommitted"];
};
type MarkCallbacks = {
  onValueChange?: RootProps["onMarkChange"];
  onValueCommit?: RootProps["onMarkCommitted"];
};
type TrackCallbacks = {
  onHeightChange?: RootProps["onTrackHeightChange"];
  onHeightCommitted?: RootProps["onTrackHeightCommitted"];
};
type RulerCallbacks = {
  onSelectionChange?: RootProps["onSelectionChange"];
  onSelectionCommitted?: RootProps["onSelectionCommitted"];
};

/** What each named part asked to hear of its own changes: the timeline reports them all at its root, and routes each to its part. */
interface Registry {
  clips: Map<string, ClipCallbacks>;
  marks: Map<string, MarkCallbacks>;
  ranges: Map<string, RegionCallbacks>;
  rulers: Set<RulerCallbacks>;
  tracks: Map<string, TrackCallbacks>;
}
const TimelineRegistry = createContext<RefObject<Registry> | null>(null);

/** The name of the clip, region or track a part is in, so its parts need not be told. */
const ClipName = createContext("");
const RegionName = createContext("");
const TrackName = createContext("");

/** What a piano roll over a timeline reads of it, to take as its own options. */
export interface TimelineValues {
  duration: number;
  position: number | undefined;
  snapOffset: number | undefined;
  snapPoints: readonly number[] | undefined;
  snapStep: number | undefined;
  source: RootProps["source"];
  step: number | undefined;
  zoom: number | null;
}

/** The zoom as the timeline last reported it: held outside React, so a zoom does not render the timeline, only what reads it. */
interface ZoomStore {
  get: () => number | null;
  subscribe: (listener: () => void) => () => void;
}
const TimelineValuesContext = createContext<
  (Omit<TimelineValues, "zoom"> & { zoom: ZoomStore }) | null
>(null);
const neverZoomed: ZoomStore = { get: () => null, subscribe: () => noop };

/** The duration, grid, zoom and position of the timeline a part is in: what a piano roll takes as options. It renders again when the zoom changes. */
export function useTimelineValues(): TimelineValues | null {
  const context = use(TimelineValuesContext);
  const zoom = useSyncExternalStore(
    (context?.zoom ?? neverZoomed).subscribe,
    (context?.zoom ?? neverZoomed).get,
    () => null
  );
  return context ? { ...context, zoom } : null;
}

/** Registers `callbacks` for the part called `name` in the timeline's registry, for as long as the part is there. */
function useRegistered<Kind extends "clips" | "marks" | "ranges" | "tracks">(
  kind: Kind,
  name: string,
  callbacks: Registry[Kind] extends Map<string, infer Value> ? Value : never
) {
  const registry = use(TimelineRegistry);
  useEffect(() => {
    const entries = registry?.current[kind] as Map<string, unknown> | undefined;
    entries?.set(name, callbacks);
    return () => {
      entries?.delete(name);
    };
  }, [callbacks, kind, name, registry]);
}

function Timeline({
  className,
  defaultZoom,
  onClipChange,
  onClipCommitted,
  onClipDragOffsetChange,
  onClipRemove,
  onClipSelectedChange,
  onMarkChange,
  onMarkCommitted,
  onRegionChange,
  onRegionCommitted,
  onSelectionChange,
  onSelectionCommitted,
  onTrackHeightChange,
  onTrackHeightCommitted,
  onZoomChange,
  zoom,
  ...props
}: RootProps) {
  const registry = useRef<Registry>({
    clips: new Map(),
    marks: new Map(),
    ranges: new Map(),
    rulers: new Set(),
    tracks: new Map(),
  });
  // The zoom is reported to whoever reads it (a piano roll over this timeline) through a store: it is not a state, so a zoom does not render the timeline.
  const zoomed = useRef<number | null>(zoom ?? defaultZoom ?? null);
  const listeners = useRef(new Set<() => void>());
  const zoomStore = useMemo<ZoomStore>(
    () => ({
      get: () => zoomed.current,
      subscribe: (listener) => {
        listeners.current.add(listener);
        return () => {
          listeners.current.delete(listener);
        };
      },
    }),
    []
  );
  useEffect(() => {
    if (zoom !== undefined && zoomed.current !== zoom) {
      zoomed.current = zoom;
      for (const listener of listeners.current) {
        listener();
      }
    }
  }, [zoom]);
  const changeZoom = useCallback<NonNullable<RootProps["onZoomChange"]>>(
    (next, details) => {
      zoomed.current = next;
      for (const listener of listeners.current) {
        listener();
      }
      onZoomChange?.(next, details);
    },
    [onZoomChange]
  );
  const {
    duration = 1,
    position,
    snapOffset,
    snapPoints,
    snapStep,
    source,
    step,
  } = props;
  const values = useMemo(
    () => ({
      duration,
      position,
      snapOffset,
      snapPoints,
      snapStep,
      source,
      step,
      zoom: zoomStore,
    }),
    [
      duration,
      position,
      snapOffset,
      snapPoints,
      snapStep,
      source,
      step,
      zoomStore,
    ]
  );
  const routes = useMemo<Partial<RootProps>>(
    () => ({
      onClipChange: (value, details) => {
        registry.current.clips
          .get(details.clip)
          ?.onValueChange?.(value, details);
        onClipChange?.(value, details);
      },
      onClipCommitted: (value, details) => {
        registry.current.clips
          .get(details.clip)
          ?.onValueCommit?.(value, details);
        onClipCommitted?.(value, details);
      },
      onClipDragOffsetChange: (offset, details) => {
        registry.current.clips.get(details.clip)?.onDragOffsetChange?.(offset);
        onClipDragOffsetChange?.(offset, details);
      },
      onClipRemove: (clip, details) => {
        registry.current.clips.get(clip)?.onRemove?.(details);
        onClipRemove?.(clip, details);
      },
      onClipSelectedChange: (selected, details) => {
        registry.current.clips
          .get(details.clip)
          ?.onSelectedChange?.(selected, details);
        onClipSelectedChange?.(selected, details);
      },
      onMarkChange: (value, details) => {
        registry.current.marks
          .get(details.mark)
          ?.onValueChange?.(value, details);
        onMarkChange?.(value, details);
      },
      onMarkCommitted: (value, details) => {
        registry.current.marks
          .get(details.mark)
          ?.onValueCommit?.(value, details);
        onMarkCommitted?.(value, details);
      },
      onRegionChange: (value, details) => {
        registry.current.ranges
          .get(details.region)
          ?.onValueChange?.(value, details);
        onRegionChange?.(value, details);
      },
      onRegionCommitted: (value, details) => {
        registry.current.ranges
          .get(details.region)
          ?.onValueCommit?.(value, details);
        onRegionCommitted?.(value, details);
      },
      onSelectionChange: (range, details) => {
        for (const ruler of registry.current.rulers) {
          ruler.onSelectionChange?.(range, details);
        }
        onSelectionChange?.(range, details);
      },
      onSelectionCommitted: (range, details) => {
        for (const ruler of registry.current.rulers) {
          ruler.onSelectionCommitted?.(range, details);
        }
        onSelectionCommitted?.(range, details);
      },
      onTrackHeightChange: (height, details) => {
        registry.current.tracks
          .get(details.track)
          ?.onHeightChange?.(height, details);
        onTrackHeightChange?.(height, details);
      },
      onTrackHeightCommitted: (height, details) => {
        registry.current.tracks
          .get(details.track)
          ?.onHeightCommitted?.(height, details);
        onTrackHeightCommitted?.(height, details);
      },
    }),
    [
      onClipChange,
      onClipCommitted,
      onClipDragOffsetChange,
      onClipRemove,
      onClipSelectedChange,
      onMarkChange,
      onMarkCommitted,
      onRegionChange,
      onRegionCommitted,
      onSelectionChange,
      onSelectionCommitted,
      onTrackHeightChange,
      onTrackHeightCommitted,
    ]
  );
  return (
    <TimelineRegistry value={registry}>
      <TimelineValuesContext value={values}>
        <TimelinePrimitive.Root
          className={cn(timelineParts.timeline, className)}
          data-slot="timeline"
          {...routes}
          defaultZoom={defaultZoom}
          onZoomChange={changeZoom}
          zoom={zoom}
          {...props}
        />
      </TimelineValuesContext>
    </TimelineRegistry>
  );
}

/** px of padding either side of a clip's title. */
const TITLE_PADDING = 8;

type TimelineViewportProps = ComponentProps<
  typeof TimelinePrimitive.Viewport
> & {
  /** `hidden` drops the native scrollbar, for a `TimelineScrollbar` to scroll with instead. */
  scrollbar?: "hidden" | "native";
};

function TimelineViewport({
  className,
  scrollbar = "native",
  ...props
}: TimelineViewportProps) {
  const own = useRef<HTMLDivElement | null>(null);
  // A clip's title stays in view as its start scrolls out: each clip's header
  // is shifted by what its clip has hidden to the left, written to the clip as
  // a custom property on scroll, never through a render.
  useEffect(() => {
    const viewport = own.current;
    if (!viewport) {
      return;
    }
    const slide = () => {
      const edge = viewport.getBoundingClientRect().left;
      for (const clip of viewport.querySelectorAll<HTMLElement>(
        '[data-slot="timeline-clip"]'
      )) {
        const box = clip.getBoundingClientRect();
        const header = clip.querySelector<HTMLElement>(
          '[data-slot="timeline-clip-header"]'
        );
        const title = header?.firstElementChild as HTMLElement | null;
        if (!(header && title)) {
          continue;
        }
        const row = clip.closest('[data-slot="timeline-track"]');
        // Where the lanes start on screen: past the track header that sticks to the left.
        const start =
          row
            ?.querySelector('[data-slot="timeline-track-header"]')
            ?.getBoundingClientRect().right ?? edge;
        const hidden = Math.max(0, start - box.left);
        const room = Math.max(
          0,
          box.width - title.offsetWidth - TITLE_PADDING * 2
        );
        title.style.setProperty(
          "--timeline-clip-shift",
          `${Math.min(hidden, room)}px`
        );
      }
    };
    slide();
    viewport.addEventListener("scroll", slide, { passive: true });
    const watch = new MutationObserver(slide);
    watch.observe(viewport, { childList: true, subtree: true });
    return () => {
      viewport.removeEventListener("scroll", slide);
      watch.disconnect();
    };
  }, []);
  return (
    <TimelinePrimitive.Viewport
      className={cn(
        timelineParts["timeline-viewport"],
        scrollbar === "hidden" &&
          "scrollbar-none [&::-webkit-scrollbar]:hidden",
        className
      )}
      data-slot="timeline-viewport"
      ref={own}
      {...props}
    />
  );
}

type TimelineRulerProps = ComponentProps<typeof TimelinePrimitive.Ruler> &
  RulerCallbacks;

function TimelineRuler({
  className,
  onSelectionChange,
  onSelectionCommitted,
  ...props
}: TimelineRulerProps) {
  const registry = use(TimelineRegistry);
  useEffect(() => {
    const callbacks = { onSelectionChange, onSelectionCommitted };
    registry?.current.rulers.add(callbacks);
    return () => {
      registry?.current.rulers.delete(callbacks);
    };
  }, [onSelectionChange, onSelectionCommitted, registry]);
  return (
    <TimelinePrimitive.Ruler
      className={cn(timelineParts["timeline-ruler"], className)}
      data-slot="timeline-ruler"
      {...props}
    />
  );
}

type TimelineLaneProps = Omit<
  ComponentProps<typeof TimelinePrimitive.Lane>,
  "style"
> &
  RulerCallbacks & {
    /** Distance between grid lines, in the timeline's units. Leave it out for no lines. */
    gridStep?: number;
    style?: CSSProperties;
  };

/** A line every `gridStep` units, sized from the lane's own unit so it follows the zoom. */
function gridLines(gridStep: number | undefined): CSSProperties | undefined {
  if (!(gridStep && gridStep > 0)) {
    return;
  }
  return {
    backgroundImage:
      "repeating-linear-gradient(to right, var(--timeline-grid-color) 0 1px, transparent 1px 100%)",
    backgroundSize: `calc(var(--timeline-unit) * ${gridStep}) 100%`,
  };
}

function TimelineLane({
  className,
  gridStep,
  onSelectionChange,
  onSelectionCommitted,
  style,
  ...props
}: TimelineLaneProps) {
  const registry = use(TimelineRegistry);
  useEffect(() => {
    const callbacks = { onSelectionChange, onSelectionCommitted };
    registry?.current.rulers.add(callbacks);
    return () => {
      registry?.current.rulers.delete(callbacks);
    };
  }, [onSelectionChange, onSelectionCommitted, registry]);
  return (
    <TimelinePrimitive.Lane
      className={cn(timelineParts["timeline-lane"], className)}
      data-slot="timeline-lane"
      selects={Boolean(onSelectionChange)}
      style={{ ...gridLines(gridStep), ...style }}
      {...props}
    />
  );
}

type TimelineTrackProps = Omit<
  ComponentProps<typeof TimelinePrimitive.Track>,
  "track"
> &
  TrackCallbacks & {
    /** The track's name, in what the timeline reports. Defaults to one of its own. */
    track?: string;
  };

function TimelineTrack({
  className,
  onHeightChange,
  onHeightCommitted,
  track,
  ...props
}: TimelineTrackProps) {
  const own = useId();
  const name = track ?? own;
  const callbacks = useMemo(
    () => ({ onHeightChange, onHeightCommitted }),
    [onHeightChange, onHeightCommitted]
  );
  useRegistered("tracks", name, callbacks);
  return (
    <TrackName value={name}>
      <TimelinePrimitive.Track
        className={className}
        data-slot="timeline-track"
        track={name}
        {...props}
      />
    </TrackName>
  );
}

function TimelineTrackHeader({
  className,
  ...props
}: ComponentProps<typeof TimelinePrimitive.TrackHeader>) {
  return (
    <TimelinePrimitive.TrackHeader
      className={cn(timelineParts["timeline-track-header"], className)}
      data-slot="timeline-track-header"
      {...props}
    />
  );
}

function TimelineTrackResizeHandle({
  className,
  ...props
}: Omit<ComponentProps<typeof TimelinePrimitive.TrackResizeHandle>, "track">) {
  const track = use(TrackName);
  return (
    <TimelinePrimitive.TrackResizeHandle
      className={cn(timelineParts["timeline-track-resize-handle"], className)}
      data-slot="timeline-track-resize-handle"
      track={track}
      {...props}
    />
  );
}

type TimelineMarkProps = Omit<
  ComponentProps<typeof TimelinePrimitive.Mark>,
  "mark"
> &
  MarkCallbacks & {
    /** The mark's name, in what the timeline reports. Defaults to one of its own. */
    mark?: string;
  };

function TimelineMark({
  className,
  mark,
  movable,
  onValueChange,
  onValueCommit,
  ...props
}: TimelineMarkProps) {
  const own = useId();
  const name = mark ?? own;
  const callbacks = useMemo(
    () => ({ onValueChange, onValueCommit }),
    [onValueChange, onValueCommit]
  );
  useRegistered("marks", name, callbacks);
  return (
    <TimelinePrimitive.Mark
      className={cn(timelineParts["timeline-mark"], className)}
      data-slot="timeline-mark"
      mark={name}
      // A mark that is told of its moves can be dragged.
      movable={movable ?? Boolean(onValueChange || onValueCommit)}
      {...props}
    />
  );
}

function TimelinePlayhead({
  className,
  ...props
}: ComponentProps<typeof TimelinePrimitive.Playhead>) {
  return (
    <TimelinePrimitive.Playhead
      className={cn(timelineParts["timeline-playhead"], className)}
      data-slot="timeline-playhead"
      {...props}
    />
  );
}

type TimelineRegionProps = Omit<
  ComponentProps<typeof TimelinePrimitive.Region>,
  "region"
> &
  RegionCallbacks & {
    /** The region's name, in what the timeline reports. Defaults to one of its own. */
    region?: string;
  };

function TimelineRegion({
  children,
  className,
  onValueChange,
  onValueCommit,
  region,
  ...props
}: TimelineRegionProps) {
  const own = useId();
  const name = region ?? own;
  const callbacks = useMemo(
    () => ({ onValueChange, onValueCommit }),
    [onValueChange, onValueCommit]
  );
  useRegistered("ranges", name, callbacks);
  return (
    <RegionName value={name}>
      <TimelinePrimitive.Region
        className={cn(timelineParts["timeline-region"], className)}
        data-slot="timeline-region"
        minDrawnWidth={32}
        region={name}
        {...props}
      >
        {/* Its true length against the ruler, while it is drawn wider to keep its handles apart. */}
        <span
          aria-hidden="true"
          className={timelineParts["timeline-region-extent"]}
          data-slot="timeline-region-extent"
        />
        {children}
      </TimelinePrimitive.Region>
    </RegionName>
  );
}

function TimelineRegionHandle({
  className,
  ...props
}: Omit<ComponentProps<typeof TimelinePrimitive.RegionHandle>, "region">) {
  const region = use(RegionName);
  return (
    <TimelinePrimitive.RegionHandle
      className={cn(timelineParts["timeline-region-handle"], className)}
      data-slot="timeline-region-handle"
      region={region}
      {...props}
    />
  );
}

/** Where a fade being dragged stops: the other fade's start, as a dashed line, under the header like the fade. */
const FADE_LIMIT =
  "pointer-events-none absolute top-(--clip-fade-top) bottom-0 z-30 hidden border-foreground/60 border-l border-dashed";

type TimelineClipProps = Omit<
  ComponentProps<typeof TimelinePrimitive.Clip>,
  "clip"
> &
  ClipCallbacks & {
    /** The clip's name, in what the timeline reports. Defaults to one of its own. */
    clip?: string;
  };

function TimelineClip({
  children,
  className,
  clip,
  onDragOffsetChange,
  onRemove,
  onSelectedChange,
  onValueChange,
  onValueCommit,
  ...props
}: TimelineClipProps) {
  const own = useId();
  const name = clip ?? own;
  const callbacks = useMemo(
    () => ({
      onDragOffsetChange,
      onRemove,
      onSelectedChange,
      onValueChange,
      onValueCommit,
    }),
    [
      onDragOffsetChange,
      onRemove,
      onSelectedChange,
      onValueChange,
      onValueCommit,
    ]
  );
  useRegistered("clips", name, callbacks);
  return (
    <ClipName value={name}>
      <TimelinePrimitive.Clip
        className={cn(timelineParts["timeline-clip"], className)}
        clip={name}
        data-slot="timeline-clip"
        {...props}
      >
        {children}
        <span
          aria-hidden="true"
          className={cn(FADE_LIMIT, "group-data-[fading=in]/clip:block")}
          style={{
            insetInlineStart:
              "calc(var(--clip-unit) * var(--clip-fade-in-max))",
          }}
        />
        <span
          aria-hidden="true"
          className={cn(FADE_LIMIT, "group-data-[fading=out]/clip:block")}
          style={{
            insetInlineEnd: "calc(var(--clip-unit) * var(--clip-fade-out-max))",
          }}
        />
      </TimelinePrimitive.Clip>
    </ClipName>
  );
}

/** The clip's title bar: drag it to move the clip. Put the clip's name in it. */
/** A header's content: what it is given, or what a function of the clip's state makes. */
function titleOf<State>(
  children: ReactNode | ((state: State) => ReactNode),
  state: State
): ReactNode {
  return typeof children === "function" ? children(state) : children;
}

function TimelineClipHeader({
  children,
  className,
  ...props
}: Omit<ComponentProps<typeof TimelinePrimitive.ClipHeader>, "clip">) {
  const clip = use(ClipName);
  return (
    <TimelinePrimitive.ClipHeader
      className={cn(timelineParts["timeline-clip-header"], className)}
      clip={clip}
      data-slot="timeline-clip-header"
      {...props}
    >
      {(state) => (
        <span
          className="min-w-0 truncate will-change-transform"
          style={{ translate: "var(--timeline-clip-shift, 0px) 0" }}
        >
          {titleOf(children, state)}
        </span>
      )}
    </TimelinePrimitive.ClipHeader>
  );
}

function TimelineClipHandle({
  className,
  ...props
}: Omit<ComponentProps<typeof TimelinePrimitive.ClipHandle>, "clip">) {
  const clip = use(ClipName);
  return (
    <TimelinePrimitive.ClipHandle
      className={cn(timelineParts["timeline-clip-handle"], className)}
      clip={clip}
      data-slot="timeline-clip-handle"
      {...props}
    />
  );
}

/**
 * Shades what a fade attenuates, over the clip's content: it starts under the
 * header (`--clip-fade-top`, set on the clip). Its drawing reaches half a pixel
 * up, so the curve's 1px line lies on the header's border line, which is above
 * the drawing and so is not shaded.
 */
function TimelineClipFade({
  className,
  ...props
}: Omit<ComponentProps<typeof TimelinePrimitive.ClipFade>, "clip">) {
  const clip = use(ClipName);
  return (
    <TimelinePrimitive.ClipFade
      className={cn(timelineParts["timeline-clip-fade"], className)}
      clip={clip}
      data-slot="timeline-clip-fade"
      {...props}
    />
  );
}

/** The gain of each fade shape, one stable function per shape: what its menu icon draws. */
const FADE_CURVES = Object.fromEntries(
  FADE_SHAPES.map((item) => [
    item,
    (progress: number) => fadeGain(item, progress),
  ])
) as Record<FadeShape, (progress: number) => number>;

type TimelineClipFadeHandleProps = Omit<
  ComponentProps<typeof TimelinePrimitive.ClipFadeHandle>,
  "clip"
> & {
  /** The fade's curve. With `onShapeChange`, a right-click on the handle lists the curves. */
  shape?: FadeShape;
  onShapeChange?: (shape: FadeShape) => void;
};

function TimelineClipFadeHandle({
  className,
  onShapeChange,
  shape = "linear",
  ...props
}: TimelineClipFadeHandleProps) {
  const clip = use(ClipName);
  const handleShape = useCallback(
    (value: string) => onShapeChange?.(value as FadeShape),
    [onShapeChange]
  );
  const handle = (
    <TimelinePrimitive.ClipFadeHandle
      className={cn(timelineParts["timeline-clip-fade-handle"], className)}
      clip={clip}
      data-slot="timeline-clip-fade-handle"
      {...props}
    />
  );
  if (!onShapeChange) {
    return handle;
  }
  return (
    <Menu>
      <MenuContextTrigger render={handle} />
      <MenuContent className="w-auto min-w-32">
        <MenuRadioGroup onValueChange={handleShape} value={shape}>
          {FADE_SHAPES.map((item) => (
            <MenuRadioItem key={item} value={item}>
              <CurveIcon
                className="size-4 shrink-0 text-muted-foreground"
                from={0}
                max={1}
                min={0}
                shape={FADE_CURVES[item]}
                to={1}
              />
              {FADE_SHAPE_LABELS[item]}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

type TimelineClipFadeCurveProps = Omit<
  ComponentProps<typeof TimelinePrimitive.ClipFadeCurve>,
  "children" | "className" | "clip"
> & {
  className?: string;
};

/**
 * A handle on the middle of a fade's curve: drag it up for a fade that rises
 * quickly then slows, down for one that holds back then rises, as in an
 * arrangement. The arrows do the same from the keyboard. Put it in the clip,
 * only while the fade has a length. The clip reports the new shape through
 * the timeline's `onClipChange`, as a fade's length does.
 */
function TimelineClipFadeCurve({
  className,
  ...props
}: TimelineClipFadeCurveProps) {
  const clip = use(ClipName);
  return (
    <TimelinePrimitive.ClipFadeCurve
      className={cn(FADE_CURVE_CLASS, className)}
      clip={clip}
      data-slot="timeline-clip-fade-curve"
      {...props}
    />
  );
}

/** The ruler's ticks over a lane, in bars and beats or in time at the timeline's tempo: labelled by a step that follows the zoom. */
function TimelineTicks({
  className,
  scale = "bars",
  ...props
}: ComponentProps<typeof TimelinePrimitive.BarTicks> & {
  /** What the ticks count in: bars and beats, or the time at the timeline's tempo. @default "bars" */
  scale?: "bars" | "time";
}) {
  const Ticks =
    scale === "time" ? TimelinePrimitive.TimeTicks : TimelinePrimitive.BarTicks;
  return (
    <Ticks
      className={cn(timelineParts["timeline-ticks"], className)}
      data-slot="timeline-ticks"
      {...props}
    />
  );
}

/** Where the window is in the whole timeline, the waveform's: drag the thumb, press off it to bring the window there; its thumb is hidden while everything is shown. */
function TimelineScrollbar({
  className,
  ...props
}: ComponentProps<typeof TimelinePrimitive.Scrollbar>) {
  return (
    <TimelinePrimitive.Scrollbar
      aria-label="Scroll"
      className={cn(timelineParts["timeline-scrollbar"], className)}
      data-slot="timeline-scrollbar"
      {...props}
    >
      <TimelinePrimitive.ScrollThumb
        className={timelineParts["timeline-scroll-thumb"]}
        data-slot="timeline-scroll-thumb"
      />
    </TimelinePrimitive.Scrollbar>
  );
}

/** How much of the tracks is seen, beside them: drag the thumb, press off it to bring the tracks there; hidden while they all fit. */
function TimelineTrackScrollbar({
  className,
  ...props
}: ComponentProps<typeof TimelinePrimitive.TrackScrollbar>) {
  return (
    <TimelinePrimitive.TrackScrollbar
      className={cn(timelineParts["timeline-track-scrollbar"], className)}
      data-slot="timeline-track-scrollbar"
      {...props}
    />
  );
}

export {
  Timeline,
  TimelineClip,
  TimelineClipFade,
  TimelineClipFadeCurve,
  TimelineClipFadeHandle,
  TimelineClipHandle,
  TimelineClipHeader,
  TimelineLane,
  TimelineMark,
  TimelinePlayhead,
  TimelineRegion,
  TimelineRegionHandle,
  TimelineRuler,
  TimelineScrollbar,
  TimelineTicks,
  TimelineTrack,
  TimelineTrackHeader,
  TimelineTrackResizeHandle,
  TimelineTrackScrollbar,
  TimelineViewport,
};
