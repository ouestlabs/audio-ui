import { CurveIcon } from "@audio-ui/icons/react";
import {
  type ComponentProps,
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
  FADE_SHAPES,
  type FadeShape,
  fadeGain,
} from "@/components/audio-ui/timeline/core/clip";
import {
  FADE_CURVE_CLASS,
  FADE_HANDLE_CLASS,
  FADE_SHAPE_LABELS,
} from "@/components/audio-ui/timeline/core/fade-curve";
import { Timeline as TimelinePrimitive } from "@/components/audio-ui/timeline/react";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { cn } from "@/lib/utils";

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
function noop() {
  /* nothing to stop */
}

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
          className={cn(
            "[--timeline-grid-color:color-mix(in_oklab,var(--border)_70%,transparent)] [--timeline-grid-accent-color:color-mix(in_oklab,var(--foreground)_16%,transparent)] flex w-full min-w-0 flex-col data-disabled:opacity-50",
            className
          )}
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
        "bg-background relative min-h-0 min-w-0 overscroll-x-contain",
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
      className={cn(
        "h-7 border-b bg-background text-muted-foreground text-xs has-focus-visible:bg-muted shrink-0 cursor-pointer touch-none select-none",
        "data-disabled:pointer-events-none",
        className
      )}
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
      className={cn("h-14 border-b bg-muted/30", className)}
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
      className={cn(
        "w-44 border-e bg-background text-sm data-[selected]:bg-muted hover:[--timeline-track-header-z:30] focus-within:[--timeline-track-header-z:30]",
        className
      )}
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
      className={cn(
        "-bottom-px inset-x-0 z-10 h-0.5 cursor-row-resize bg-primary/0 hover:bg-primary/40 has-focus-visible:bg-primary/60 data-[resizing]:bg-primary/60 absolute touch-none outline-none before:absolute before:inset-x-0 before:-top-2 before:bottom-0 before:content-['']",
        className
      )}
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
      className={cn(
        "border-s ps-1.5 tabular-nums pointer-events-none inset-y-0 flex items-center data-dragging:z-10",
        className
      )}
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
      className={cn("bg-primary pointer-events-none inset-y-0 w-px", className)}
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
        className={cn(
          "bg-primary/25 ring-inset hover:bg-primary/35 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 @container/region inset-y-0 cursor-grab touch-none data-dragging:cursor-grabbing data-disabled:cursor-not-allowed",
          className
        )}
        data-slot="timeline-region"
        minDrawnWidth={32}
        region={name}
        {...props}
      >
        {/* Its true length against the ruler, while it is drawn wider to keep its handles apart. */}
        <span
          aria-hidden="true"
          className="bg-primary pointer-events-none absolute start-0 bottom-0 h-0.5 w-[calc(var(--timeline-unit)*var(--timeline-length))] @min-[4rem]/range:hidden"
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
      className={cn(
        "bg-primary/60 transition-colors hover:bg-primary has-focus-visible:bg-primary active:bg-primary motion-reduce:transition-none absolute inset-y-0 z-15 w-0.5 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0",
        // Over a marker's label at the same place (z-10), under the sticky track headers (z-20).
        // Punch in and out are the loop's edges: the edge that punches is the recording colour, and wider.
        "in-data-punch-in:data-[edge=start]:w-1 in-data-punch-in:data-[edge=start]:bg-destructive in-data-punch-out:data-[edge=end]:w-1 in-data-punch-out:data-[edge=end]:bg-destructive",
        // The room to aim at grows away from the other handle, never over it.
        "after:absolute after:inset-y-0 data-[edge=end]:after:-right-1.5 data-[edge=end]:after:left-0 data-[edge=start]:after:right-0 data-[edge=start]:after:-left-1.5 pointer-coarse:data-[edge=end]:after:-right-3 pointer-coarse:data-[edge=start]:after:-left-3",
        className
      )}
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
        className={cn(
          "overflow-hidden bg-primary/25 data-[selected]:bg-primary/40 after:pointer-events-none after:absolute after:inset-0 after:z-40 after:ring-1 after:ring-primary/60 after:ring-inset data-[selected]:after:ring-2 data-[selected]:after:ring-primary has-focus-visible:after:ring-2 has-focus-visible:after:ring-ring group/clip isolate inset-y-0 touch-none [--clip-fade-top:1.25rem] data-dragging:z-10 data-disabled:cursor-not-allowed",
          className
        )}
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
      className={cn(
        "bg-primary/30 data-[selected]:bg-primary/50 relative z-10 flex h-5 cursor-grab border-primary/60 border-b items-center truncate px-2 text-xs data-dragging:cursor-grabbing data-disabled:cursor-not-allowed",
        className
      )}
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
      className={cn(
        "bg-primary/0 hover:bg-primary/60 has-focus-visible:bg-primary absolute inset-y-0 z-10 w-2 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0",
        "after:absolute after:-inset-x-1.5 after:inset-y-0 pointer-coarse:after:-inset-x-3",
        className
      )}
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
      className={cn(
        "text-primary/60 [--clip-fade-shade:color-mix(in_oklab,var(--background)_55%,transparent)] overflow-visible [&_path]:[stroke-linecap:round] [&_path]:[stroke-width:1px] !top-[calc(var(--clip-fade-top)-0.5px)] !h-[calc(100%-var(--clip-fade-top)+0.5px)]",
        className
      )}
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
      className={cn(FADE_HANDLE_CLASS, className)}
      clip={clip}
      data-slot="timeline-clip-fade-handle"
      {...props}
    />
  );
  if (!onShapeChange) {
    return handle;
  }
  return (
    <ContextMenu>
      <ContextMenuTrigger render={handle} />
      <ContextMenuContent className="w-auto min-w-32">
        <ContextMenuRadioGroup onValueChange={handleShape} value={shape}>
          {FADE_SHAPES.map((item) => (
            <ContextMenuRadioItem key={item} value={item}>
              <CurveIcon
                className="size-4 shrink-0 text-muted-foreground"
                from={0}
                max={1}
                min={0}
                shape={FADE_CURVES[item]}
                to={1}
              />
              {FADE_SHAPE_LABELS[item]}
            </ContextMenuRadioItem>
          ))}
        </ContextMenuRadioGroup>
      </ContextMenuContent>
    </ContextMenu>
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
      className={cn(
        "select-none text-[0.625rem] text-muted-foreground tabular-nums *:top-auto *:bottom-0 *:h-1 *:border-s *:border-foreground/30 *:whitespace-nowrap [&>[data-major]]:h-full [&>[data-major]]:ps-1 [&>[data-major]]:leading-5",
        className
      )}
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
      className={cn(
        "h-2 w-full shrink-0 cursor-pointer border-y bg-muted data-whole:cursor-default has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
        className
      )}
      data-slot="timeline-scrollbar"
      {...props}
    >
      <TimelinePrimitive.ScrollThumb
        className="inset-y-0 min-w-2 bg-foreground/25 hover:bg-foreground/40 in-data-whole:invisible"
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
      className={cn(
        "w-2 shrink-0 cursor-pointer border-s bg-muted [&>[data-slot=timeline-track-scroll-thumb]]:min-h-2 [&>[data-slot=timeline-track-scroll-thumb]]:bg-foreground/25 [&>[data-slot=timeline-track-scroll-thumb]]:hover:bg-foreground/40 [&[hidden]]:hidden",
        className
      )}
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
