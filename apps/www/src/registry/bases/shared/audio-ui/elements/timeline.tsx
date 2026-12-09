import { CurveIcon } from "@audio-ui/icons/react";
import {
  type ComponentProps,
  type CSSProperties,
  createContext,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
  use,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { selectProps } from "@/components/audio-ui/menu-select";
import { IconPlaceholder } from "@/components/icon-placeholder";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { dbToGain, gainToDb } from "@/engine/analysis";
import { Fader } from "@/registry/bases/shared/audio-ui/elements/fader";
import { Knob } from "@/registry/bases/shared/audio-ui/elements/knob";
import { Led } from "@/registry/bases/shared/audio-ui/elements/led";
import { cn } from "@/registry/lib/utils";
import {
  FADE_SHAPES,
  type FadeShape,
  fadeGain,
} from "@/registry/primitives/timeline/clip";
import { Timeline as TimelinePrimitive } from "@/registry/primitives/timeline/react";

/** A track's color: an index into the colors the timeline offers, or a color of the user's own as a CSS hex such as `#3e63dd`. */
export type TrackColor = number | string;

/** A track's mix as its header shows it: its color, its gain and pan, and its switches. */
export interface Mix {
  /** An index into the colors a track can take, or a color of the user's own as a CSS hex. */
  color: TrackColor;
  gain: number;
  muted: boolean;
  /** From -1 (left) to 1 (right). */
  pan: number;
  soloed: boolean;
}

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
  regions: Map<string, RegionCallbacks>;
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
function useRegistered<Kind extends "clips" | "marks" | "regions" | "tracks">(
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
    regions: new Map(),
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
        registry.current.regions
          .get(details.region)
          ?.onValueChange?.(value, details);
        onRegionChange?.(value, details);
      },
      onRegionCommitted: (value, details) => {
        registry.current.regions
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
            "cn-timeline flex w-full min-w-0 flex-col data-disabled:opacity-50",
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
  return (
    <TimelinePrimitive.Viewport
      className={cn(
        "cn-timeline-viewport relative min-h-0 min-w-0 overscroll-x-contain",
        scrollbar === "hidden" &&
          "scrollbar-none [&::-webkit-scrollbar]:hidden",
        className
      )}
      data-slot="timeline-viewport"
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
        "cn-timeline-ruler shrink-0 cursor-pointer touch-none select-none",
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
      className={cn("cn-timeline-lane", className)}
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
        "cn-timeline-track-header hover:[--timeline-track-header-z:30] focus-within:[--timeline-track-header-z:30]",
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
        "cn-timeline-track-resize-handle absolute touch-none outline-none before:absolute before:inset-x-0 before:-top-2 before:bottom-0 before:content-['']",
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
        "cn-timeline-mark pointer-events-none inset-y-0 flex items-center data-dragging:z-10",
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
      className={cn(
        "cn-timeline-playhead pointer-events-none inset-y-0 w-px",
        className
      )}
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
  useRegistered("regions", name, callbacks);
  return (
    <RegionName value={name}>
      <TimelinePrimitive.Region
        className={cn(
          "cn-timeline-region @container/region inset-y-0 cursor-grab touch-none data-dragging:cursor-grabbing data-disabled:cursor-not-allowed",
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
          className="cn-timeline-region-extent pointer-events-none absolute start-0 bottom-0 h-0.5 w-[calc(var(--timeline-unit)*var(--timeline-length))] @min-[4rem]/region:hidden"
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
        // Over a marker's label at the same place (z-10), under the sticky track headers (z-20). The edge that punches in or out is wider.
        "cn-timeline-region-handle absolute inset-y-0 z-15 w-0.5 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0 in-data-punch-in:data-[edge=start]:w-1 in-data-punch-out:data-[edge=end]:w-1",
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

/** A track header's switch: as small as its other buttons, a letter or a light in it. */
const TRACK_SWITCH = "h-6 min-w-6 px-0";

/**
 * What a pressed Solo and Mute look like, wherever a track's switches are: a
 * tint each, read at a glance across many tracks, the letter as it is. A theme
 * sets `--solo` and `--mute`; without them, a blue and an amber.
 */
export const SWITCH_TONES = {
  mute: "aria-pressed:border-[color-mix(in_oklab,var(--mute,oklch(0.8_0.16_75))_55%,transparent)] aria-pressed:bg-[color-mix(in_oklab,var(--mute,oklch(0.8_0.16_75))_22%,transparent)]",
  solo: "aria-pressed:border-[color-mix(in_oklab,var(--solo,oklch(0.6_0.19_255))_55%,transparent)] aria-pressed:bg-[color-mix(in_oklab,var(--solo,oklch(0.6_0.19_255))_22%,transparent)]",
} as const;

/** Which of a track's switches are on, as its toggle group holds them. */
function switchesOn(mix: Pick<Mix, "muted" | "soloed">, armed?: boolean) {
  return [
    ...(mix.soloed ? ["solo"] : []),
    ...(mix.muted ? ["mute"] : []),
    ...(armed ? ["arm"] : []),
  ];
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
          // Its outline is drawn over what it holds (a waveform, notes), from a layer of its own.
          "cn-timeline-clip group/clip isolate inset-y-0 touch-none [--clip-fade-top:1.25rem] after:pointer-events-none after:absolute after:inset-0 after:z-40 after:rounded-[inherit] data-carried:z-10 data-dragging:z-10 data-disabled:cursor-not-allowed",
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

/** A header's content: what it is given, or what a function of the clip's state makes. */
function titleOf<State>(
  children: ReactNode | ((state: State) => ReactNode),
  state: State
): ReactNode {
  return typeof children === "function" ? children(state) : children;
}

/** The clip's title bar: drag it to move the clip. Put the clip's name in it: it stays in view while the clip scrolls out, as far as the clip goes. */
function TimelineClipHeader({
  children,
  className,
  ...props
}: Omit<ComponentProps<typeof TimelinePrimitive.ClipHeader>, "clip">) {
  const clip = use(ClipName);
  return (
    <TimelinePrimitive.ClipHeader
      className={cn(
        "cn-timeline-clip-header relative z-10 flex h-5 cursor-grab items-center overflow-clip px-2 text-xs data-dragging:cursor-grabbing data-disabled:cursor-not-allowed",
        className
      )}
      clip={clip}
      data-slot="timeline-clip-header"
      {...props}
    >
      {(state) => (
        <span
          // Past the track headers, as wide as `--timeline-header-width`.
          className="sticky left-2 min-w-0 truncate [[data-slot=timeline-track-header]~*_&]:left-[calc(var(--timeline-header-width,11rem)+0.5rem)]"
          data-slot="timeline-clip-title"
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
        "cn-timeline-clip-handle absolute inset-y-0 z-10 w-2 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0",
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
        "cn-timeline-clip-fade !top-[calc(var(--clip-fade-top)-0.5px)] !h-[calc(100%-var(--clip-fade-top)+0.5px)] overflow-visible [&_path]:[stroke-linecap:round] [&_path]:[stroke-width:1px]",
        className
      )}
      clip={clip}
      data-slot="timeline-clip-fade"
      {...props}
    />
  );
}

const FADE_SHAPE_LABELS: Record<FadeShape, string> = {
  fast: "Fast",
  linear: "Linear",
  slow: "Slow",
  smooth: "Smooth",
};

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
      className={cn(
        // A flat square at the clip's top corner with the fade's curve drawn in it: dragged for its length, clicked for the next curve.
        "cn-timeline-clip-fade-handle top-(--clip-fade-top) z-20 size-4 cursor-ew-resize outline-none after:absolute after:-inset-0.5 pointer-coarse:after:-inset-2 [&>svg]:size-full",
        className
      )}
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
        "cn-timeline-ticks select-none tabular-nums *:top-auto *:bottom-0 *:h-1 *:border-s *:whitespace-nowrap [&>[data-major]]:h-full [&>[data-major]]:ps-1 [&>[data-major]]:leading-5",
        className
      )}
      data-slot="timeline-ticks"
      {...props}
    />
  );
}

/** Where the window is in the whole timeline: drag the thumb, press off it to bring the window there; its thumb is hidden while everything is shown. */
function TimelineScrollbar({
  className,
  ...props
}: ComponentProps<typeof TimelinePrimitive.Scrollbar>) {
  return (
    <TimelinePrimitive.Scrollbar
      aria-label="Scroll"
      className={cn(
        "cn-timeline-scrollbar w-full shrink-0 cursor-pointer data-whole:cursor-default",
        className
      )}
      data-slot="timeline-scrollbar"
      {...props}
    >
      <TimelinePrimitive.ScrollThumb
        className="cn-timeline-scroll-thumb inset-y-0 min-w-2 in-data-whole:invisible"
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
        "cn-timeline-track-scrollbar shrink-0 cursor-pointer [&[hidden]]:hidden [&>[data-slot=timeline-track-scroll-thumb]]:min-h-2",
        className
      )}
      data-slot="timeline-track-scrollbar"
      {...props}
    />
  );
}

const selectText = (element: HTMLInputElement | null) => element?.select();

/** A track's volume, in dB as a mixer's channel has it: at the bottom, silence. */
const TRACK_MIN_DB = -60;
const TRACK_MAX_DB = 6;
const gainOfDb = (db: number) => (db <= TRACK_MIN_DB ? 0 : dbToGain(db));
const formatGainDb = (db: number) =>
  db <= TRACK_MIN_DB ? "-inf dB" : `${db.toFixed(1)} dB`;

/** A track is never shorter than its full header needs: to go smaller, fold it. */
export const MIN_TRACK_HEIGHT = 79;
/** Below this a track is a strip: the full header (name, solo, mute, gain, pan) needs this much room, so a shorter track keeps the name, solo and mute and drops the rest. */
export const COMPACT_TRACK_HEIGHT = 79;
export const MAX_TRACK_HEIGHT = 320;
export const TRACK_HEIGHT_STEP = 8;

/**
 * The colors a track can take: the theme's chart tokens, written out for the
 * stylesheet to find. A project whose theme has none gets the design system's
 * own, so its tracks keep apart.
 */
export const TRACK_COLORS = [
  {
    dot: "bg-[var(--chart-1,oklch(0.87_0_0))]",
    clip: "[--primary:var(--chart-1,oklch(0.87_0_0))]",
    edge: "border-s-[var(--chart-1,oklch(0.87_0_0))]",
    name: "Color 1",
  },
  {
    dot: "bg-[var(--chart-2,oklch(0.556_0_0))]",
    clip: "[--primary:var(--chart-2,oklch(0.556_0_0))]",
    edge: "border-s-[var(--chart-2,oklch(0.556_0_0))]",
    name: "Color 2",
  },
  {
    dot: "bg-[var(--chart-3,oklch(0.439_0_0))]",
    clip: "[--primary:var(--chart-3,oklch(0.439_0_0))]",
    edge: "border-s-[var(--chart-3,oklch(0.439_0_0))]",
    name: "Color 3",
  },
  {
    dot: "bg-[var(--chart-4,oklch(0.371_0_0))]",
    clip: "[--primary:var(--chart-4,oklch(0.371_0_0))]",
    edge: "border-s-[var(--chart-4,oklch(0.371_0_0))]",
    name: "Color 4",
  },
  {
    dot: "bg-[var(--chart-5,oklch(0.269_0_0))]",
    clip: "[--primary:var(--chart-5,oklch(0.269_0_0))]",
    edge: "border-s-[var(--chart-5,oklch(0.269_0_0))]",
    name: "Color 5",
  },
] as const;

/** The pieces that paint one color of a track: classes for its header edge, its clips and its dots, and the style that carries a color of the user's own. */
interface TrackSwatch {
  clip?: string;
  dot?: string;
  edge?: string;
  style?: CSSProperties;
}

/**
 * How a track's color paints. An index takes the palette's classes; a CSS
 * color of the user's own paints through `--track-color`, which `style`
 * sets, so a header, its clips and its dots all follow it.
 */
export function trackSwatch(color: TrackColor): TrackSwatch {
  if (typeof color === "string") {
    return {
      clip: "[--primary:var(--track-color)]",
      dot: "bg-(--track-color)",
      edge: "border-s-(--track-color)",
      style: { "--track-color": color } as CSSProperties,
    };
  }
  return TRACK_COLORS[color] ?? {};
}

const formatPan = (pan: number) => {
  const amount = Math.round(Math.abs(pan) * 100);
  if (amount === 0) {
    return "C";
  }
  return `${pan < 0 ? "L" : "R"}${amount}`;
};

/** A pan typed as the readout prints it, `C`, `L20` or `R20`, or as a signed percentage, `-20`. */
const PAN_TEXT = /^\s*(?:(c)|([lr])?\s*(-?\d+(?:[.,]\d+)?)\s*%?)\s*$/i;

const parsePan = (text: string) => {
  const match = PAN_TEXT.exec(text);
  if (!match) {
    return;
  }
  if (match[1]) {
    return 0;
  }
  const percent = Number.parseFloat((match[3] ?? "").replace(",", ".")) / 100;
  return match[2]?.toLowerCase() === "l" ? -percent : percent;
};

type TrackAction = (trackId: string) => void;

/** An entry of a track's menu, there only when it is given its action. */
function TimelineTrackMenuItem({
  action,
  children,
  confirm,
  trackId,
  variant,
}: {
  action?: TrackAction;
  children: ReactNode;
  confirm?: string;
  trackId: string;
  variant?: "destructive";
}) {
  const select = useCallback(() => action?.(trackId), [action, trackId]);
  return action ? (
    <ContextMenuItem
      data-agent-confirm={confirm}
      {...selectProps(select)}
      variant={variant}
    >
      {children}
    </ContextMenuItem>
  ) : null;
}

/** A color of the palette, in a track's menu. */
function TimelineColorItem({
  index,
  onColor,
  swatch,
}: {
  index: number;
  onColor: (color: number) => void;
  swatch: (typeof TRACK_COLORS)[number];
}) {
  const select = useCallback(() => onColor(index), [index, onColor]);
  return (
    <ContextMenuItem data-color={index} {...selectProps(select)}>
      <span
        aria-hidden="true"
        className={cn("size-2.5 rounded-full", swatch.dot)}
      />
      {swatch.name}
    </ContextMenuItem>
  );
}

/** A track's context menu: an entry for each action it is given, then the colors. */
function TimelineTrackMenu({
  folded,
  name,
  onColor,
  onCustomColor,
  onDuplicate,
  onFold,
  onGroup,
  onInsert,
  onRemove,
  onRename,
  onUngroup,
  trackId,
}: {
  folded?: boolean;
  name: string;
  onColor: (color: number) => void;
  onCustomColor: () => void;
  onDuplicate?: TrackAction;
  onFold?: TrackAction;
  onGroup?: TrackAction;
  onInsert?: TrackAction;
  onRemove?: TrackAction;
  onRename?: () => void;
  onUngroup?: TrackAction;
  trackId: string;
}) {
  return (
    <ContextMenuContent className="w-auto min-w-36">
      {onRename ? (
        <ContextMenuItem {...selectProps(onRename)}>Rename</ContextMenuItem>
      ) : null}
      <TimelineTrackMenuItem action={onDuplicate} trackId={trackId}>
        Duplicate
      </TimelineTrackMenuItem>
      <TimelineTrackMenuItem action={onFold} trackId={trackId}>
        {folded ? "Unfold" : "Fold"}
      </TimelineTrackMenuItem>
      <TimelineTrackMenuItem action={onGroup} trackId={trackId}>
        Group
      </TimelineTrackMenuItem>
      <TimelineTrackMenuItem action={onUngroup} trackId={trackId}>
        Ungroup
      </TimelineTrackMenuItem>
      {onRemove ? <ContextMenuSeparator /> : null}
      <TimelineTrackMenuItem
        action={onRemove}
        confirm={`Deletes the track ${name} and its clips`}
        trackId={trackId}
        variant="destructive"
      >
        Delete
      </TimelineTrackMenuItem>
      {onInsert ? <ContextMenuSeparator /> : null}
      <TimelineTrackMenuItem action={onInsert} trackId={trackId}>
        Insert track
      </TimelineTrackMenuItem>
      <ContextMenuSeparator />
      {/* The palette in a submenu of its own: the menu itself is the track's actions. */}
      <ContextMenuSub>
        <ContextMenuSubTrigger>Color</ContextMenuSubTrigger>
        <ContextMenuSubContent className="w-auto min-w-36">
          {TRACK_COLORS.map((swatch, index) => (
            <TimelineColorItem
              index={index}
              key={swatch.name}
              onColor={onColor}
              swatch={swatch}
            />
          ))}
          <ContextMenuItem {...selectProps(onCustomColor)}>
            <span aria-hidden="true" className="size-2.5 rounded-full border" />
            Custom…
          </ContextMenuItem>
        </ContextMenuSubContent>
      </ContextMenuSub>
    </ContextMenuContent>
  );
}

/**
 * What a track's header holds: its name, which selects the track (its content
 * is where the cursor goes), solo, mute and gain. The lower edge resizes it.
 */
function TimelineTrackControls({
  armed,
  children,
  compact,
  folded,
  mix,
  output = true,
  name,
  onMix,
  onMixCommit,
  onArm,
  onDuplicate,
  onGroup,
  onInsert,
  onRemove,
  onRename,
  onSelect,
  onToggleFold,
  onUngroup,
  meter,
  mixControls = true,
  selected,
  switches = true,
  trackId,
}: {
  /** Whether the track is armed to record. */
  armed?: boolean;
  /** Gives the header an Arm button. `exclusive` is false when Cmd or Ctrl is held: the other tracks stay armed (REC-001). */
  onArm?: (trackId: string, exclusive: boolean) => void;
  /** More rows under the mix, such as the automation's parameter chooser. A short track leaves them out. */
  children?: ReactNode;
  /** A level meter drawn down the header's right edge, such as a vertical `Meter` sized to fill it. */
  meter?: ReactNode;
  /** Whether the track is short: one row, with no gain. */
  compact: boolean;
  /** Whether the track has an output. One without, such as a MIDI track with no instrument, has no gain or pan to set. Defaults to `true`. */
  output?: boolean;
  /** Whether the header has its gain and pan. Leave them to a mixer with `false`: the header keeps its name, solo, mute and arm. Defaults to `true`. */
  mixControls?: boolean;
  /** Whether the track is folded to a strip: the caret opens it. */
  folded?: boolean;
  /** Gives the header a caret that folds the track. */
  onToggleFold?: (trackId: string) => void;
  mix: Mix;
  name: string;
  onMix: (trackId: string, patch: Partial<Mix>) => void;
  /** Called when a drag of the gain or the pan ends, to close it as one undo step. */
  onMixCommit?: (trackId: string) => void;
  /** Gives the menu a "Duplicate" entry. */
  onDuplicate?: (trackId: string) => void;
  /** Gives the menu a "Group" entry: the track, with the tracks picked, into a new group. */
  onGroup?: (trackId: string) => void;
  /** Gives the menu an "Insert track" entry: a new track after this one. */
  onInsert?: (trackId: string) => void;
  /** Gives the menu an "Ungroup" entry, for a group track: its tracks out of it, and the group removed. */
  onUngroup?: (trackId: string) => void;
  /** Lets the name be edited in place: a double-click, or "Rename" in the menu. */
  onRename?: (trackId: string, name: string) => void;
  /** Gives the menu a "Delete track" entry. Leave it out for tracks that cannot be removed. */
  onRemove?: (trackId: string) => void;
  /** `additive` when Shift, Cmd or Ctrl is held: add the track to the tracks picked. */
  onSelect: (trackId: string, additive: boolean) => void;
  selected: boolean;
  /** Whether the header has its solo and mute. The main track has neither: everything plays through it. Defaults to `true`. */
  switches?: boolean;
  trackId: string;
}) {
  const handleMute = useCallback(
    () => onMix(trackId, { muted: !mix.muted }),
    [mix.muted, onMix, trackId]
  );
  const handleSolo = useCallback(
    () => onMix(trackId, { soloed: !mix.soloed }),
    [mix.soloed, onMix, trackId]
  );
  const handleArm = useCallback(
    (event: MouseEvent<HTMLButtonElement>) =>
      onArm?.(trackId, !(event.metaKey || event.ctrlKey)),
    [onArm, trackId]
  );
  const handleGain = useCallback(
    (value: number | readonly number[]) =>
      onMix(trackId, {
        gain: gainOfDb(Array.isArray(value) ? value[0] : value),
      }),
    [onMix, trackId]
  );
  const handlePan = useCallback(
    (value: number | readonly number[]) =>
      onMix(trackId, { pan: Array.isArray(value) ? value[0] : Number(value) }),
    [onMix, trackId]
  );
  const handleMixCommit = useCallback(
    () => onMixCommit?.(trackId),
    [onMixCommit, trackId]
  );
  const handleColor = useCallback(
    (color: number) => onMix(trackId, { color }),
    [onMix, trackId]
  );
  const picker = useRef<HTMLInputElement>(null);
  const customColor = typeof mix.color === "string" ? mix.color : "#3e63dd";
  const openPicker = useCallback(() => {
    if (picker.current) {
      picker.current.value = customColor;
      picker.current.showPicker();
    }
  }, [customColor]);
  // The picker's change fires once it is closed with a color, not along its drag: one edit, one undo.
  useEffect(() => {
    const input = picker.current;
    const pick = () => input && onMix(trackId, { color: input.value });
    input?.addEventListener("change", pick);
    return () => input?.removeEventListener("change", pick);
  }, [onMix, trackId]);
  const swatch = trackSwatch(mix.color);
  const [renaming, setRenaming] = useState(false);
  const startRenaming = useCallback(() => setRenaming(true), []);
  // The menu hands focus back as it closes, which would end the edit: open the field after it.
  const renameWhenClosed = useRef(false);
  const handleMenuClosed = useCallback((open: boolean) => {
    if (!open && renameWhenClosed.current) {
      renameWhenClosed.current = false;
      setRenaming(true);
    }
  }, []);
  const handleRenameItem = useCallback(() => {
    renameWhenClosed.current = true;
  }, []);
  const handleNameKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      event.stopPropagation();
      if (event.key === "Enter") {
        onRename?.(trackId, event.currentTarget.value);
        setRenaming(false);
      } else if (event.key === "Escape") {
        setRenaming(false);
      }
    },
    [onRename, trackId]
  );
  const handleNameBlur = useCallback(
    (event: FocusEvent<HTMLInputElement>) => {
      onRename?.(trackId, event.currentTarget.value);
      setRenaming(false);
    },
    [onRename, trackId]
  );
  const handleFold = useCallback(
    () => onToggleFold?.(trackId),
    [onToggleFold, trackId]
  );
  const handleClick = useCallback(
    (event: MouseEvent<HTMLElement>) =>
      onSelect(trackId, event.shiftKey || event.metaKey || event.ctrlKey),
    [onSelect, trackId]
  );
  // The whole header picks the track, but not through a control that has its own job.
  const handleHeaderClick = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const target = event.target as Element;
      if (
        !target.closest(
          "button, input, [data-slot^=fader], [data-slot=knob], [data-slot=timeline-track-resize-handle]"
        )
      ) {
        handleClick(event);
      }
    },
    [handleClick]
  );
  return (
    <ContextMenu onOpenChangeComplete={handleMenuClosed}>
      <ContextMenuTrigger
        render={
          // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: a larger target for the name button, which carries the keyboard and the accessible name
          <div
            className={cn(
              "@container/header relative flex w-full cursor-default flex-col justify-center border-s-4",
              // A strip is as tall as its buttons plus an equal margin all round, so they sit concentric with its corners.
              compact ? "ps-4 pe-4 py-0" : "gap-1.5 ps-4 pe-5 py-2.5",
              swatch.edge
            )}
            onClick={handleHeaderClick}
            style={swatch.style}
          />
        }
      >
        <input
          aria-label={`${name} custom color`}
          className="sr-only"
          defaultValue={customColor}
          ref={picker}
          tabIndex={-1}
          type="color"
        />
        <div className="flex items-center gap-1">
          {onToggleFold ? (
            <Button
              aria-expanded={!folded}
              aria-label={`${folded ? "Unfold" : "Fold"} ${name}`}
              onClick={handleFold}
              size="icon-xs"
              variant="ghost"
            >
              <IconPlaceholder
                className={cn(!folded && "rotate-90")}
                hugeicons="ArrowRight01Icon"
                lucide="ChevronRightIcon"
                phosphor="CaretRightIcon"
                remixicon="RiArrowRightSLine"
                tabler="IconChevronRight"
              />
            </Button>
          ) : null}
          {renaming ? (
            <input
              aria-label="Track name"
              autoFocus
              className="min-w-0 flex-1 bg-transparent font-medium outline-none"
              defaultValue={name}
              onBlur={handleNameBlur}
              onKeyDown={handleNameKeyDown}
              ref={selectText}
            />
          ) : (
            <button
              aria-pressed={selected}
              className={cn(
                "min-w-0 flex-1 truncate text-left font-medium outline-none hover:underline focus-visible:underline",
                compact && "ps-1.5"
              )}
              onClick={handleClick}
              onDoubleClick={onRename ? startRenaming : undefined}
              type="button"
            >
              {name}
            </button>
          )}
          {/* Its switches, one stop of Tab and the arrows between them: each holds its state, pressed or not. */}
          {switches ? (
            <ToggleGroup
              aria-label={`${name} switches`}
              multiple
              size="sm"
              spacing={1}
              value={switchesOn(mix, armed)}
            >
              <ToggleGroupItem
                aria-label={`Solo ${name}`}
                className={cn(TRACK_SWITCH, SWITCH_TONES.solo)}
                onClick={handleSolo}
                value="solo"
              >
                S
              </ToggleGroupItem>
              <ToggleGroupItem
                aria-label={`Mute ${name}`}
                className={cn(TRACK_SWITCH, SWITCH_TONES.mute)}
                onClick={handleMute}
                value="mute"
              >
                M
              </ToggleGroupItem>
              {onArm ? (
                <ToggleGroupItem
                  aria-label={`Arm ${name}`}
                  className={TRACK_SWITCH}
                  onClick={handleArm}
                  value="arm"
                >
                  {/* A light, as on a console: lit red while the track is armed, a dim dot when not. */}
                  <span aria-hidden="true" className="contents">
                    <Led label="Armed" on={Boolean(armed)} tone="destructive" />
                  </span>
                </ToggleGroupItem>
              ) : null}
            </ToggleGroup>
          ) : null}
        </div>
        {compact || !(output && mixControls) ? null : (
          <div className="flex h-7 items-center gap-6 pe-1">
            <Fader
              aria-label={`${name} gain`}
              className="ms-2.5 min-w-0 flex-1 **:data-[orientation=horizontal]:min-w-0 **:data-[slot=fader-value]:top-full **:data-[slot=fader-value]:bottom-auto **:data-[slot=fader-value]:mt-1 **:data-[slot=fader-value]:mb-0"
              editableValue
              formatValue={formatGainDb}
              max={TRACK_MAX_DB}
              min={TRACK_MIN_DB}
              onValueChange={handleGain}
              onValueCommit={handleMixCommit}
              orientation="horizontal"
              size="sm"
              step={0.5}
              thumbMarks={false}
              value={Math.max(TRACK_MIN_DB, gainToDb(mix.gain))}
              valueLabel="auto"
            />
            <Knob
              anchor={0}
              aria-label={`${name} pan`}
              className="mb-0 size-7 shrink-0"
              editableValue
              formatValue={formatPan}
              max={1}
              min={-1}
              onValueChange={handlePan}
              onValueCommit={handleMixCommit}
              parse={parsePan}
              size="sm"
              step={0.01}
              value={mix.pan}
            />
          </div>
        )}
        {compact ? null : <div className="contents">{children}</div>}
        {meter ? (
          <div className="pointer-events-none absolute inset-y-1.5 end-1.5 w-2">
            {meter}
          </div>
        ) : null}
        <TimelineTrackResizeHandle aria-label={`${name} height`} />
      </ContextMenuTrigger>
      <TimelineTrackMenu
        folded={folded}
        name={name}
        onColor={handleColor}
        onCustomColor={openPicker}
        onDuplicate={onDuplicate}
        onFold={onToggleFold}
        onGroup={onGroup}
        onInsert={onInsert}
        onRemove={onRemove}
        onRename={onRename ? handleRenameItem : undefined}
        onUngroup={onUngroup}
        trackId={trackId}
      />
    </ContextMenu>
  );
}

/** The menu items of the grid, for a context menu or a dropdown menu. */
type GridMenuKit = {
  RadioGroup: typeof ContextMenuRadioGroup;
  RadioItem: typeof ContextMenuRadioItem;
  CheckboxItem: typeof ContextMenuCheckboxItem;
  Separator: typeof ContextMenuSeparator;
};

const CONTEXT_GRID_KIT: GridMenuKit = {
  RadioGroup: ContextMenuRadioGroup,
  RadioItem: ContextMenuRadioItem,
  CheckboxItem: ContextMenuCheckboxItem,
  Separator: ContextMenuSeparator,
};

const DROPDOWN_GRID_KIT: GridMenuKit = {
  RadioGroup: DropdownMenuRadioGroup,
  RadioItem: DropdownMenuRadioItem,
  CheckboxItem: DropdownMenuCheckboxItem,
  Separator: DropdownMenuSeparator,
};

/** The grid's divisions and its two flags, as the menu a right-click on a lane or a dropdown opens. */
function TimelineGridMenuItems({
  division,
  divisions,
  onDivisionChange,
  onSnapChange,
  onTripletChange,
  snap,
  triplet,
  variant = "context",
}: {
  division: string;
  divisions: { label: string; value: string }[];
  onDivisionChange: (value: string) => void;
  onSnapChange: (checked: boolean) => void;
  onTripletChange: (checked: boolean) => void;
  snap: boolean;
  triplet: boolean;
  variant?: "context" | "dropdown";
}) {
  const { RadioGroup, RadioItem, CheckboxItem, Separator } =
    variant === "dropdown" ? DROPDOWN_GRID_KIT : CONTEXT_GRID_KIT;
  return (
    <>
      <RadioGroup onValueChange={onDivisionChange} value={division}>
        {divisions.map((item) => (
          <RadioItem key={item.value} value={item.value}>
            {item.label.replace("Grid: ", "")}
          </RadioItem>
        ))}
      </RadioGroup>
      <Separator />
      <CheckboxItem checked={triplet} onCheckedChange={onTripletChange}>
        Triplet grid
      </CheckboxItem>
      <CheckboxItem checked={snap} onCheckedChange={onSnapChange}>
        Snap to grid
      </CheckboxItem>
    </>
  );
}

export {
  Timeline,
  TimelineClip,
  TimelineClipFade,
  TimelineClipFadeHandle,
  TimelineClipHandle,
  TimelineClipHeader,
  TimelineGridMenuItems,
  TimelineLane,
  TimelineMark,
  TimelinePlayhead,
  TimelineRegion,
  TimelineRegionHandle,
  TimelineRuler,
  TimelineScrollbar,
  TimelineTicks,
  TimelineTrack,
  TimelineTrackControls,
  TimelineTrackHeader,
  TimelineTrackResizeHandle,
  TimelineTrackScrollbar,
  TimelineViewport,
};
