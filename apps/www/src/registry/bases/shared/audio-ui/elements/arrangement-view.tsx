import {
  type ComponentProps,
  type DragEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { IconPlaceholder } from "@/components/icon-placeholder";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  barLabelInterval,
  barsBeatsWith,
  secondsPerBar,
  secondsPerBeat,
  type Tempo,
} from "@/engine/time";
import {
  ArrangedClip,
  ArrangedClipGhost,
  ArrangedGroupPreview,
  type ArrangedSource,
  ArrangedTake,
} from "@/registry/bases/shared/audio-ui/elements/arranged-clip";
import { DEVICE_DRAG_TYPE } from "@/registry/bases/shared/audio-ui/elements/device-chain";
import { TimelineTimeSelection } from "@/registry/bases/shared/audio-ui/elements/time-selection";
import {
  COMPACT_TRACK_HEIGHT,
  MAX_TRACK_HEIGHT,
  MIN_TRACK_HEIGHT,
  Timeline,
  TimelineGridMenuItems,
  TimelineLane,
  TimelinePlayhead,
  TimelineRegion,
  TimelineRegionHandle,
  TimelineRuler,
  TimelineScrollbar,
  TimelineTrack,
  TimelineTrackControls,
  TimelineTrackHeader,
  TimelineViewport,
  TRACK_HEIGHT_STEP,
  trackSwatch,
} from "@/registry/bases/shared/audio-ui/elements/timeline";
import {
  TimelineBarMarks,
  TimelineLocator,
  TimelineSignature,
} from "@/registry/bases/shared/audio-ui/elements/timeline-markers";
import {
  deviceTargets,
  TrackAutomation,
  TrackAutomationChooser,
} from "@/registry/bases/shared/audio-ui/elements/track-automation";
import {
  TrackGrip,
  TrackReorderGhost,
} from "@/registry/bases/shared/audio-ui/elements/track-grip";
import { TrackLevel } from "@/registry/bases/shared/audio-ui/elements/track-level";
import { useArrangedClips } from "@/registry/bases/shared/hooks/arrangement/use-arranged-clips";
import type { useArrangement } from "@/registry/bases/shared/hooks/arrangement/use-arrangement";
import type { useArrangementEngine } from "@/registry/bases/shared/hooks/arrangement/use-arrangement-engine";
import {
  type AutomationFollowing,
  useAutomatedMix,
  type useTrackAutomation,
} from "@/registry/bases/shared/hooks/arrangement/use-track-automation";
import { useTrackReorder } from "@/registry/bases/shared/hooks/arrangement/use-track-reorder";
import { useMarquee } from "@/registry/bases/shared/hooks/timeline/use-marquee-selection";
import type { useTimeSelection } from "@/registry/bases/shared/hooks/timeline/use-time-selection";
import {
  GRID_DIVISION_OPTIONS,
  type useTimelineGrid,
} from "@/registry/bases/shared/hooks/timeline/use-timeline-grid";
import type { useTimelineMarkers } from "@/registry/bases/shared/hooks/timeline/use-timeline-markers";
import {
  type TimelineZoom,
  useTimelineZoomValue,
} from "@/registry/bases/shared/hooks/timeline/use-timeline-zoom";
import {
  type Arranged,
  type ArrangementTrack,
  automatedParameter,
  DRUM_RACK_DEVICE,
  hasOutput,
  INSTRUMENT_RACK_DEVICE,
  mixOf,
  NEW_TRACK,
  type TrackDevice,
} from "@/registry/lib/arrangement/arrangement";
import {
  type ArrangementDoc,
  trackBlock,
  trackDepth,
} from "@/registry/lib/arrangement/arrangement-state";
import { drumKit } from "@/registry/lib/drums/drum-kit";
import { cn } from "@/registry/lib/utils";

type Arrangement = ReturnType<typeof useArrangement>;
type Engine = ReturnType<typeof useArrangementEngine>;

/** A take as it records, for the arrangement to draw (REC-011): where it started, its tracks, and the levels of what came in. */
export interface ArrangementTake {
  from: number;
  /** The loudest of every stretch of the take so far; none for a take of notes only. */
  levels?: ComponentProps<typeof ArrangedTake>["levels"];
  tracks: ReadonlySet<string>;
}

/** How wide the column of track headers is, in px. */
const LEAD_PX = 220;

function carriesFiles(event: DragEvent) {
  return Array.from(event.dataTransfer.types).includes("Files");
}

/** Whether a track set by hand is short enough for one row of controls. */
function isShort(height: number | undefined) {
  return height !== undefined && height < COMPACT_TRACK_HEIGHT;
}

/** The room a header with the automation chooser needs: one row more than a squeezed track has. */
function chooserRoom(shown: unknown, height: number | undefined) {
  return shown && !isShort(height) ? "min-h-30" : undefined;
}

const CLIP_HEAD = '[data-slot="timeline-clip-header"]';

/**
 * A click on a clip's title bar, not a drag of it, shows the clip in the clip
 * view, whatever the panel shows: the mixer gives way to it. The press is read
 * before the clip takes it, beside what `onPressCapture` does with it.
 */
function useClipHeadClick(
  onShow: () => void,
  onPressCapture: (event: PointerEvent<HTMLDivElement>) => void
) {
  const pressed = useRef<{ x: number; y: number } | null>(null);
  const onPointerDownCapture = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      onPressCapture(event);
      const onHead =
        event.button === 0 &&
        !(event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) &&
        (event.target as Element).closest(CLIP_HEAD);
      pressed.current = onHead ? { x: event.clientX, y: event.clientY } : null;
    },
    [onPressCapture]
  );
  const onClickCapture = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      const at = pressed.current;
      pressed.current = null;
      if (
        at &&
        Math.hypot(event.clientX - at.x, event.clientY - at.y) < 4 &&
        (event.target as Element).closest(CLIP_HEAD)
      ) {
        onShow();
      }
    },
    [onShow]
  );
  return { onClickCapture, onPointerDownCapture };
}

/** The add-track button says what a drop on it does, and that it is at it. */
function addTrackLabel(dropping: boolean, reading: ReadingFiles | undefined) {
  if (dropping) {
    return "A track for each";
  }
  return reading ? "Reading…" : "Add track";
}

/** Where a file carried over a lane would land, with the time it would land at. */
function DropLine({
  active,
  ref,
}: {
  active: boolean;
  ref: Ref<HTMLDivElement>;
}) {
  if (!active) {
    return null;
  }
  return (
    <div
      className="pointer-events-none absolute inset-y-0 start-[calc(var(--timeline-unit)*var(--drop-at,0))] z-30 border-primary border-s-2 ps-1 text-primary text-xs tabular-nums"
      data-slot="arrangement-drop-line"
      hidden
      ref={ref}
    />
  );
}

/** A lane fills its row: with a height of its own, however short, and a short track keeps its clips thin, so they fit. */
function laneFit(height: number | undefined) {
  return cn(
    "h-auto flex-1 border-b-0",
    height === undefined ? "min-h-14" : "min-h-0",
    isShort(height) && "**:data-clip-id:inset-y-0.5"
  );
}

/** A track's header, its gain and pan showing where their envelopes stand as the arrangement plays (AUT-006). */
function FollowingControls({
  following,
  track,
  ...props
}: Omit<ComponentProps<typeof TimelineTrackControls>, "mix"> & {
  following: AutomationFollowing;
  track: ArrangementTrack;
}) {
  const mix = useAutomatedMix(track, following);
  return <TimelineTrackControls mix={mix} {...props} />;
}

/** The take recording on a track, if it records one: its sound drawn as it comes, a MIDI track's take bare (REC-011). */
function TrackTake({
  position,
  take,
  track,
}: {
  position: ComponentProps<typeof ArrangedTake>["position"];
  take: ArrangementTake | null;
  track: ArrangementTrack;
}) {
  if (!take?.tracks.has(track.id)) {
    return null;
  }
  return (
    <ArrangedTake
      from={take.from}
      levels={track.kind === "midi" ? undefined : take.levels}
      name={track.name}
      position={position}
    />
  );
}

/** What a rack is called in the automation chooser, by its kind. */
function rackName(device: TrackDevice) {
  if (device.device === INSTRUMENT_RACK_DEVICE) {
    return "Instrument rack";
  }
  return device.device === DRUM_RACK_DEVICE ? "Drum rack" : "Rack";
}

/** Whether a drag carries a device from the library. */
function carriesDevice(event: DragEvent) {
  return Array.from(event.dataTransfer.types).includes(DEVICE_DRAG_TYPE);
}

/**
 * The previous and the next locator, from where the cursor is: the cursor
 * goes there, as a press on the locator puts it. Alt with the arrows does the
 * same from the keyboard, with the clips' edges too.
 */
function LocatorSteps({
  locators,
  onJump,
  position,
}: {
  locators: readonly { at: number }[];
  onJump: (at: number) => void;
  position: () => number;
}) {
  const step = useCallback(
    (direction: -1 | 1) => {
      const now = position();
      const ahead = locators
        .map(({ at }) => at)
        .filter((at) => (direction > 0 ? at > now + 1e-6 : at < now - 1e-6));
      if (ahead.length > 0) {
        onJump(direction > 0 ? Math.min(...ahead) : Math.max(...ahead));
      }
    },
    [locators, onJump, position]
  );
  const previous = useCallback(() => step(-1), [step]);
  const next = useCallback(() => step(1), [step]);
  return (
    <>
      <Button
        aria-label="Previous locator"
        className="size-5"
        disabled={locators.length === 0}
        onClick={previous}
        size="icon"
        title="Previous locator"
        variant="ghost"
      >
        <IconPlaceholder
          aria-hidden="true"
          className="size-3"
          hugeicons="ArrowLeft01Icon"
          lucide="ChevronLeftIcon"
          phosphor="CaretLeftIcon"
          remixicon="RiArrowLeftSLine"
          tabler="IconChevronLeft"
        />
      </Button>
      <Button
        aria-label="Next locator"
        className="size-5"
        disabled={locators.length === 0}
        onClick={next}
        size="icon"
        title="Next locator"
        variant="ghost"
      >
        <IconPlaceholder
          aria-hidden="true"
          className="size-3"
          hugeicons="ArrowRight01Icon"
          lucide="ChevronRightIcon"
          phosphor="CaretRightIcon"
          remixicon="RiArrowRightSLine"
          tabler="IconChevronRight"
        />
      </Button>
    </>
  );
}

/**
 * The markers row's one button: a menu that adds a locator or a time
 * signature at the cursor. It hands the focus back to nothing as it closes,
 * so a new signature keeps it to be typed.
 */
function MarkerMenu({
  onLocator,
  onSignature,
}: {
  onLocator: () => void;
  onSignature: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label="Add a marker"
            className="size-5"
            size="icon"
            title="Add a marker"
            variant="ghost"
          />
        }
      >
        <IconPlaceholder
          aria-hidden="true"
          className="size-3"
          hugeicons="PlusSignIcon"
          lucide="PlusIcon"
          phosphor="PlusIcon"
          remixicon="RiAddLine"
          tabler="IconPlus"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto" finalFocus="none">
        <DropdownMenuItem onClick={onLocator}>
          <IconPlaceholder
            aria-hidden="true"
            hugeicons="LocationAdd01Icon"
            lucide="MapPinPlusIcon"
            phosphor="MapPinPlusIcon"
            remixicon="RiMapPinAddLine"
            tabler="IconMapPinPlus"
          />
          Locator
          <DropdownMenuShortcut>M</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onSignature}>
          <IconPlaceholder
            aria-hidden="true"
            hugeicons="MusicNote01Icon"
            lucide="MusicIcon"
            phosphor="MusicNotesPlusIcon"
            remixicon="RiMusicLine"
            tabler="IconMusicPlus"
          />
          Time signature
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** A row of the arrangement: its header in the sticky column, its lane beside it. */
function Row({
  children,
  className,
  height,
  lead,
  onResize,
  selected,
  trackId,
}: {
  children: ReactNode;
  className?: string;
  /** A height set by hand: the row keeps it instead of sharing the room left. */
  height?: number;
  lead: ReactNode;
  onResize?: (trackId: string, height: number | undefined) => void;
  selected?: boolean;
  trackId?: string;
}) {
  const resize = useCallback(
    (next: number | undefined) => {
      if (trackId !== undefined) {
        onResize?.(trackId, next);
      }
    },
    [onResize, trackId]
  );
  return (
    <TimelineTrack
      className={className}
      height={height}
      maxHeight={MAX_TRACK_HEIGHT}
      minHeight={MIN_TRACK_HEIGHT}
      onHeightChange={onResize ? resize : undefined}
      selected={selected}
      step={TRACK_HEIGHT_STEP}
    >
      <TimelineTrackHeader
        className="relative flex items-stretch"
        style={{ width: LEAD_PX }}
      >
        {lead}
      </TimelineTrackHeader>
      <div className="flex flex-1 flex-col">{children}</div>
    </TimelineTrack>
  );
}

function Label({ children }: { children: ReactNode }) {
  return (
    <span className="flex h-full items-center px-3 text-muted-foreground text-xs">
      {children}
    </span>
  );
}

/** Files dropped and still being read: where they go, and what to call them. */
export interface ReadingFiles {
  at: number;
  key: number;
  name: string;
  /** The track they land on, or `NEW_TRACK`. */
  track: string;
}

/** What is being read for a track, where it will land: its length is not known yet. */
function ReadingClips({
  reading,
  track,
}: {
  reading: readonly ReadingFiles[];
  track: string;
}) {
  return reading
    .filter((files) => files.track === track)
    .map(({ at, key, name }) => (
      <div
        className="pointer-events-none absolute inset-y-1.5 w-40 truncate rounded-sm border border-primary border-dashed bg-primary/10 px-2 text-primary text-xs motion-safe:animate-pulse"
        data-slot="arrangement-reading"
        key={key}
        role="status"
        style={{ left: `calc(var(--timeline-unit) * ${at})` }}
      >
        Reading {name}…
      </div>
    ));
}

export interface ArrangementViewProps {
  /** The tracks armed to record (REC-001). With `onArm`, they show an Arm button. */
  armed?: ReadonlySet<string>;
  arrangement: Arrangement;
  /** Automation mode, and the gains and pans moved by hand. */
  automation: ReturnType<typeof useTrackAutomation>;
  engine: Engine;
  /** What a track's envelope can move besides its volume and pan: the description of a device of this id, if it has one. */
  findDevice: Parameters<typeof deviceTargets>[1];
  /** Where the cursor is, in seconds: playback starts there and a split cuts there. Read when it is needed, so it never draws the view again. */
  getCursor: () => number;
  /** The take recording now, drawn on its tracks as it grows (REC-011). */
  liveTake: ArrangementTake | null;
  /** The locators and the time signatures, with the commands behind them. */
  markers: ReturnType<typeof useTimelineMarkers>;
  /** Whether the track headers have their gain and pan: `false` where a mixer shows them, as a workstation's does under the tracks. @default true */
  mixControls?: boolean;
  /** A press on a clip or a header adds to the selection, and a drag across bare lane draws a rectangle: for a touch screen, which has no Shift. */
  multiSelect?: boolean;
  /** A double-click on a MIDI lane: an empty clip a bar long, from the bar under the pointer. */
  onAddMidiClip: (track: string, at: number) => void;
  /** An audio or MIDI track's Arm button: `exclusive` disarms the others. */
  onArm?: (track: string, exclusive: boolean) => void;
  /** A device of the library dropped on a track (its id), or on the add-track button (`NEW_TRACK`). */
  onDevice?: (device: string, track: string) => void;
  /** "Edit" chosen from a clip's menu: the clip is selected, to show it. */
  onEditClip: () => void;
  /** Files dropped on a track (its id), or on the add-track button (`NEW_TRACK`), at a time of the arrangement. */
  onFiles: (files: File[], track: string, at: number) => void;
  /** A click in the ruler or a lane: where to start, and whether to play from there. */
  onSeek: (seconds: number) => void;
  onSelectTrack: (id: string) => void;
  /** The peaks of the sound a clip plays, to draw its waveform: none for a clip with no sound of its own. */
  peaksOf: (clip: Arranged) => ComponentProps<typeof ArrangedClip>["peaks"];
  /** Files dropped and still being read. */
  reading: readonly ReadingFiles[];
  /** The track whose devices the detail view shows. */
  selectedTrack: string | null;
  /** The keys shown beside each kind of track in the add-track menu, if you bind any. */
  shortcuts?: Partial<
    Record<"audio-track" | "midi-track" | "return-track", ReactNode>
  >;
  /** The recording a clip plays, for its waveform drawn on the GPU at any zoom: leave it out, or give none for a clip, to draw from its peaks. */
  sourceOf?: (clip: Arranged) => ArrangedSource | undefined;
  /** The grid the lanes draw and the clips snap to. */
  timelineGrid: ReturnType<typeof useTimelineGrid>;
  /** The zoom, fitted to the view until it is zoomed. */
  timelineZoom: TimelineZoom;
  /** The stretch of time dragged across bare lanes. */
  timeSelection: ReturnType<typeof useTimeSelection>;
  /** The viewport the zoom fits: the one the tracks scroll in. */
  viewportRef: RefObject<HTMLDivElement | null>;
}

/** The least room the arrangement shows past its end, in bars, for a clip to be dropped or stretched there: the arrangement grows to hold it. */
const ROOM_BARS = 4;
/** The room past the end as a share of the arrangement's length, where that is more: wide enough to aim at on a long song. */
const ROOM_SHARE = 0.1;

/**
 * The stretch of time the viewport shows, with a viewport's width either side,
 * in steps of half a viewport. It is held while what is shown, and half a
 * viewport either side, stays inside it: a clip is mounted before it scrolls
 * into view, a zoom in renders nothing, and a scroll or a zoom out renders the
 * arrangement only when it reaches the edge of the span held.
 */
function useVisibleSpan(
  viewportRef: RefObject<HTMLDivElement | null>,
  view: TimelineZoom
): readonly [number, number] {
  const [span, setSpan] = useState<readonly [number, number]>([
    0,
    Number.POSITIVE_INFINITY,
  ]);
  const { zoom } = view;
  useLayoutEffect(() => {
    const element = viewportRef.current;
    if (!element) {
      return;
    }
    // The viewport's scroll and width as last read, on a scroll or a resize: a zoom reads them from here, since read as the zoom is drawn, after it wrote the lanes' width, they made the browser lay the arrangement out on every step of a zoom.
    let seen = { left: element.scrollLeft, width: element.clientWidth };
    /** Holds the span while it covers what is shown, or measures it `anew`. */
    const follow = (anew: boolean) => {
      const at = zoom.getSnapshot();
      if (!(at > 0)) {
        return;
      }
      const width = seen.width / at;
      const left = seen.left / at;
      setSpan((held) => {
        if (
          !anew &&
          held[0] <= Math.max(0, left - width / 2) &&
          left + (3 * width) / 2 <= held[1]
        ) {
          return held;
        }
        const step = Math.max(width / 2, 1e-6);
        const from = Math.max(0, Math.floor((left - width) / step) * step);
        const to = Math.ceil((left + 2 * width) / step) * step;
        return held[0] === from && held[1] === to ? held : [from, to];
      });
    };
    const measure = (anew: boolean) => {
      seen = { left: element.scrollLeft, width: element.clientWidth };
      follow(anew);
    };
    follow(true);
    const scrolled = () => measure(false);
    element.addEventListener("scroll", scrolled, { passive: true });
    const observer = new ResizeObserver(() => measure(true));
    observer.observe(element);
    const offZoom = zoom.subscribe(() => follow(false));
    return () => {
      element.removeEventListener("scroll", scrolled);
      observer.disconnect();
      offZoom();
    };
  }, [viewportRef, zoom]);
  return span;
}

/** The ruler's bar numbers, rendered again only when a zoom spaces them differently. */
function ZoomedBarMarks({
  tempo,
  view,
  ...props
}: Omit<ComponentProps<typeof TimelineBarMarks>, "zoom"> & {
  view: TimelineZoom;
}) {
  // Rendered when the spacing changes: the zoom read now spaces the numbers so.
  useTimelineZoomValue(view, (at) => barLabelInterval(at, tempo));
  return (
    <TimelineBarMarks tempo={tempo} zoom={view.zoom.getSnapshot()} {...props} />
  );
}

/** How long an arrangement's timeline is shown: its length, and room past its end. Give the timeline's zoom the same, so it fits all of it. */
export const shownLength = (duration: number, tempo: Tempo) =>
  duration + Math.max(ROOM_BARS * secondsPerBar(tempo), duration * ROOM_SHARE);

/** The room past the arrangement's end, shaded over a track's lane: what lands there makes the arrangement longer. */
function PastTheEnd({ from }: { from: number }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 right-0 border-foreground/20 border-s bg-background/60"
      data-slot="arrangement-past-end"
      style={{ left: `calc(var(--timeline-unit) * ${from})` }}
    />
  );
}

/** What a row needs of its track: what it is, whether it sounds, whether it takes files, how deep it sits and, a group, the tracks in it. */
function rowOf(
  track: ArrangementTrack,
  {
    main,
    returns,
    tracks,
  }: Pick<ArrangementDoc, "main" | "returns" | "tracks">,
  anySolo: boolean
) {
  const mix = mixOf(track);
  const isMain = track === main;
  // A return or the main track: it plays no clips, only what comes to it.
  const isBus = isMain || returns.includes(track);
  const isGroup = track.kind === "group";
  return {
    depth: trackDepth(tracks, track.id),
    // A group's lane shows what the tracks in it play.
    inside: isGroup ? trackBlock(tracks, track.id).slice(1) : [],
    isBus,
    isGroup,
    isMain,
    mix,
    silent: mix.muted || (anySolo && !mix.soloed && !isBus),
    // Files go on audio and MIDI tracks, the host sorting sounds from scores; a device goes on any track that takes it.
    takesFiles: !isBus && (track.kind ?? "audio") !== "group",
  };
}

/**
 * The arrangement: the loop and the ruler on top, a row per track with its
 * header and its clips, the return tracks, and the row that adds a track,
 * where dropped files each make a track of their own and a dropped device a
 * track for it. It is controlled: the arrangement's state comes in through the
 * hooks, and every change goes out as a command or a callback, so it runs over
 * an engine of your own.
 */
export function ArrangementView({
  armed,
  arrangement,
  automation,
  engine,
  findDevice,
  getCursor,
  liveTake,
  markers,
  mixControls = true,
  multiSelect = false,
  onAddMidiClip,
  onArm,
  onDevice,
  onEditClip,
  onFiles,
  reading,
  onSeek,
  onSelectTrack,
  peaksOf,
  sourceOf,
  selectedTrack,
  shortcuts,
  timelineGrid: grid,
  timelineZoom: view,
  timeSelection,
  viewportRef,
}: ArrangementViewProps) {
  const { dispatch, doc, selectedIds, selectedTracks } = arrangement;
  const {
    clips,
    duration,
    locators,
    loop,
    main,
    returns,
    signatures,
    tempo,
    tracks,
  } = doc;
  const visible = useVisibleSpan(viewportRef, view);
  const [dropOn, setDropOn] = useState<string | null>(null);
  const dropLine = useRef<HTMLDivElement>(null);
  const beat = secondsPerBeat(tempo);
  const bar = secondsPerBar(tempo);
  const shown = shownLength(duration, tempo);
  const describe = useCallback(
    (seconds: number) => {
      const { bar: number, beat: at } = barsBeatsWith(
        seconds,
        tempo,
        signatures
      );
      return `Bar ${number}, beat ${at}`;
    },
    [signatures, tempo]
  );

  // Clips snap to the other clips' edges and to the locators, besides the grid.
  const snapPoints = useMemo(
    () => [
      ...clips.flatMap((clip) => [
        clip.value.start,
        clip.value.start + clip.value.length,
      ]),
      ...doc.locators.map((locator) => locator.at),
    ],
    [clips, doc.locators]
  );

  /** A double-click on bare MIDI lane: an empty clip a bar long there. */
  const doubleClick = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const { track } = event.currentTarget.dataset;
      if (
        !track ||
        (event.target as HTMLElement).closest(
          "[data-clip-id], [data-slot=automation-envelope]"
        )
      ) {
        return;
      }
      const lane = event.currentTarget.getBoundingClientRect();
      const at = Math.max(
        0,
        (event.clientX - lane.left) / view.zoom.getSnapshot()
      );
      onAddMidiClip(
        track,
        Math.min(Math.floor(at / bar) * bar, Math.max(0, duration - bar))
      );
    },
    [bar, duration, onAddMidiClip, view.zoom]
  );

  // Picking a clip lets go of the time selected, and its menu's Edit shows it in the panel.
  const { clear: letGoOfTime, pressLane, time: selectedTime } = timeSelection;
  const arrangedClips = useArrangedClips({
    clips,
    copying: arrangement.copying,
    dispatch,
    getPosition: getCursor,
    onEdit: onEditClip,
    onPress: letGoOfTime,
    selectedIds,
    splitStep: beat / 4,
    tracks,
    viewportRef,
  });
  // Shift and a drag across bare lane draws a rectangle: the clips it touches join the selection.
  const selectClips = useCallback(
    (ids: string[]) => dispatch({ ids, type: "select-clips" }),
    [dispatch]
  );
  const marquee = useMarquee(selectedIds as string[], selectClips, multiSelect);
  // A track moves by its grip, dragged or with Up and Down on it; a new one goes after the one it is asked from, of its kind.
  const trackOrder = useMemo(() => tracks.map((track) => track.id), [tracks]);
  const moveTrack = useCallback(
    (id: string, index: number) => dispatch({ id, index, type: "move-track" }),
    [dispatch]
  );
  const blockOf = useCallback((id: string) => trackBlock(tracks, id), [tracks]);
  const reorder = useTrackReorder({
    blockOf,
    onMove: moveTrack,
    order: trackOrder,
  });
  const dragged = tracks.find((track) => track.id === reorder.ghost?.id);
  const insertTrack = useCallback(
    (id: string) =>
      dispatch({
        afterId: id,
        kind: tracks.find((track) => track.id === id)?.kind,
        type: "add-track",
      }),
    [dispatch, tracks]
  );
  const settle = useCallback(
    () => dispatch({ type: "settle-clip-edit" }),
    [dispatch]
  );
  const pickTrack = useCallback(
    (id: string, additive: boolean) => {
      dispatch({ additive: additive || multiSelect, id, type: "select-track" });
      onSelectTrack(id);
    },
    [dispatch, multiSelect, onSelectTrack]
  );
  /** A press on a track's bare lane picks the track and lets go of what was selected; the lane puts the cursor there, and a drag from it selects time. */
  const pressBareLane = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      const { track } = event.currentTarget.dataset;
      if (
        track &&
        event.target === event.currentTarget &&
        !(event.shiftKey || multiSelect)
      ) {
        pressLane(track);
        dispatch({ type: "clear-selection" });
        onSelectTrack(track);
        // The keys now go to the arrangement, not to the control that had them: unless that control holds the lane, which is where they go already.
        const { activeElement } = document;
        if (
          activeElement instanceof HTMLElement &&
          !activeElement.contains(event.currentTarget)
        ) {
          activeElement.blur();
        }
      }
    },
    [dispatch, multiSelect, onSelectTrack, pressLane]
  );
  const renameTrack = useCallback(
    (id: string, name: string) => dispatch({ id, name, type: "rename-track" }),
    [dispatch]
  );
  const removeTrack = useCallback(
    (id: string) => dispatch({ id, type: "remove-track" }),
    [dispatch]
  );
  const duplicateTrack = useCallback(
    (id: string) => dispatch({ id, type: "duplicate-track" }),
    [dispatch]
  );
  // The track, with the tracks picked when it is one of them, into a new group (MIX-020).
  const groupTrack = useCallback(
    (id: string) =>
      dispatch({
        ids: selectedTracks.includes(id) ? selectedTracks : [id],
        type: "group-tracks",
      }),
    [dispatch, selectedTracks]
  );
  const ungroupTrack = useCallback(
    (id: string) => dispatch({ id, type: "ungroup" }),
    [dispatch]
  );
  // What a track's menu has.
  const trackMenu = useMemo(
    () => ({
      onDuplicate: duplicateTrack,
      onGroup: groupTrack,
      onInsert: insertTrack,
    }),
    [duplicateTrack, groupTrack, insertTrack]
  );
  // What a header can do by what its track is: a group's menu lets its tracks go, a return's has none of the menu, and the main track stays, as it is named, with no solo or mute.
  const actionsOf = useCallback(
    ({ isBus, isGroup, isMain }: ReturnType<typeof rowOf>) => {
      if (isMain) {
        return { switches: false };
      }
      const kept = { onRemove: removeTrack, onRename: renameTrack };
      if (isBus) {
        return kept;
      }
      return isGroup
        ? { ...kept, ...trackMenu, onUngroup: ungroupTrack }
        : { ...kept, ...trackMenu, onArm };
    },
    [onArm, removeTrack, renameTrack, trackMenu, ungroupTrack]
  );
  const changeLoop = useCallback(
    (range: readonly [number, number]) =>
      dispatch({ range, type: "change-loop" }),
    [dispatch]
  );

  /** The time under the pointer in a lane, on the grid when it snaps. */
  const timeAt = useCallback(
    (event: DragEvent<HTMLElement>) => {
      const lane = event.currentTarget.getBoundingClientRect();
      const at = Math.max(
        0,
        (event.clientX - lane.left) / view.zoom.getSnapshot()
      );
      return grid.snapStep > 0
        ? Math.round(at / grid.snapStep) * grid.snapStep
        : at;
    },
    [grid.snapStep, view.zoom]
  );
  // A lane takes a device of the library, and files when `files` (an audio or a MIDI track, or the add-track button).
  const dragOver = useCallback(
    (track: string, files: boolean) => (event: DragEvent<HTMLElement>) => {
      if (carriesDevice(event) || (files && carriesFiles(event))) {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        setDropOn(track);
        // Straight on the line: it moves with the pointer, and nothing else has to draw again.
        const line = dropLine.current;
        if (line && track !== NEW_TRACK && carriesFiles(event)) {
          const time = timeAt(event);
          line.hidden = false;
          line.style.setProperty("--drop-at", String(time));
          line.textContent = describe(time);
        }
      }
    },
    [describe, timeAt]
  );
  const drop = useCallback(
    (track: string, files: boolean) => (event: DragEvent<HTMLElement>) => {
      const device = event.dataTransfer.getData(DEVICE_DRAG_TYPE);
      if (device) {
        event.preventDefault();
        setDropOn(null);
        onDevice?.(device, track);
      } else if (files && carriesFiles(event)) {
        event.preventDefault();
        setDropOn(null);
        // A track of their own starts at the start: that cell has no time under the pointer.
        onFiles(
          Array.from(event.dataTransfer.files),
          track,
          track === NEW_TRACK ? 0 : timeAt(event)
        );
      }
    },
    [onDevice, onFiles, timeAt]
  );
  const fileLeave = useCallback(() => setDropOn(null), []);
  const addAudio = useCallback(
    () => dispatch({ kind: "audio", type: "add-track" }),
    [dispatch]
  );
  const addMidi = useCallback(
    () => dispatch({ kind: "midi", type: "add-track" }),
    [dispatch]
  );
  const addReturn = useCallback(
    () => dispatch({ kind: "return", type: "add-track" }),
    [dispatch]
  );
  // A drum track: a MIDI track with a drum rack of a Drum Synth on every pad, as one step of undo.
  const addDrums = useCallback(() => {
    const taken = new Set(tracks.map((track) => track.id));
    let count = 1;
    while (taken.has(`drums-${count}`)) {
      count += 1;
    }
    const id = `drums-${count}`;
    dispatch({
      commands: [
        { id, kind: "midi", name: "Drums", type: "add-track" },
        {
          device: DRUM_RACK_DEVICE,
          instrument: true,
          rack: drumKit(),
          state: {},
          track: id,
          type: "add-device",
        },
      ],
      type: "batch",
    });
  }, [dispatch, tracks]);
  const anySolo = tracks.some((track) => mixOf(track).soloed);
  const readingOwn = reading.find(({ track }) => track === NEW_TRACK);
  const headClick = useClipHeadClick(
    onEditClip,
    marquee.handlers.onPointerDownCapture
  );
  // The tracks, the returns, then the main track: what everything plays through, with its devices and envelopes.
  const rows = useMemo(
    () => [...arrangement.unfoldedTracks, ...returns, main],
    [arrangement.unfoldedTracks, main, returns]
  );
  /**
   * A row's height: the one set by hand, or none, to share the room the
   * others leave. The main track keeps a track's least height instead: it
   * never takes the room under the tracks, where files land (ARR-025).
   */
  const heightOf = (id: string) =>
    arrangement.heights[id] ?? (id === main.id ? MIN_TRACK_HEIGHT : undefined);
  const roomLeft = rows.every((track) => heightOf(track.id) !== undefined);
  // What each track's envelope can move besides its volume and pan: its devices' parameters (AUT-001).
  const targets = useMemo(
    () =>
      new Map(
        [...tracks, ...returns, main].map((track) => [
          track.id,
          deviceTargets(track.devices ?? [], findDevice, rackName),
        ])
      ),
    [findDevice, main, returns, tracks]
  );

  // In automation mode, what each lane shows: nothing for a track with no output and no device parameter (MIX-024).
  const shownParameters = useMemo(
    () =>
      new Map(
        automation.automating
          ? [...tracks, ...returns, main].map((track) => [
              track.id,
              automatedParameter(
                track,
                automation.parameterOf(track.id),
                targets.get(track.id)
              ),
            ])
          : []
      ),
    [
      automation.automating,
      automation.parameterOf,
      main,
      returns,
      targets,
      tracks,
    ]
  );

  return (
    <Timeline
      className="min-h-0 flex-1"
      duration={shown}
      onPositionChange={onSeek}
      snapPoints={snapPoints}
      snapStep={grid.snapStep}
      source={engine.position}
      {...view.timeline}
    >
      <TimelineViewport
        className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-muted/30"
        ref={viewportRef}
        scrollbar="hidden"
      >
        <div
          className={cn(
            "flex min-h-full w-max min-w-full shrink-0 flex-col",
            marquee.rect && "select-none"
          )}
          {...marquee.handlers}
          {...headClick}
        >
          <div className="sticky top-0 z-40 flex min-w-full shrink-0 flex-col bg-background">
            <Row
              className="shrink-0 border-foreground/20 border-b"
              lead={<Label>Loop</Label>}
            >
              <TimelineLane className="h-6 cursor-cell border-b-0">
                <TimelineRegion
                  aria-label="Loop"
                  drawable
                  getAriaValueText={describe}
                  onValueChange={changeLoop}
                  onValueCommit={settle}
                  value={loop.range}
                >
                  <TimelineRegionHandle aria-label="Loop start" edge="start" />
                  <TimelineRegionHandle aria-label="Loop end" edge="end" />
                </TimelineRegion>
                <TimelinePlayhead />
              </TimelineLane>
            </Row>
            <Row
              className="shrink-0 border-foreground/20 border-b"
              lead={
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        aria-label="Grid"
                        className="h-full w-full justify-start rounded-none border-0 px-3 font-normal text-muted-foreground text-xs tabular-nums"
                        variant="ghost"
                      />
                    }
                  >
                    {grid.label}
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <TimelineGridMenuItems
                      division={grid.division}
                      divisions={GRID_DIVISION_OPTIONS}
                      onDivisionChange={grid.chooseDivision}
                      onSnapChange={grid.setSnap}
                      onTripletChange={grid.setTriplet}
                      snap={grid.snap}
                      triplet={grid.triplet}
                      variant="dropdown"
                    />
                  </DropdownMenuContent>
                </DropdownMenu>
              }
            >
              <TimelineRuler
                aria-label="Playhead"
                className="border-b-0"
                getAriaValueText={describe}
              >
                <ZoomedBarMarks
                  duration={shown}
                  signatures={signatures}
                  tempo={tempo}
                  view={view}
                />
                <TimelinePlayhead />
              </TimelineRuler>
            </Row>
            {/* The locators and the time signatures share one lane, so the tracks keep the room on a short screen. */}
            <Row
              className="shrink-0 border-foreground/20 border-b"
              lead={
                <span className="flex h-full w-full items-center gap-0.5 ps-3 pe-1 text-muted-foreground text-xs">
                  <span className="me-auto">Markers</span>
                  <LocatorSteps
                    locators={locators}
                    onJump={markers.locator.onJump}
                    position={engine.position.getSnapshot}
                  />
                  <MarkerMenu
                    onLocator={markers.addLocator}
                    onSignature={markers.addSignature}
                  />
                </span>
              }
            >
              <TimelineLane className="h-6 border-b-0">
                {signatures.map((change) => (
                  <TimelineSignature
                    change={change}
                    editing={markers.editingSignature === change.id}
                    key={change.id}
                    {...markers.signature}
                  />
                ))}
                {locators.map((locator) => (
                  <TimelineLocator
                    key={locator.id}
                    locator={locator}
                    {...markers.locator}
                  />
                ))}
              </TimelineLane>
            </Row>
          </div>
          {rows.map((track) => {
            const row = rowOf(track, doc, anySolo);
            const { depth, inside, isBus, isGroup, mix, silent, takesFiles } =
              row;
            const height = heightOf(track.id);
            const shownParameter = shownParameters.get(track.id);
            return (
              <div
                aria-label={track.name}
                className="contents"
                data-track-id={track.id}
                key={track.id}
                role="group"
              >
                <Row
                  className={cn(
                    "border-foreground/20 border-b",
                    height === undefined && "flex-1",
                    chooserRoom(shownParameter, height),
                    isBus && "bg-muted/40"
                  )}
                  height={height}
                  lead={
                    <div
                      className="flex min-w-0 flex-1"
                      data-depth={depth}
                      style={{ paddingInlineStart: `${depth * 0.75}rem` }}
                    >
                      {isBus ? null : (
                        <TrackGrip
                          dragging={reorder.draggingId === track.id}
                          trackName={track.name}
                          {...reorder.gripProps(track.id)}
                        />
                      )}
                      <FollowingControls
                        armed={armed?.has(track.id)}
                        compact={isShort(height)}
                        folded={arrangement.folded[track.id]}
                        following={{
                          duration,
                          overridden: automation.overridden[track.id],
                          position: engine.position,
                        }}
                        meter={
                          <TrackLevel
                            analysers={engine.meter(track.id)}
                            name={track.name}
                          />
                        }
                        mixControls={mixControls}
                        name={track.name}
                        onMix={automation.changeMix}
                        onMixCommit={settle}
                        onSelect={pickTrack}
                        onToggleFold={arrangement.toggleFold}
                        output={hasOutput(track)}
                        selected={
                          selectedTracks.includes(track.id) ||
                          selectedTrack === track.id
                        }
                        track={track}
                        trackId={track.id}
                        {...actionsOf(row)}
                      >
                        {shownParameter ? (
                          <TrackAutomationChooser
                            onClear={automation.clear}
                            onParameterChange={automation.show}
                            output={hasOutput(track)}
                            parameter={shownParameter}
                            targets={targets.get(track.id)}
                            track={track}
                          />
                        ) : null}
                      </FollowingControls>
                    </div>
                  }
                  onResize={arrangement.resizeTrack}
                  selected={selectedTracks.includes(track.id)}
                  trackId={track.id}
                >
                  <ContextMenu>
                    <ContextMenuTrigger render={<div className="contents" />}>
                      <TimelineLane
                        className={cn(
                          laneFit(height),
                          dropOn === track.id &&
                            "ring-2 ring-primary ring-inset",
                          silent && "**:data-clip-id:opacity-40"
                        )}
                        data-track={track.id}
                        gridStep={grid.snapStep}
                        onDoubleClick={
                          track.kind === "midi" ? doubleClick : undefined
                        }
                        onDragLeave={fileLeave}
                        onDragOver={dragOver(track.id, takesFiles)}
                        onDrop={drop(track.id, takesFiles)}
                        onPointerDown={pressBareLane}
                        onSelectionChange={timeSelection.onSelectionChange}
                        seekable
                      >
                        <PastTheEnd from={duration} />
                        <DropLine active={dropOn === track.id} ref={dropLine} />
                        <ReadingClips reading={reading} track={track.id} />
                        {isGroup ? (
                          <ArrangedGroupPreview
                            clips={clips.filter((clip) =>
                              inside.includes(clip.track)
                            )}
                          />
                        ) : null}
                        {arrangedClips.ghostsOn(track.id).map((original) => (
                          <ArrangedClipGhost
                            clip={original}
                            key={original.id}
                          />
                        ))}
                        {clips
                          .filter(
                            (clip) =>
                              clip.track === track.id &&
                              (selectedIds.includes(clip.id) ||
                                (clip.value.start <= visible[1] &&
                                  clip.value.start + clip.value.length >=
                                    visible[0]))
                          )
                          .map((clip) => (
                            <ArrangedClip
                              describe={describe}
                              key={clip.id}
                              peaks={peaksOf(clip)}
                              source={sourceOf?.(clip)}
                              swatch={mix.color}
                              trackName={track.name}
                              {...arrangedClips.clipProps(clip)}
                            />
                          ))}
                        <TrackTake
                          position={engine.position}
                          take={liveTake}
                          track={track}
                        />
                        {selectedTime?.tracks.includes(track.id) ? (
                          <TimelineTimeSelection range={selectedTime.range} />
                        ) : null}
                        {shownParameter ? (
                          <TrackAutomation
                            describe={describe}
                            duration={duration}
                            mix={mix}
                            onChange={automation.edit}
                            onCommit={settle}
                            overridden={automation.overridden[track.id]}
                            parameter={shownParameter}
                            snapStep={grid.snapStep}
                            targets={targets.get(track.id)}
                            track={track}
                          />
                        ) : null}
                        <TimelinePlayhead />
                      </TimelineLane>
                    </ContextMenuTrigger>
                    <ContextMenuContent className="w-auto min-w-48">
                      <TimelineGridMenuItems
                        division={grid.division}
                        divisions={GRID_DIVISION_OPTIONS}
                        onDivisionChange={grid.chooseDivision}
                        onSnapChange={grid.setSnap}
                        onTripletChange={grid.setTriplet}
                        snap={grid.snap}
                        triplet={grid.triplet}
                      />
                    </ContextMenuContent>
                  </ContextMenu>
                </Row>
              </div>
            );
          })}
          {/* Under the last track, always: it takes files and devices, a track for each. */}
          <div
            aria-label="Room for new tracks"
            className={cn(
              "flex min-h-14 items-center text-muted-foreground text-xs",
              roomLeft ? "flex-1" : "shrink-0",
              dropOn === NEW_TRACK && "ring-2 ring-primary ring-inset"
            )}
            data-slot="arrangement-drop"
            onDragLeave={fileLeave}
            onDragOver={dragOver(NEW_TRACK, true)}
            onDrop={drop(NEW_TRACK, true)}
            role="group"
          >
            {readingOwn ? (
              <span
                className="sticky left-3 px-3 text-primary motion-safe:animate-pulse"
                data-slot="arrangement-reading"
                role="status"
              >
                Reading {readingOwn.name}…
              </span>
            ) : (
              <span className="sticky left-3 px-3">
                {onDevice
                  ? "Drop audio files or a device here"
                  : "Drop audio files here"}
              </span>
            )}
          </div>
        </div>
      </TimelineViewport>
      {/* Under the lanes: the button that adds tracks, and the overview of the whole arrangement over the lanes' width. */}
      <div className="flex shrink-0 border-t">
        {/* Takes a device or files dropped on it, a track for each. */}
        <div
          aria-label="New tracks"
          className={cn(
            "flex shrink-0 items-center border-e",
            dropOn === NEW_TRACK && "ring-2 ring-primary ring-inset"
          )}
          data-add-track=""
          onDragLeave={fileLeave}
          onDragOver={dragOver(NEW_TRACK, true)}
          onDrop={drop(NEW_TRACK, true)}
          role="group"
          style={{ width: LEAD_PX }}
        >
          {/* One button for every kind of track, each with its keys (KEY-006 to KEY-008). */}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  className="min-w-0 flex-1 justify-start gap-1.5 rounded-none px-3 font-normal"
                  size="xs"
                  variant="ghost"
                />
              }
            >
              <IconPlaceholder
                aria-hidden="true"
                hugeicons="PlusSignIcon"
                lucide="PlusIcon"
                phosphor="PlusIcon"
                remixicon="RiAddLine"
                tabler="IconPlus"
              />
              {addTrackLabel(dropOn === NEW_TRACK, readingOwn)}
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={addAudio}>
                Audio track
                <DropdownMenuShortcut>
                  {shortcuts?.["audio-track"]}
                </DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={addMidi}>
                MIDI track
                <DropdownMenuShortcut>
                  {shortcuts?.["midi-track"]}
                </DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={addDrums}>Drum track</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={addReturn}>
                Return track
                <DropdownMenuShortcut>
                  {shortcuts?.["return-track"]}
                </DropdownMenuShortcut>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <TimelineScrollbar
          className="h-auto min-w-0 flex-1 border-y-0"
          getAriaValueText={describe}
        />
      </div>
      {marquee.rect
        ? createPortal(
            <div
              aria-hidden="true"
              className="pointer-events-none fixed z-50 border border-primary bg-primary/10"
              data-slot="timeline-marquee"
              style={marquee.rect}
            />,
            document.body
          )
        : null}
      <TrackReorderGhost
        className={dragged ? trackSwatch(mixOf(dragged).color).edge : undefined}
        ghost={reorder.ghost}
        ghostRef={reorder.ghostRef}
        style={dragged ? trackSwatch(mixOf(dragged).color).style : undefined}
        trackName={dragged?.name}
      />
    </Timeline>
  );
}
