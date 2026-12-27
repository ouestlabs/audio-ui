import {
  automation as automationGlyph,
  bitcrusher,
  chevronRight,
  clipboard,
  copy,
  duplicate,
  fade,
  fastForward,
  fit,
  headphones,
  insertTime,
  loop as loopGlyph,
  lowpass,
  midiNotes,
  minus,
  normalize,
  pan,
  pitchTempo,
  plus,
  process as processGlyph,
  reverse,
  rotateCcw,
  scissors,
  spectrogram,
  stereo,
  takes as takesGlyph,
  trash,
  tuningFork,
  waveform,
} from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import { createController, formatShortcut } from "@ui-sdk/core";
import {
  type ComponentProps,
  type CSSProperties,
  createContext,
  Fragment,
  memo,
  type ReactNode,
  type RefObject,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toggleVariants } from "@/components/ui/toggle";
import {
  type ArrangementHandlers,
  createArrangementHandlers,
  keyOnMarker,
  markerOnLane,
  moveMarker,
} from "@/models/arrangement";
import {
  AUTOMATION_HEADER_CLASS,
  AUTOMATION_LANE_CLASS,
  AUTOMATION_NAME_CLASS,
  AUTOMATION_REENABLE_CLASS,
  AUTOMATION_ROW_CLASS,
  AUTOMATION_TOGGLE_CLASS,
  AUTOMATION_VALUE_CLASS,
  automationAfter,
  automationToggle,
  bindAutomation,
} from "@/models/arrangement/automation-lane";
import {
  bindClipContent,
  CLIP_CONTENT_CLASS,
  CLIP_TURNS_CLASS,
} from "@/models/arrangement/clip-content";
import { bindClips } from "@/models/arrangement/clip-gestures";
import {
  CLIP_LOOK_CLASS,
  clipLook,
  reachesOf,
} from "@/models/arrangement/clip-look";
import {
  bindClipView,
  CLIP_BRACE_CLASS,
  CLIP_BRACE_EDGE_CLASS,
  CLIP_BRACE_LANE_CLASS,
  CLIP_DETAIL_CLASS,
  CLIP_LOOP_CLASS,
  CLIP_LOOP_LABELS,
  CLIP_LOOP_REGION,
  CLIP_PANEL_BAR_CLASS,
  CLIP_PANEL_BODY_CLASS,
  CLIP_PANEL_BODY_ID,
  CLIP_PANEL_CLASS,
  CLIP_PANEL_HEAD_CLASS,
  CLIP_PANEL_MESSAGE_CLASS,
  CLIP_REGION,
  CLIP_SHADE_CLASS,
  CLIP_TITLE_CLASS,
  CLIP_TRIM_CLASS,
  clipNotesShown,
  clipPanelOf,
  clipPositionOf,
  clipShadeStyles,
  loopClipShown,
  loopFromRegion,
  seekInClip,
  trimFromRegion,
} from "@/models/arrangement/clip-panel";
import {
  HEAD_CORNER_CLASS,
  LOOP_CLASS,
  LOOP_OFF_CLASS,
  METER_START_CLASS,
  nameField,
} from "@/models/arrangement/gestures";
import {
  GROUP_CONTENT_CLASS,
  GROUPED_CLIP_CLASS,
  groupedClips,
} from "@/models/arrangement/group-content";
import { bindLocators } from "@/models/arrangement/locators";
import { bindMeterLane } from "@/models/arrangement/meter-lane";
import { bindRecordingTake } from "@/models/arrangement/recording-take";
import { bindSelection } from "@/models/arrangement/selection-gestures";
import {
  type ArrangementShortcuts,
  arrangementShortcuts,
} from "@/models/arrangement/shortcuts";
import {
  AUDITION_CLASS,
  auditionToggle,
  bindTakes,
  TAKE_HEADER_CLASS,
  TAKE_NAME_CLASS,
  TAKE_ROW_CLASS,
  TAKES_TOGGLE_CLASS,
  takesToggle,
} from "@/models/arrangement/take-gestures";
import {
  bindTracks,
  clipColorOn,
  FOLD_CLASS,
  headerSwitches,
  rowClass,
  rowHeight,
  TRACK_HEADER_CLASS,
  TRACK_NAME_CLASS,
  trackKindLabel,
  trackLook,
  UNDER_TRACKS_CLASS,
} from "@/models/arrangement/track-gestures";
import { bindViewKeys } from "@/models/arrangement/view-keys";
import type { AutomationLane } from "@/models/automation";
import type { TimeAxis } from "@/models/axis";
import type { DeviceChains } from "@/models/chain";
import type { ClipView } from "@/models/clip-view";
import { type Clips, GAIN_RANGE, TRANSPOSE_RANGE } from "@/models/clips";
import { snapPointsOf } from "@/models/clips/clip-drag";
import type { Marker, Markers } from "@/models/markers";
import { bindGrid } from "@/models/menus/grid-menu";
import { bindNoteTools, NOTE_TOOLS_CLASS } from "@/models/menus/note-bar";
import {
  useAxisFrame,
  useTimeAxis,
  useTimeline,
  useTransport,
  useView,
} from "@/models/react";
import type { Item, Sequence, tracksOf } from "@/models/sequence";
import type { Levels } from "@/models/signal/levels";
import {
  type AudioSource,
  beatsOf,
  type Sources,
  TEMPO_RANGE,
  warpMarkersOf,
} from "@/models/sources";
import {
  groupsAround,
  playedLane,
  type Take,
  TRACK_HEIGHT,
  type Track as TrackState,
  type Tracks,
  takeLabel,
} from "@/models/tracks";
import type { Transport } from "@/models/transport";
import { bindTransportKeys } from "@/models/transport/keys";
import { Meter } from "@/registry/bases/audio-ui/elements/meter";
import { ParameterField } from "@/registry/bases/audio-ui/elements/parameter-field";
import { PianoRollStrip } from "@/registry/bases/audio-ui/elements/piano-roll";
import {
  gridLines,
  Timeline,
  TimelineClip,
  TimelineClipFade,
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
} from "@/registry/bases/audio-ui/elements/timeline";
import {
  Waveform,
  WaveformRegion,
  WaveformRegionHandle,
} from "@/registry/bases/audio-ui/elements/waveform";
import {
  ClipSteps,
  PatternMenu,
} from "@/registry/bases/audio-ui/panels/clip-steps";
import { NoteRoll } from "@/registry/bases/audio-ui/panels/note-roll";
import type { ArrangementSession } from "@/registry/lib/arrangement/arrangement-session";
import {
  LISTED_EDITS,
  listedEdit,
  pressedValues,
  valuesText,
} from "@/registry/lib/editing/audio-editor";
import {
  CLIP_EDGE_LABELS,
  type ClipEditor,
  editorPropsOf,
  placeIn,
} from "@/registry/lib/editing/clip-editor";
import { cn } from "@/registry/lib/utils";
import {
  type WaveformApi,
  type WaveformMarker,
  waveformShortcuts,
} from "@/registry/primitives/waveform/core";

type Track = ReturnType<typeof tracksOf>[number];

/** The width of the track headers in an arrangement `width` px wide, what the lanes start after: less in a narrow one. `FRAME_CLASS` is the same in CSS. */
export const headerWidth = (width: number) =>
  Math.min(220, Math.max(128, width * 0.3));

/** What an arrangement is in: a container, the width of its track headers set from its own. */
const FRAME_CLASS =
  "@container [--timeline-header-width:clamp(128px,30cqw,220px)]";

/** As wide as the track headers. */
const HEADER_CLASS = "w-(--timeline-header-width)";

/** The track headers' column where there is no track: under the last one, and beside the time. */
const COLUMN_CLASS =
  "sticky left-0 z-20 shrink-0 border-foreground/20 border-e bg-background";

/** The head: over the track headers' column the grid's menu, then the start's signature and tempo beside the ruler, which their bindings draw; and its lanes. */
function HeadRow({
  children,
  meterStart,
}: {
  children: ReactNode;
  meterStart: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div className="sticky top-0 z-40 flex w-max min-w-full shrink-0 border-foreground/20 border-b bg-background">
      <div className={cn(HEADER_CLASS, HEAD_CORNER_CLASS)}>
        <div className="flex grow border-b" data-grid-menu="" />
        <div className={METER_START_CLASS} ref={meterStart} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}

/** A name typed into a marker, in the field the other frameworks use: Enter or leaving it keeps the name, Escape gives it up. */
function MarkerName({
  name,
  onDone,
}: {
  name: string;
  onDone: (name: string | undefined) => void;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const latest = useRef(onDone);
  latest.current = onDone;
  useEffect(() => {
    // The field is made once; what it reports goes to the latest callback.
    if (host.current && !host.current.firstChild) {
      nameField(host.current, name, (kept) => latest.current(kept));
    }
  }, [name]);
  return <span className="contents" ref={host} />;
}

/**
 * A marker on its lane. A drag moves it, and so do the arrows (a beat, a bar
 * with Shift), a drag one step of undo; a double-click or Enter names it;
 * Delete takes it away. The markers can refuse each of those, and say who made
 * them.
 */
function MarkerMark({
  marker,
  markers,
  place,
}: {
  marker: Marker;
  markers: Markers;
  place: string;
}) {
  const [naming, setNaming] = useState(false);
  const onValueChange = useCallback(
    (
      value: number,
      details: { cancel: () => void; reason: string; source?: string }
    ) => moveMarker(markers, marker.id, value, details),
    [marker.id, markers]
  );
  // A drag let go is one step of undo.
  const onValueCommit = useCallback(() => markers.end(), [markers]);
  const startNaming = useCallback(() => setNaming(true), []);
  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLElement>) =>
      keyOnMarker(markers, event, marker, startNaming),
    [marker, markers, startNaming]
  );
  const onDoubleClick = useCallback(() => setNaming(true), []);
  const onDone = useCallback(
    (name: string | undefined) => {
      setNaming(false);
      if (name !== undefined && name.trim() !== marker.name) {
        markers.rename(marker.id, name, {
          reason: "rename",
          source: "keyboard",
        });
      }
    },
    [marker.id, marker.name, markers]
  );
  return (
    <TimelineMark
      aria-label={`Marker ${marker.name}, ${place}`}
      className="pointer-events-auto z-10 cursor-ew-resize border-s-2 border-foreground pe-1.5 font-medium outline-none focus-visible:bg-accent"
      data-marker={marker.id}
      mark={`marker-${marker.id}`}
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
      onValueChange={onValueChange}
      onValueCommit={onValueCommit}
      role="button"
      tabIndex={0}
      value={marker.at}
    >
      {naming ? <MarkerName name={marker.name} onDone={onDone} /> : marker.name}
    </TimelineMark>
  );
}

/**
 * What a track's channel sends on, down its header's right edge, a thin pair
 * (MIX-022): left to the mixer to read out, so hidden from a screen reader.
 */
function HeaderMeter({ levels }: { levels: Levels }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-1 end-0.5 flex"
      data-agent-hidden=""
      data-part="track-meter"
    >
      <Meter
        className="gap-px data-[orientation=vertical]:h-full data-[orientation=vertical]:[--meter-thickness:2px]"
        max={6}
        min={-60}
        peakMarks="hidden"
        scale="iec"
        size="sm"
        source={levels.source}
        warnThreshold={-6}
      />
    </div>
  );
}

/**
 * The timeline over the arrangement's axis, and a lane under its grid's lines.
 * Each follows the axis by itself: a grid that changes as a zoom goes on
 * renders these alone, and none of the rows and clips they hold.
 */
function AxisTimeline({
  axis,
  snapPoints,
  snapStep,
  ...props
}: ComponentProps<typeof Timeline> & { axis: TimeAxis }) {
  const { snap, timeline } = useTimeAxis(axis, snapStep);
  return (
    <Timeline
      {...props}
      {...timeline}
      snapPoints={snap ? snapPoints : undefined}
    />
  );
}

function GridLane({
  axis,
  ...props
}: Omit<
  ComponentProps<typeof TimelineLane>,
  "className" | "gridStep" | "ref"
> & {
  axis: TimeAxis;
}) {
  // It reads the axis as it renders, which changes in place.
  "use no memo";

  const lane = useRef<HTMLDivElement>(null);
  // Written on the lane itself: a zoom that changes the grid's step renders no lane.
  useEffect(() => {
    const draw = () => {
      const size = gridLines(axis.state().lines)?.backgroundSize;
      if (lane.current && size) {
        lane.current.style.backgroundSize = String(size);
      }
    };
    draw();
    return axis.subscribe(draw);
  }, [axis]);
  return (
    <TimelineLane
      className="h-auto flex-1 border-b-0"
      gridStep={axis.state().lines}
      ref={lane}
      {...props}
    />
  );
}

/** One track: its header with its fold, its name, mute, solo and arm, its meter, and its lane of clips. */
function TrackRow({
  axis,
  children,
  depth,
  levels,
  on,
  automatable,
  own,
  silent,
  track,
}: {
  /** Whether it has parameters to automate: a MIDI track with no output and no device has none, and no automation button. */
  automatable: boolean;
  axis: TimeAxis;
  /** What a group's lane shows: its tracks' clips. */
  children?: ReactNode;
  /** How many groups it is in. */
  depth: number;
  /** What its channel sends on, metered in its header. */
  levels?: Levels;
  on: Pick<ArrangementHandlers, "onResize" | "onResized">;
  /** What the tracks hold of it: its name, its colour, its height and its switches, which `bindTracks` presses. */
  own: TrackState;
  /** Not heard: muted, or another is soloed. */
  silent: boolean;
  track: Track;
}) {
  const onHeightChange = useCallback(
    (next: number | undefined, details: { event?: Event; source?: string }) =>
      on.onResize(track.id, next, details),
    [on, track.id]
  );
  const folded = own.folded === true;
  const toggle = takesToggle(own);
  const shown = automationToggle(own);
  return (
    <TimelineTrack
      aria-label={own.name}
      className={rowClass(own)}
      data-folded={folded ? "" : undefined}
      data-silent={silent ? "" : undefined}
      height={rowHeight(own)}
      maxHeight={TRACK_HEIGHT.max}
      minHeight={TRACK_HEIGHT.min}
      onHeightChange={onHeightChange}
      onHeightCommitted={on.onResized}
      role="group"
      step={TRACK_HEIGHT.step}
      track={track.id}
    >
      <TimelineTrackHeader
        className={TRACK_HEADER_CLASS}
        style={trackLook(own, depth) as CSSProperties}
      >
        <button
          aria-expanded={!folded}
          aria-label={`Fold ${own.name}`}
          className={cn(
            toggleVariants({ size: "sm", variant: "default" }),
            FOLD_CLASS,
            "size-6 min-w-6 px-0"
          )}
          data-slot="toggle"
          data-track-action="fold"
          type="button"
        >
          <GlyphIcon className="size-4 shrink-0" glyph={chevronRight} />
        </button>
        <button
          aria-description={trackKindLabel(own)}
          className={TRACK_NAME_CLASS}
          data-track-label=""
          type="button"
        >
          {own.name}
        </button>
        {toggle ? (
          <button
            aria-expanded={toggle.expanded}
            aria-label={toggle.label}
            className={cn(
              toggleVariants({ size: "sm", variant: "default" }),
              TAKES_TOGGLE_CLASS
            )}
            data-slot="toggle"
            data-take-action="toggle"
            type="button"
          >
            <GlyphIcon className="size-4 shrink-0" glyph={takesGlyph} />
          </button>
        ) : null}
        {automatable ? (
          <button
            aria-expanded={shown.expanded}
            aria-label={shown.label}
            className={cn(
              toggleVariants({ size: "sm", variant: "default" }),
              AUTOMATION_TOGGLE_CLASS
            )}
            data-automation-action="toggle"
            data-slot="toggle"
            type="button"
          >
            <GlyphIcon className="size-4 shrink-0" glyph={automationGlyph} />
          </button>
        ) : null}
        {headerSwitches(own).map((each) => (
          <button
            aria-label={each.label}
            aria-pressed={each.pressed}
            className={cn(
              toggleVariants({ size: "sm", variant: "outline" }),
              "size-6 min-w-6 px-0",
              each.tone
            )}
            data-pressed={each.pressed ? "" : undefined}
            data-slot="toggle"
            data-track-action={each.action}
            key={each.action}
            type="button"
          >
            {"glyph" in each ? (
              <GlyphIcon className="size-4 shrink-0" glyph={each.glyph} />
            ) : (
              each.text
            )}
          </button>
        ))}
        {levels ? <HeaderMeter levels={levels} /> : null}
      </TimelineTrackHeader>
      <GridLane axis={axis} data-track={track.id}>
        <TimelinePlayhead />
        {children}
        <LaneClips clips={track.clips} label={own.name} own={own} />
      </GridLane>
      {folded ? null : (
        <TimelineTrackResizeHandle aria-label={`${own.name} height`} />
      )}
    </TimelineTrack>
  );
}

/** What the tracks of a group play, small, in the group's own lane: their clips are theirs to edit. */
function GroupContent({
  group,
  items,
  tracks,
}: {
  group: string;
  items: readonly Item[];
  tracks: readonly TrackState[];
}) {
  return (
    <div aria-hidden="true" className={GROUP_CONTENT_CLASS}>
      {groupedClips(tracks, group, items).map((clip) => (
        <span
          className={GROUPED_CLIP_CLASS}
          data-muted={clip.muted ? "" : undefined}
          key={clip.id}
          style={clip.style as CSSProperties}
        />
      ))}
    </div>
  );
}

/** How far each clip's edges reach in what it plays, by its id: see `reachesOf`. */
const ClipReaches = createContext<ReadonlyMap<string, number>>(new Map());
/** Where Delete puts a fade back, by where the clip starts: 4 ms at the tempo there (CLP-006). */
const EdgeFade = createContext<(at: number) => number>(() => 0);

/**
 * A clip of a lane, named after it: with no colour of its own it wears its
 * track's; its edges held by its source while it plays it once, backwards when
 * it is reversed; fades on a sound's alone, since notes have none. A drag and
 * an edit render the clips they change, whatever the lane holds, and a press
 * renders none: the timeline follows the selection.
 */
const LaneClip = memo(function ClipDrawn({
  clip,
  defaultFade,
  label,
  own,
  sourceLength,
}: {
  clip: Track["clips"][number];
  /** Where Delete puts a fade back, on a sound. */
  defaultFade?: number;
  label: string;
  own: TrackState;
  /** How far its edges reach in what it plays, when it plays it once. */
  sourceLength?: number;
}) {
  const sound = (own.kind ?? "audio") === "audio";
  const { title, ...look } = clipLook({
    ...clip,
    color: clipColorOn(clip, own),
  });
  return (
    <TimelineClip
      {...look}
      aria-label={`${label}, ${title}`}
      className={CLIP_LOOK_CLASS}
      clip={clip.id}
      defaultFade={defaultFade}
      reversed={clip.reversed}
      sourceLength={sourceLength}
      value={clip.value}
    >
      <div className={CLIP_CONTENT_CLASS} data-clip-content={clip.id} />
      <div className={CLIP_TURNS_CLASS} data-clip-turns={clip.id} />
      <TimelineClipHeader>{title}</TimelineClipHeader>
      {sound ? <TimelineClipFade edge="in" /> : null}
      {sound ? <TimelineClipFade edge="out" /> : null}
      <TimelineClipHandle aria-label={`${clip.name} start`} edge="start" />
      <TimelineClipHandle aria-label={`${clip.name} end`} edge="end" />
      {sound ? (
        <TimelineClipFadeHandle aria-label={`${clip.name} fade in`} edge="in" />
      ) : null}
      {sound ? (
        <TimelineClipFadeHandle
          aria-label={`${clip.name} fade out`}
          edge="out"
        />
      ) : null}
    </TimelineClip>
  );
});

/** A lane's clips. */
function LaneClips({
  clips,
  label,
  own,
}: {
  clips: Track["clips"];
  /** The lane's name: its track's, or its take lane's. */
  label: string;
  own: TrackState;
}) {
  const reaches = use(ClipReaches);
  const edgeFade = use(EdgeFade);
  const sound = (own.kind ?? "audio") === "audio";
  return clips.map((clip) => (
    <LaneClip
      clip={clip}
      defaultFade={sound ? edgeFade(clip.value.start) : undefined}
      key={clip.id}
      label={label}
      own={own}
      sourceLength={reaches.get(clip.id)}
    />
  ));
}

/** A take lane of a track: its header with its name, and its lane of clips, which `bindTakes` draws what the track plays from in. */
function TakeRow({
  axis,
  depth,
  lane,
  on,
  owner,
  take,
}: {
  axis: TimeAxis;
  depth: number;
  lane: Track;
  on: Pick<ArrangementHandlers, "onResize" | "onResized">;
  owner: TrackState;
  take: Take;
}) {
  const label = takeLabel(owner, take);
  const alone = auditionToggle(owner, take);
  const onHeightChange = useCallback(
    (next: number | undefined, details: { event?: Event; source?: string }) =>
      on.onResize(take.id, next, details),
    [on, take.id]
  );
  return (
    <TimelineTrack
      aria-label={label}
      className={TAKE_ROW_CLASS}
      data-auditioned={alone.pressed ? "" : undefined}
      data-take-of={owner.id}
      height={take.height}
      maxHeight={TRACK_HEIGHT.max}
      minHeight={TRACK_HEIGHT.min}
      onHeightChange={onHeightChange}
      onHeightCommitted={on.onResized}
      role="group"
      step={TRACK_HEIGHT.step}
      track={take.id}
    >
      <TimelineTrackHeader
        className={TAKE_HEADER_CLASS}
        style={trackLook(owner, depth) as CSSProperties}
      >
        <button className={TAKE_NAME_CLASS} data-take-label="" type="button">
          {take.name}
        </button>
        <button
          aria-label={alone.label}
          aria-pressed={alone.pressed}
          className={cn(
            toggleVariants({ size: "sm", variant: "outline" }),
            AUDITION_CLASS
          )}
          data-pressed={alone.pressed ? "" : undefined}
          data-slot="toggle"
          data-take-action="audition"
          type="button"
        >
          <GlyphIcon className="size-4 shrink-0" glyph={headphones} />
        </button>
      </TimelineTrackHeader>
      <GridLane axis={axis} data-track={take.id}>
        <TimelinePlayhead />
        <LaneClips clips={lane.clips} label={label} own={owner} />
      </GridLane>
      <TimelineTrackResizeHandle aria-label={`${label} height`} />
    </TimelineTrack>
  );
}

/** An automation lane of a track: its header with its parameter and its value at the position, and its lane, which `bindAutomation` draws the line in. */
function AutomationRow({
  axis,
  depth,
  lane,
  on,
}: {
  axis: TimeAxis;
  depth: number;
  lane: AutomationLane;
  on: Pick<ArrangementHandlers, "onResize" | "onResized">;
}) {
  const label = `${lane.track.name}, ${lane.parameter.label}`;
  const onHeightChange = useCallback(
    (next: number | undefined, details: { event?: Event; source?: string }) =>
      on.onResize(lane.id, next, details),
    [on, lane.id]
  );
  return (
    <TimelineTrack
      aria-label={label}
      className={AUTOMATION_ROW_CLASS}
      data-automation-of={lane.track.id}
      height={lane.height}
      maxHeight={TRACK_HEIGHT.max}
      minHeight={TRACK_HEIGHT.min}
      onHeightChange={onHeightChange}
      onHeightCommitted={on.onResized}
      role="group"
      step={TRACK_HEIGHT.step}
      track={lane.id}
    >
      <TimelineTrackHeader
        className={AUTOMATION_HEADER_CLASS}
        style={trackLook(lane.track, depth) as CSSProperties}
      >
        <button
          aria-haspopup="menu"
          className={AUTOMATION_NAME_CLASS}
          data-automation-label=""
          type="button"
        >
          {lane.parameter.label}
        </button>
        <span className={AUTOMATION_VALUE_CLASS} data-automation-value="" />
        <button
          aria-label="Re-enable automation"
          className={cn(
            toggleVariants({ size: "sm", variant: "default" }),
            AUTOMATION_REENABLE_CLASS
          )}
          data-automation-reenable=""
          type="button"
        >
          <GlyphIcon className="size-4 shrink-0" glyph={rotateCcw} />
        </button>
      </TimelineTrackHeader>
      <GridLane axis={axis}>
        <TimelinePlayhead />
        <div className={AUTOMATION_LANE_CLASS} data-automation-lane={lane.id} />
      </GridLane>
      <TimelineTrackResizeHandle aria-label={`${label} height`} />
    </TimelineTrack>
  );
}

/** Two stretches of beats alike, or both none: a new array of the same stretch draws nothing again. */
const sameStretch = (
  a: readonly [number, number] | undefined,
  b: readonly [number, number] | undefined
) =>
  a === b ||
  (a !== undefined && b !== undefined && a[0] === b[0] && a[1] === b[1]);

/**
 * A MIDI clip's notes in the note roll, over the span of its source, the transport's playhead across them; over them, its brace while the clip loops, else its region, whose edges trim it; what it does not play shaded.
 * Drawn again only when what it is given changes: the arrangement draws again on a play or a stop, and the notes of a long clip are many (#1012).
 */
const ClipNotes = memo(
  ClipNotesOf,
  (before, after) =>
    before.clipView === after.clipView &&
    before.onCommit === after.onCommit &&
    before.onLoop === after.onLoop &&
    before.onTrim === after.onTrim &&
    before.position === after.position &&
    sameStretch(before.loop, after.loop) &&
    sameStretch(before.window, after.window)
);

function ClipNotesOf({
  clipView,
  loop,
  onCommit,
  onLoop,
  onTrim,
  position,
  window,
}: {
  clipView: ClipView;
  /** The stretch of its source the clip loops, in beats: none while it plays once. */
  loop: readonly [number, number] | undefined;
  /** A drag of the brace or of the region ends: one step. */
  onCommit: () => void;
  onLoop: (
    value: readonly [number, number],
    details: { reason?: string }
  ) => void;
  onTrim: (
    value: readonly [number, number],
    details: { reason?: string }
  ) => void;
  /** The transport's position in the clip's source, in beats. */
  position: ReturnType<typeof clipPositionOf>;
  /** The stretch of its source the clip plays, in beats. */
  window: readonly [number, number] | undefined;
}) {
  const { step } = clipView.notes.spec;
  // What the clip does not play, shaded over its notes: outside its loop while it loops, as in Vue and on the web.
  const played = loop ?? window;
  const shade = played ? clipShadeStyles(played) : undefined;
  return (
    <NoteRoll
      editor={clipView}
      grid={
        shade ? (
          <>
            <div
              aria-hidden="true"
              className={CLIP_SHADE_CLASS}
              data-clip-shade="before"
              style={shade.before}
            />
            <div
              aria-hidden="true"
              className={CLIP_SHADE_CLASS}
              data-clip-shade="after"
              style={shade.after}
            />
          </>
        ) : null
      }
      position={position}
      top={
        <>
          {loop ? (
            <PianoRollStrip sticky="top">
              <TimelineLane
                aria-label="Clip loop"
                className={CLIP_BRACE_LANE_CLASS}
              >
                <TimelineRegion
                  className={LOOP_CLASS}
                  minLength={step}
                  onValueChange={onLoop}
                  onValueCommit={onCommit}
                  region={CLIP_LOOP_REGION}
                  value={loop}
                >
                  <TimelineRegionHandle
                    aria-label={CLIP_LOOP_LABELS.start}
                    edge="start"
                  />
                  <TimelineRegionHandle
                    aria-label={CLIP_LOOP_LABELS.end}
                    edge="end"
                  />
                </TimelineRegion>
              </TimelineLane>
            </PianoRollStrip>
          ) : null}
          {!loop && window ? (
            <PianoRollStrip sticky="top">
              <TimelineLane aria-label="Clip" className={CLIP_BRACE_LANE_CLASS}>
                <TimelineRegion
                  className={CLIP_TRIM_CLASS}
                  minLength={step}
                  onValueChange={onTrim}
                  onValueCommit={onCommit}
                  region={CLIP_REGION}
                  value={window}
                >
                  <TimelineRegionHandle
                    aria-label={CLIP_EDGE_LABELS.start}
                    edge="start"
                  />
                  <TimelineRegionHandle
                    aria-label={CLIP_EDGE_LABELS.end}
                    edge="end"
                  />
                </TimelineRegion>
              </TimelineLane>
            </PianoRollStrip>
          ) : null}
        </>
      }
    />
  );
}

type SoundCommands = ReturnType<typeof createController<WaveformApi>>;

/** The edits of the selection an audio clip's right-click holds, each the waveform's own, by its key too. */
const SOUND_TOOLS = [
  {
    glyph: scissors,
    keys: waveformShortcuts.cut,
    label: "Cut",
    run: (commands: SoundCommands) => commands.cutSelection(),
  },
  {
    glyph: copy,
    keys: waveformShortcuts.copy,
    label: "Copy",
    run: (commands: SoundCommands) => commands.copySelection(),
  },
  {
    glyph: clipboard,
    keys: waveformShortcuts.paste,
    label: "Paste",
    run: (commands: SoundCommands) => commands.paste(),
  },
  {
    glyph: trash,
    keys: waveformShortcuts.remove,
    label: "Delete",
    run: (commands: SoundCommands) => commands.removeSelection(),
  },
  {
    glyph: fit,
    keys: waveformShortcuts.crop,
    label: "Crop",
    run: (commands: SoundCommands) => commands.cropSelection(),
  },
] as const;

/** A fade as long as the selection: the waveform holds it to the selection's length. */
const WHOLE = Number.MAX_VALUE;

/** The fades and levels of the selection the right-click holds under its edits, each asked of the waveform. */
const SOUND_LEVELS = [
  {
    glyph: fade,
    label: "Fade in",
    run: (commands: SoundCommands) => commands.fade("in", WHOLE),
  },
  {
    glyph: fade,
    label: "Fade out",
    run: (commands: SoundCommands) => commands.fade("out", WHOLE),
  },
  {
    glyph: plus,
    label: "Louder",
    run: (commands: SoundCommands) => commands.gain(3),
  },
  {
    glyph: minus,
    label: "Quieter",
    run: (commands: SoundCommands) => commands.gain(-3),
  },
] as const;

type SoundEdit = (typeof SOUND_TOOLS)[number] | (typeof SOUND_LEVELS)[number];

/** Runs an edit; with nothing selected, on what the clip plays, its loop or its stretch, as its frame shows. */
function editSound(
  tool: SoundEdit,
  commands: SoundCommands,
  editor: ClipEditor
) {
  try {
    tool.run(commands);
  } catch (error) {
    const sound = editor.sound();
    if (tool.label === "Paste" || !sound) {
      throw error;
    }
    commands.select(sound.loop ?? sound.window);
    tool.run(commands);
  }
}

/** What a sound tool's item runs: its edit on the waveform, saying why it could not. */
function soundEdit(
  tool: SoundEdit,
  commands: SoundCommands,
  editor: ClipEditor,
  onSaid: (said: string) => void
) {
  return () => {
    try {
      editSound(tool, commands, editor);
      onSaid("");
    } catch (error) {
      onSaid(error instanceof Error ? error.message : String(error));
    }
  };
}

/** A gain said with its sign: +3.0, -6.0. */
const SIGNED: Intl.NumberFormatOptions = { signDisplay: "exceptZero" };

/** The numbers a clip's bar sets: a sound's gain, in dB, how far notes are transposed, in semitones, and how much they swing, in percent. */
const CLIP_NUMBERS = {
  gain: {
    label: "Gain",
    precision: 1,
    range: GAIN_RANGE,
    signed: true,
    step: 0.1,
    unit: "dB",
  },
  swing: {
    label: "Swing",
    precision: 0,
    range: [0, 100],
    signed: false,
    step: 1,
    unit: "%",
  },
  transpose: {
    label: "Transpose",
    precision: 0,
    range: TRANSPOSE_RANGE,
    signed: true,
    step: 1,
    unit: "st",
  },
} as const;

/** A number in the clip's bar, flat as the bar's buttons: the bar's height, a tint under the pointer, its name as they write theirs. */
const CLIP_NUMBER_CLASS =
  "h-full w-32 shrink-0 self-stretch rounded-none border-0 bg-transparent shadow-none hover:bg-muted dark:bg-transparent has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring has-[input:focus-visible]:ring-inset [&_[data-slot=input-group-addon]_span]:text-xs [&_[data-slot=input-group-addon]_span]:normal-case [&_[data-slot=input-group-addon]_span]:tracking-normal";

/**
 * A number of the clip shown, in its bar: dragged or typed, it is written
 * once the gesture ends, one step of the history.
 */
function ClipNumber({
  clipView,
  clips,
  field,
  sequence,
}: {
  clipView: ClipView;
  clips: Clips;
  field: keyof typeof CLIP_NUMBERS;
  sequence: Sequence;
}) {
  const items = useSyncExternalStore(
    sequence.subscribe,
    sequence.get,
    sequence.get
  );
  const { label, precision, range, signed, step, unit } = CLIP_NUMBERS[field];
  const id = clipView.shown()?.id;
  const value = items.find((item) => item.id === id)?.[field] ?? 0;
  const [moving, setMoving] = useState<number | null>(null);
  const commit = useCallback(
    (next: number) => {
      setMoving(null);
      if (id && next !== value) {
        clips[field](next, [id], { source: "keyboard" });
      }
    },
    [clips, field, id, value]
  );
  return (
    <ParameterField
      className={cn(CLIP_NUMBER_CLASS, field === "swing" && "w-24")}
      format={signed ? SIGNED : undefined}
      label={label}
      max={range[1]}
      min={range[0]}
      onValueChange={setMoving}
      onValueCommit={commit}
      precision={precision}
      size="sm"
      step={step}
      unit={unit}
      value={moving ?? value}
    />
  );
}

/** How the clip's sound plays at the song's tempo, as its warp menu names it. */
const WARPS = [
  { label: "Repitch", value: "repitch" },
  { label: "Beats", value: "beats" },
  { label: "Tones", value: "tones" },
] as const;

/** The clip shown, as its bar reads it: what it plays and how. */
function useShownClip(clipView: ClipView, sequence: Sequence) {
  const items = useSyncExternalStore(
    sequence.subscribe,
    sequence.get,
    sequence.get
  );
  const id = clipView.shown()?.id;
  return items.find((item) => item.id === id);
}

/** Why the last edit of the sound could not be made, while the clip it was asked of is `shown`, and what says it. */
function useSoundSaid(clipView: ClipView, shown: string | undefined) {
  const [last, setLast] = useState<{ clip?: string; why: string }>({ why: "" });
  const say = useCallback(
    (why: string) => setLast({ clip: clipView.shown()?.id, why }),
    [clipView]
  );
  return [last.clip === shown ? last.why : "", say] as const;
}

/** How the clip's sound plays at the song's tempo, as a menu in its bar, one step of undo. */
function WarpMenu({
  clipView,
  clips,
  sequence,
}: {
  clipView: ClipView;
  clips: Clips;
  sequence: Sequence;
}) {
  const clip = useShownClip(clipView, sequence);
  const shown = WARPS.find((each) => each.value === clip?.warp) ?? WARPS[0];
  const pick = useCallback(
    (value: string) => {
      if (clip) {
        clips.warp(value, [clip.id], { source: "mouse" });
      }
    },
    [clip, clips]
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Warp: ${shown.label}`}
        className={CLIP_LOOP_CLASS}
        data-agent-hidden=""
      >
        <GlyphIcon className="size-4 shrink-0" glyph={pitchTempo} />
        {shown.label}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        aria-label="Warp"
        className="w-auto min-w-40"
        data-agent-hidden=""
      >
        <DropdownMenuRadioGroup onValueChange={pick} value={shown.value}>
          {WARPS.map((each) => (
            <DropdownMenuRadioItem
              closeOnSelect
              key={each.value}
              value={each.value}
            >
              {each.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The steps a clip of notes swings by, as its menu names them. */
const SWING_STEPS = [
  { label: "1/16", name: "Sixteenths", value: "0.25" },
  { label: "1/8", name: "Eighths", value: "0.5" },
] as const;

/** The step the clip's notes swing by, sixteenths or eighths, as a menu in its bar, one step of undo. */
function SwingStepMenu({
  clipView,
  clips,
  sequence,
}: {
  clipView: ClipView;
  clips: Clips;
  sequence: Sequence;
}) {
  const clip = useShownClip(clipView, sequence);
  const shown =
    SWING_STEPS.find((each) => Number(each.value) === clip?.swingStep) ??
    SWING_STEPS[0];
  const pick = useCallback(
    (value: string) => {
      if (clip) {
        clips.swing(
          clip.swing ?? 0,
          [clip.id],
          { source: "mouse" },
          Number(value)
        );
      }
    },
    [clip, clips]
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Swing by: ${shown.name}`}
        className={CLIP_LOOP_CLASS}
        data-agent-hidden=""
      >
        {shown.label}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        aria-label="Swing by"
        className="w-auto min-w-40"
        data-agent-hidden=""
      >
        <DropdownMenuRadioGroup onValueChange={pick} value={shown.value}>
          {SWING_STEPS.map((each) => (
            <DropdownMenuRadioItem
              closeOnSelect
              key={each.value}
              value={each.value}
            >
              {each.name}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The tempo the clip's sound is counted at, in its bar: typed or dragged, it is set once the gesture ends, one step of the history. */
function SoundTempo({
  clipView,
  sequence,
  sources,
}: {
  clipView: ClipView;
  sequence: Sequence;
  sources: Sources;
}) {
  const clip = useShownClip(clipView, sequence);
  const all = useSyncExternalStore(sources.subscribe, sources.get, sources.get);
  const sound = all.find(
    (each) => each.id === clip?.source && each.kind === "audio"
  ) as AudioSource | undefined;
  const [moving, setMoving] = useState<number | null>(null);
  const commit = useCallback(
    (next: number) => {
      setMoving(null);
      if (sound && next !== sound.tempo) {
        sources.tempo(sound.id, next, { source: "keyboard" });
      }
    },
    [sound, sources]
  );
  return sound ? (
    <ParameterField
      className={CLIP_NUMBER_CLASS}
      label="Tempo"
      max={TEMPO_RANGE[1]}
      min={TEMPO_RANGE[0]}
      onValueChange={setMoving}
      onValueCommit={commit}
      precision={2}
      size="sm"
      step={0.01}
      unit="BPM"
      value={moving ?? sound.tempo}
    />
  ) : null;
}

/** How the clip's sound plays at the song's tempo, in its bar: the tempo it is counted at, its warp and, in Beats or Tones, how far it transposes; in Repitch its pitch is its speed's. */
function SoundPlaying({
  clipView,
  clips,
  sequence,
  sources,
}: {
  clipView: ClipView;
  clips: Clips;
  sequence: Sequence;
  sources: Sources;
}) {
  const warped =
    (useShownClip(clipView, sequence)?.warp ?? "repitch") !== "repitch";
  return (
    <>
      <SoundTempo clipView={clipView} sequence={sequence} sources={sources} />
      <WarpMenu clips={clips} clipView={clipView} sequence={sequence} />
      {warped ? (
        <ClipNumber
          clips={clips}
          clipView={clipView}
          field="transpose"
          sequence={sequence}
        />
      ) : null}
    </>
  );
}

/**
 * The warp markers of the clip's sound, as its waveform's markers, each named
 * by the beat it is on: one put on the sound pins it on the step of the
 * arrangement nearest, one dragged pins another second of it there, one taken
 * away lets the sound around it stretch evenly. One step each.
 */
function useWarpMarkers(
  clipView: ClipView,
  sequence: Sequence,
  sources: Sources
) {
  const clip = useShownClip(clipView, sequence);
  const all = useSyncExternalStore(sources.subscribe, sources.get, sources.get);
  const sound = all.find(
    (each) => each.id === clip?.source && each.kind === "audio"
  ) as AudioSource | undefined;
  const pins = useMemo(() => (sound ? warpMarkersOf(sound) : []), [sound]);
  const markers = useMemo(
    () =>
      pins.map(({ beat, second }) => ({
        id: `warp-${beat}`,
        label: clipView.nameOf(beat),
        time: second,
      })),
    [clipView, pins]
  );
  const onMarkersChange = useCallback(
    (next: readonly WaveformMarker[], details: { reason?: string }) => {
      // An edit of the sound moves the waveform's markers: the warp stays on its beats.
      if (!sound || details.reason === "edit") {
        return;
      }
      const origin = { source: "mouse" } as const;
      const { step } = sequence.spec;
      const was = new Map(
        markers.map((marker, index) => [marker.id, pins[index]])
      );
      for (const marker of next) {
        const pinned = was.get(marker.id);
        if (!pinned) {
          const beat = Math.round(beatsOf(sound, marker.time) / step) * step;
          sources.pin(sound.id, marker.time, beat, origin);
        } else if (marker.time !== pinned.second) {
          sources.pin(sound.id, marker.time, pinned.beat, origin);
        }
      }
      const kept = new Set(next.map((marker) => marker.id));
      for (const [id, pinned] of was) {
        if (pinned && !kept.has(id)) {
          sources.unpin(sound.id, pinned.beat, origin);
        }
      }
    },
    [markers, pins, sequence, sound, sources]
  );
  return sound ? { markers, onMarkersChange } : {};
}

/** The ways the clip's sound is drawn, as the waveform names them. */
const SOUND_VIEWS = [
  { glyph: waveform, label: "Wave", value: "wave" },
  { glyph: spectrogram, label: "Spectrogram", value: "spectrogram" },
  { glyph: midiNotes, label: "Notes", value: "notes" },
] as const;

/** The view of the clip's sound, as a menu in its bar: the one shown named on its button. */
function SoundViewMenu({ editor }: { editor: ClipEditor }) {
  const look = useSyncExternalStore(editor.subscribe, editor.look, editor.look);
  const shown =
    SOUND_VIEWS.find((view) => view.value === look.view) ?? SOUND_VIEWS[0];
  const turn = useCallback(
    (value: string) => {
      const view = SOUND_VIEWS.find((one) => one.value === value);
      if (view) {
        editor.turn({ view: view.value });
      }
    },
    [editor]
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`View: ${shown.label}`}
        className={CLIP_LOOP_CLASS}
        data-agent-hidden=""
      >
        <GlyphIcon className="size-4 shrink-0" glyph={shown.glyph} />
        {shown.label}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        aria-label="View"
        className="w-auto min-w-40"
        data-agent-hidden=""
      >
        <DropdownMenuRadioGroup onValueChange={turn} value={shown.value}>
          {SOUND_VIEWS.map((view) => (
            <DropdownMenuRadioItem
              closeOnSelect
              key={view.value}
              value={view.value}
            >
              <GlyphIcon className="size-4 shrink-0" glyph={view.glyph} />
              {view.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

type Glyph = typeof reverse;

/** A process of the clip's sound: an edit of the engine's list, at its first values, or at each of a few, named or said as the list says them. */
interface SoundProcess {
  glyph: Glyph;
  label?: string;
  name: string;
  /** The names of `values`, in their order, where their own words say less. */
  names?: readonly string[];
  values?: readonly (readonly (number | string)[])[];
}

/** The semitones the Process menu shifts a pitch by. */
const PITCHES = [-12, -7, -5, -1, 1, 5, 7, 12];

/** What the clip view's Process menu makes of the sound, over the selection or what the clip plays. */
const SOUND_PROCESSES: readonly SoundProcess[] = [
  { glyph: reverse, name: "reverse" },
  { glyph: normalize, name: "normalize" },
  { glyph: duplicate, name: "repeat", values: [[1], [2], [3]] },
  {
    glyph: insertTime,
    label: "Add silence",
    name: "pad",
    names: ["1 s before", "1 s after", "1 s before and after"],
    values: [
      [1, 0],
      [0, 1],
      [1, 1],
    ],
  },
  {
    glyph: pan,
    name: "pan",
    names: ["Left", "Half left", "Half right", "Right"],
    values: [[-1], [-0.5], [0.5], [1]],
  },
  { glyph: bitcrusher, name: "dither", values: [[8], [12], [16]] },
  {
    glyph: pitchTempo,
    name: "stretch",
    values: [[0.5], [0.75], [1.5], [2]],
  },
  {
    glyph: tuningFork,
    name: "pitch",
    names: PITCHES.map(
      (semitones) => `${semitones > 0 ? "+" : "−"}${Math.abs(semitones)} st`
    ),
    values: PITCHES.map((semitones) => [semitones]),
  },
  { glyph: fastForward, name: "speed", values: [[0.5], [0.75], [1.5], [2]] },
];

/** The kinds of the engine's list the Process menu holds whole, each edit at its first values: those it can make from a menu. */
const PROCESS_KINDS = [
  { glyph: lowpass, kind: "Filter" },
  { glyph: rotateCcw, kind: "Repair" },
].map(({ glyph, kind }) => ({
  edits: LISTED_EDITS.filter((edit) => edit.kind === kind && !edit.learns),
  glyph,
  kind,
}));

/**
 * Process, as a menu in the clip's bar: the engine's edits of the sound,
 * made over the selection, or what the clip plays, one step of undo each;
 * why one could not be made is said in the bar.
 */
function SoundProcessMenu({
  editor,
  onSaid,
}: {
  editor: ClipEditor;
  onSaid: (said: string) => void;
}) {
  const run = (name: string, values?: readonly (number | string)[]) => () => {
    editor
      .process(name, values)
      .then((done) => onSaid(done.ok ? "" : (done.error ?? "")))
      .catch((error: unknown) => onSaid(String(error)));
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={CLIP_LOOP_CLASS} data-agent-hidden="">
        <GlyphIcon className="size-4 shrink-0" glyph={processGlyph} />
        Process
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        aria-label="Process"
        className="w-auto min-w-44"
        data-agent-hidden=""
      >
        {SOUND_PROCESSES.map((each) => {
          const edit = listedEdit(each.name);
          if (!edit) {
            return null;
          }
          const label = each.label ?? edit.label;
          const icon = (
            <GlyphIcon className="size-4 shrink-0" glyph={each.glyph} />
          );
          if (!each.values) {
            return (
              <DropdownMenuItem key={each.name} onSelect={run(each.name)}>
                {icon}
                {label}
              </DropdownMenuItem>
            );
          }
          return (
            <DropdownMenuSub key={each.name}>
              <DropdownMenuSubTrigger>
                {icon}
                {label}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent aria-label={label}>
                {each.values.map((values, index) => (
                  <DropdownMenuItem
                    key={values.join()}
                    onSelect={run(each.name, values)}
                  >
                    {each.names?.[index] ?? valuesText(edit, values)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          );
        })}
        {PROCESS_KINDS.map(({ edits, glyph, kind }) => (
          <DropdownMenuSub key={kind}>
            <DropdownMenuSubTrigger>
              <GlyphIcon className="size-4 shrink-0" glyph={glyph} />
              {kind}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent aria-label={kind}>
              {edits.map((edit) => (
                <DropdownMenuItem key={edit.name} onSelect={run(edit.name)}>
                  {edit.label}
                  <DropdownMenuShortcut>
                    {valuesText(edit, pressedValues(edit))}
                  </DropdownMenuShortcut>
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * An audio clip's tools in its bar, as a MIDI clip's notes have theirs: why
 * the last edit of its right-click or its Process menu could not be made, its
 * view, its Process menu, and its channels drawn in one row or a row each.
 */
function SoundTools({
  editor,
  onSaid,
  said,
}: {
  editor: ClipEditor;
  onSaid: (said: string) => void;
  /** Why the last edit could not be made, or nothing. */
  said: string;
}) {
  const look = useSyncExternalStore(editor.subscribe, editor.look, editor.look);
  const split = look.waveLook.lanes === "split";
  const turn = useCallback(
    () =>
      editor.turn({
        waveLook: { ...editor.look().waveLook, lanes: split ? "one" : "split" },
      }),
    [editor, split]
  );
  return (
    <div className="flex min-w-0 items-stretch">
      <span
        aria-live="polite"
        className="flex min-w-0 items-center truncate px-3 text-muted-foreground text-xs"
      >
        {said}
      </span>
      <SoundViewMenu editor={editor} />
      <SoundProcessMenu editor={editor} onSaid={onSaid} />
      <button
        aria-pressed={split}
        className={CLIP_LOOP_CLASS}
        data-agent-hidden
        disabled={look.view !== "wave"}
        onClick={turn}
        type="button"
      >
        <GlyphIcon className="size-4 shrink-0" glyph={stereo} />
        Split channels
      </button>
    </div>
  );
}

/**
 * An audio clip's sound, edited as the transport's is: its source's waveform
 * with every tool but the markers and the take, the transport's playhead in
 * it, and the stretch the clip plays, whose edges trim it.
 */
function ClipSound({
  clipView,
  commands,
  editor,
  onSaid,
  sequence,
  sources,
  transport,
}: {
  clipView: ClipView;
  commands: SoundCommands;
  editor: ClipEditor;
  onSaid: (said: string) => void;
  sequence: Sequence;
  sources: Sources;
  transport: Transport;
}) {
  // It reads the editor's look and notes, which change in place: the React Compiler would keep the first view of the sound.
  "use no memo";

  const sound = useSyncExternalStore(
    editor.subscribe,
    editor.sound,
    editor.sound
  );
  // Its look is the editor's: a change of view draws it again.
  useSyncExternalStore(editor.subscribe, editor.look, editor.look);
  const guides = useSyncExternalStore(
    editor.guides.subscribe,
    editor.guides.get,
    editor.guides.get
  );
  const position = useMemo(
    () => clipPositionOf(clipView, transport, sources),
    [clipView, sources, transport]
  );
  const place = useMemo(() => placeIn(clipView, editor), [clipView, editor]);
  const trim = useCallback(
    (value: readonly [number, number], details: { reason?: string }) => {
      trimFromRegion(clipView, sources, value, details);
    },
    [clipView, sources]
  );
  const loopTo = useCallback(
    (value: readonly [number, number], details: { reason?: string }) => {
      loopFromRegion(clipView, sources, value, details);
    },
    [clipView, sources]
  );
  const seek = useCallback(
    (value: number, details: { reason?: string }) => {
      seekInClip(clipView, transport, sources, value, details);
    },
    [clipView, sources, transport]
  );
  const warp = useWarpMarkers(clipView, sequence, sources);
  if (!sound) {
    return null;
  }
  return (
    <ContextMenu>
      <ContextMenuTrigger className="h-full *:data-[slot=waveform]:h-full *:data-[slot=waveform]:grid-rows-[auto_minmax(0,1fr)_auto_auto]">
        <Waveform
          {...editorPropsOf(editor, onSaid)}
          aria-label={sound.label}
          channels={sound.channels}
          className="h-auto min-h-0 rounded-none"
          controller={commands}
          cues={sound.cues}
          duration={sound.duration}
          gainLine={sound.gainLine}
          getAriaValueText={place}
          grid
          guides={guides}
          largeStep={sound.steps.large}
          levelRuler
          {...warp}
          notes={editor.notes()}
          onValueChange={seek}
          pauses={sound.pauses}
          ruler
          source={position}
          step={sound.steps.small}
          thumb={false}
          variant="playhead"
        >
          {sound.loop ? (
            <WaveformRegion
              className={CLIP_BRACE_CLASS}
              onValueChange={loopTo}
              onValueCommit={sequence.end}
              region={CLIP_LOOP_REGION}
              value={sound.loop}
            >
              <WaveformRegionHandle
                aria-label={CLIP_LOOP_LABELS.start}
                className={CLIP_BRACE_EDGE_CLASS}
                edge="start"
                getAriaValueText={place}
              />
              <WaveformRegionHandle
                aria-label={CLIP_LOOP_LABELS.end}
                className={CLIP_BRACE_EDGE_CLASS}
                edge="end"
                getAriaValueText={place}
              />
            </WaveformRegion>
          ) : (
            <WaveformRegion
              onValueChange={trim}
              onValueCommit={sequence.end}
              region={CLIP_REGION}
              value={sound.window}
            >
              <WaveformRegionHandle
                aria-label={CLIP_EDGE_LABELS.start}
                edge="start"
                getAriaValueText={place}
              />
              <WaveformRegionHandle
                aria-label={CLIP_EDGE_LABELS.end}
                edge="end"
                getAriaValueText={place}
              />
            </WaveformRegion>
          )}
        </Waveform>
      </ContextMenuTrigger>
      <ContextMenuContent aria-label="Edit" className="w-48" data-agent-hidden>
        {SOUND_TOOLS.map((tool) => (
          <ContextMenuItem
            key={tool.label}
            onSelect={soundEdit(tool, commands, editor, onSaid)}
          >
            <GlyphIcon className="size-4 shrink-0" glyph={tool.glyph} />
            {tool.label}
            <ContextMenuShortcut>
              {formatShortcut(tool.keys)}
            </ContextMenuShortcut>
          </ContextMenuItem>
        ))}
        <ContextMenuSeparator />
        {SOUND_LEVELS.map((tool) => (
          <ContextMenuItem
            key={tool.label}
            onSelect={soundEdit(tool, commands, editor, onSaid)}
          >
            <GlyphIcon className="size-4 shrink-0" glyph={tool.glyph} />
            {tool.label}
          </ContextMenuItem>
        ))}
      </ContextMenuContent>
    </ContextMenu>
  );
}

/** Each lane's track kind, which shows a sequencer clip's steps: only with the device chains that hold its pads. */
const kindsWith = (chains: DeviceChains | undefined, tracks: Tracks) =>
  chains ? tracks.kindOf : undefined;

/** A sequencer clip's tools in the clip view's bar, while it shows its steps: the pattern it plays, and its swing. */
function PatternTools({
  batch,
  clip,
  clips,
  clipView,
  sequence,
  shown,
  sources,
  tracks,
}: {
  batch: <T>(run: () => T) => T;
  clip: Item | undefined;
  clips: Clips;
  clipView: ClipView;
  sequence: Sequence;
  shown: boolean;
  sources: Sources;
  tracks: Tracks;
}) {
  if (!shown) {
    return null;
  }
  return (
    <>
      <PatternMenu
        batch={batch}
        clip={clip}
        sequence={sequence}
        sources={sources}
        tracks={tracks}
      />
      <ClipNumber
        clips={clips}
        clipView={clipView}
        field="swing"
        sequence={sequence}
      />
      <SwingStepMenu clips={clips} clipView={clipView} sequence={sequence} />
    </>
  );
}

/** The clip view under the arrangement: its bar, which opens and closes it, and once open the clip shown's notes, its sound or its pattern's steps. */
function ClipPanel({
  batch,
  chains,
  clips,
  clipView,
  editor,
  sequence,
  shortcuts,
  sources,
  tracks,
  transport,
}: {
  batch: <T>(run: () => T) => T;
  chains: DeviceChains | undefined;
  clips: Clips;
  clipView: ClipView;
  editor: ClipEditor;
  sequence: Sequence;
  shortcuts: ArrangementShortcuts;
  sources: Sources;
  tracks: Tracks;
  transport: Transport;
}) {
  // It reads the clip shown and its source, which change in place: the React Compiler would keep the first clip, or none.
  "use no memo";

  const state = useSyncExternalStore(
    clipView.subscribe,
    clipView.get,
    clipView.get
  );
  // A clip on a sequencer track shows its pattern's steps, with the device chains that hold its pads.
  const kinds = kindsWith(chains, tracks);
  // What the bar says follows the clip's name and source too, which the arrangement draws again for.
  const said = clipPanelOf(clipView, sources, kinds);
  const shown = useShownClip(clipView, sequence);
  const position = useMemo(
    () => clipPositionOf(clipView, transport, sources),
    [clipView, sources, transport]
  );
  const loopShown = useCallback(
    () => loopClipShown(clipView, clips),
    [clipView, clips]
  );
  // What the bar's sound tools ask the waveform.
  const commands = useMemo(() => createController<WaveformApi>(), []);
  const [soundSaid, setSoundSaid] = useSoundSaid(clipView, shown?.id);
  // The tools of the notes in its bar, and B, as in Vue and on the web.
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = panel.current;
    return element
      ? bindNoteTools(
          element,
          clipView,
          () => clipNotesShown(clipView, sources, kinds),
          shortcuts
        )
      : undefined;
  }, [clipView, kinds, shortcuts, sources]);
  const loopTo = useCallback(
    (value: readonly [number, number], details: { reason?: string }) => {
      loopFromRegion(clipView, sources, value, details);
    },
    [clipView, sources]
  );
  const trimTo = useCallback(
    (value: readonly [number, number], details: { reason?: string }) => {
      trimFromRegion(clipView, sources, value, details);
    },
    [clipView, sources]
  );
  let body: ReactNode = null;
  if (state.open && said.steps) {
    body = (
      <ClipSteps
        batch={batch}
        chains={chains}
        clip={shown}
        clipView={clipView}
        key={shown?.id}
        sources={sources}
        tracks={tracks}
        transport={transport}
      />
    );
  } else if (state.open && said.notes) {
    body = (
      <ClipNotes
        clipView={clipView}
        key={clipView.shown()?.id}
        loop={said.loop}
        onCommit={sequence.end}
        onLoop={loopTo}
        onTrim={trimTo}
        position={position}
        window={said.window}
      />
    );
  } else if (state.open && said.sound) {
    body = (
      <ClipSound
        clipView={clipView}
        commands={commands}
        editor={editor}
        onSaid={setSoundSaid}
        sequence={sequence}
        sources={sources}
        transport={transport}
      />
    );
  } else if (state.open) {
    body = <p className={CLIP_PANEL_MESSAGE_CLASS}>{said.message}</p>;
  }
  return (
    <div
      className={CLIP_PANEL_CLASS}
      data-clip-view=""
      data-open={state.open ? "" : undefined}
      ref={panel}
    >
      <div className={CLIP_PANEL_HEAD_CLASS}>
        <button
          aria-controls={state.open ? CLIP_PANEL_BODY_ID : undefined}
          aria-expanded={state.open}
          className={CLIP_PANEL_BAR_CLASS}
          data-agent-hidden
          data-clip-view-action="toggle"
          type="button"
        >
          <GlyphIcon className="size-4 shrink-0" glyph={chevronRight} />
          <span className={CLIP_TITLE_CLASS}>{said.title}</span>
          <span className={CLIP_DETAIL_CLASS}>{said.detail}</span>
        </button>
        <PatternTools
          batch={batch}
          clip={shown}
          clips={clips}
          clipView={clipView}
          sequence={sequence}
          shown={state.open && said.steps}
          sources={sources}
          tracks={tracks}
        />
        {state.open && said.notes ? (
          <>
            <ClipNumber
              clips={clips}
              clipView={clipView}
              field="transpose"
              sequence={sequence}
            />
            <ClipNumber
              clips={clips}
              clipView={clipView}
              field="swing"
              sequence={sequence}
            />
            <SwingStepMenu
              clips={clips}
              clipView={clipView}
              sequence={sequence}
            />
          </>
        ) : null}
        <div
          className={NOTE_TOOLS_CLASS}
          data-note-tools=""
          hidden={!(state.open && said.notes)}
        />
        {state.open && said.sound ? (
          <ClipNumber
            clips={clips}
            clipView={clipView}
            field="gain"
            sequence={sequence}
          />
        ) : null}
        {state.open && said.sound ? (
          <SoundPlaying
            clips={clips}
            clipView={clipView}
            sequence={sequence}
            sources={sources}
          />
        ) : null}
        {state.open && said.sound ? (
          <SoundTools editor={editor} onSaid={setSoundSaid} said={soundSaid} />
        ) : null}
        <button
          aria-label="Loop clip"
          aria-pressed={said.looped === true}
          className={CLIP_LOOP_CLASS}
          data-agent-hidden
          data-clip-view-action="loop"
          disabled={said.looped === undefined}
          onClick={loopShown}
          type="button"
        >
          <GlyphIcon className="size-4 shrink-0" glyph={loopGlyph} />
          Loop
        </button>
      </div>
      {state.open ? (
        <div className={CLIP_PANEL_BODY_CLASS} id={CLIP_PANEL_BODY_ID}>
          {body}
        </div>
      ) : null}
    </div>
  );
}

/**
 * An arrangement's views over the models of its session: the track headers
 * and their lanes of clips, with their takes and automation lanes, the
 * markers, the meter, the loop, the ruler and the playhead, and the clip view
 * under them. Each gesture is an edit of the models, and one step of the
 * session's history. `shortcuts` gives its commands other keys, an app's own:
 * keep the object the same between renders. `levelsOf` gives each track's
 * levels, which a thin meter down its header's right edge shows: the same
 * function for every render. `clipViewIn` draws the clip view in an element of
 * the host's, a tab of a panel it lays out, rather than under the tracks.
 */
export function Arrangement({
  chains,
  clipViewIn,
  levelsOf,
  session,
  shortcuts = arrangementShortcuts,
}: {
  /** The device chains of the session's tracks: with them, a clip on a sequencer track shows its pattern's steps, a row per pad of its drum rack, and its channels are set through them. */
  chains?: DeviceChains;
  /** The element the clip view is drawn in: under the tracks without it, nowhere while it is `null`. It has `data-folded` while opening the clip view would take room from the tracks. */
  clipViewIn?: HTMLElement | null;
  /** Each track's levels, as its channel sends them on: no meter in the headers without it. */
  levelsOf?: (track: string) => Levels;
  session: ArrangementSession;
  /** The keys of every command. @default arrangementShortcuts */
  shortcuts?: ArrangementShortcuts;
}) {
  // It reads models that change in place (the snap points, a lane's track): the React Compiler would keep what it first read of each.
  "use no memo";

  const {
    automation,
    axis,
    clips,
    clipView,
    division,
    edgeFade,
    edges,
    editor,
    markers,
    meter,
    recording,
    selected,
    sequence,
    sources,
    takes,
    time,
    tracks: own,
    transport,
    view,
  } = session;
  const { items, timeline, tracks } = useTimeline(
    sequence,
    own,
    sources.kindOf,
    automation.steer
  );
  const reaches = useMemo(() => reachesOf(items, sources), [items, sources]);
  // A drag carrying points onto a lane its track does not show: drawn while it goes on.
  useSyncExternalStore(
    (listener) =>
      automation.subscribe((change) => {
        if (change.reason === "carry") {
          listener();
        }
      }),
    () =>
      own
        .get()
        .map((track) =>
          automation
            .carriedOnto(track.id)
            .map((lane) => lane.id)
            .join(",")
        )
        .join("|"),
    () => ""
  );
  const states = useSyncExternalStore(
    (listener) => own.subscribe(() => listener()),
    own.get,
    own.get
  );
  const shown = useView(view);
  const changes = useSyncExternalStore(
    (listener) => meter.subscribe(() => listener()),
    meter.get,
    meter.get
  );
  const meterLane = useRef<HTMLDivElement>(null);
  const meterStart = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const lane = meterLane.current;
    return lane
      ? bindMeterLane(
          lane,
          { meter, transport },
          { step: () => axis.snapStep(sequence.spec.step) },
          meterStart.current ?? undefined
        )
      : undefined;
  }, [axis, meter, sequence, transport]);
  const named = useSyncExternalStore(
    (listener) => markers.subscribe(() => listener()),
    markers.get,
    markers.get
  );
  const play = useTransport(transport);
  const { loop } = play.state;
  const frame = useAxisFrame(axis);
  useEffect(() => {
    const root = frame.current;
    if (!root) {
      return;
    }
    const stops = [
      bindLocators(root, markers, transport, shortcuts),
      bindViewKeys(root, view, shortcuts),
      bindGrid(root, division, axis, automation, undefined, shortcuts),
      bindClips(
        root,
        {
          clips,
          insertNotes: session.insertNotes,
          insertNotesAt: session.insertNotesAt,
          kinds: { clip: sources.kindOf, lane: own.kindOf },
          selection: selected,
          sequence,
          time,
        },
        shortcuts
      ),
      bindTracks(
        root,
        {
          automation,
          selection: selected,
          sequence,
          takes,
          tracks: own,
        },
        shortcuts
      ),
      bindTakes(
        root,
        {
          automation,
          selection: selected,
          sequence,
          takes,
          tracks: own,
        },
        {
          nameOf: meter.nameOf,
          step: () => axis.snapStep(sequence.spec.step),
        },
        shortcuts
      ),
      bindClipContent(root, { sequence, sources, tracks: own, view }),
      bindRecordingTake(root, recording),
      bindTransportKeys(root, { meter, recording, transport }, shortcuts),
      // Over the arrangement and the clip view beside it.
      bindClipView(
        root.parentElement ?? root,
        clipView,
        shortcuts,
        clipViewIn ?? undefined
      ),
      bindAutomation(
        root,
        { automation, selection: selected, tracks: own, transport },
        {
          nameOf: meter.nameOf,
          step: () => axis.snapStep(sequence.spec.step),
        },
        shortcuts
      ),
      bindSelection(
        root,
        { meter, selection: selected },
        {
          points: () => snapPointsOf(sequence, markers),
          step: () => axis.snapStep(sequence.spec.step),
        },
        shortcuts
      ).stop,
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [
    automation,
    axis,
    clipView,
    clipViewIn,
    clips,
    division,
    markers,
    meter,
    own,
    recording,
    selected,
    sequence,
    shortcuts,
    sources,
    takes,
    time,
    transport,
    view,
    frame,
    session.insertNotes,
    session.insertNotesAt,
  ]);
  const on = useMemo(
    () =>
      createArrangementHandlers({
        automation,
        clipKind: sources.kindOf,
        loop: edges,
        markers,
        sequence,
        takes,
        tracks: own,
        transport,
      }),
    [automation, edges, markers, own, sequence, sources, takes, transport]
  );
  const onMarkerLaneDoubleClick = useCallback(
    (event: React.MouseEvent) =>
      markerOnLane(markers, transport, event, {
        length: meter.length(),
        step: axis.snapStep(sequence.spec.step),
      }),
    [axis, markers, meter, sequence, transport]
  );
  const clipPanel = (
    <ClipPanel
      batch={session.history.batch}
      chains={chains}
      clips={clips}
      clipView={clipView}
      editor={editor}
      sequence={sequence}
      shortcuts={shortcuts}
      sources={sources}
      tracks={own}
      transport={transport}
    />
  );
  return (
    <div className="flex h-full w-full flex-col">
      <div
        className={cn(FRAME_CLASS, "min-h-0 w-full flex-1")}
        data-agent-hidden
        ref={frame}
      >
        <AxisTimeline
          {...timeline}
          {...play.timeline}
          axis={axis}
          className="h-full overflow-hidden rounded-none border-0"
          duration={changes.length}
          onRangeChange={shown.onRangeChange}
          reveal={shown.reveal}
          signatures={changes.signatures}
          snapPoints={snapPointsOf(sequence, markers)}
          tempi={changes.tempi}
          tempo={play.state.bpm}
        >
          <div className="flex min-h-0 flex-1">
            <TimelineViewport
              className="flex flex-1 flex-col"
              scrollbar="hidden"
            >
              <HeadRow meterStart={meterStart}>
                <TimelineLane
                  aria-label="Loop and markers"
                  className="h-5 select-none whitespace-nowrap border-b text-foreground text-xs"
                  onDoubleClick={onMarkerLaneDoubleClick}
                >
                  <TimelineRegion
                    aria-label="Loop"
                    className={cn(
                      LOOP_CLASS,
                      loop.on ? undefined : LOOP_OFF_CLASS
                    )}
                    data-punch-in={play.state.punch.in ? "" : undefined}
                    data-punch-out={play.state.punch.out ? "" : undefined}
                    onValueChange={on.onLoopChange}
                    onValueCommit={on.onLoopCommit}
                    value={[loop.start, loop.end]}
                  >
                    <TimelineRegionHandle
                      aria-label="Loop start"
                      edge="start"
                    />
                    <TimelineRegionHandle aria-label="Loop end" edge="end" />
                  </TimelineRegion>
                  {named.map((marker) => (
                    <MarkerMark
                      key={marker.id}
                      marker={marker}
                      markers={markers}
                      place={transport.nameOf(marker.at)}
                    />
                  ))}
                </TimelineLane>
                <TimelineRuler
                  aria-label="Position"
                  className="h-5 border-b-0"
                  getAriaValueText={transport.nameOf}
                >
                  <TimelineTicks />
                  <div className="absolute inset-0" ref={meterLane} />
                  <TimelinePlayhead />
                </TimelineRuler>
              </HeadRow>
              <EdgeFade value={edgeFade}>
                <ClipReaches value={reaches}>
                  {tracks.map((track, index) => {
                    const owned =
                      states.length > 0 ? own.laneOf(track.id) : undefined;
                    if (!owned) {
                      return null;
                    }
                    const depth = groupsAround(states, owned.track.id).length;
                    const row = owned.take ? (
                      <TakeRow
                        axis={axis}
                        depth={depth}
                        lane={track}
                        on={on}
                        owner={owned.track}
                        take={owned.take}
                      />
                    ) : (
                      <TrackRow
                        automatable={own.parameters(owned.track).length > 0}
                        axis={axis}
                        depth={depth}
                        levels={levelsOf?.(track.id)}
                        on={on}
                        own={owned.track}
                        // Not heard, or a take of it heard alone.
                        silent={
                          !own.heard(track.id) ||
                          playedLane(owned.track) !== track.id
                        }
                        track={track}
                      >
                        {owned.track.kind === "group" ? (
                          <GroupContent
                            group={track.id}
                            items={items}
                            tracks={states}
                          />
                        ) : null}
                      </TrackRow>
                    );
                    return (
                      <Fragment key={track.id}>
                        {row}
                        {automationAfter(
                          tracks.map((each) => each.id),
                          index,
                          own,
                          automation
                        ).map((lane) => (
                          <AutomationRow
                            axis={axis}
                            depth={depth}
                            key={lane.id}
                            lane={lane}
                            on={on}
                          />
                        ))}
                      </Fragment>
                    );
                  })}
                </ClipReaches>
              </EdgeFade>
              <div className={UNDER_TRACKS_CLASS} data-under-tracks="">
                <div className={cn(HEADER_CLASS, COLUMN_CLASS)} />
                <GridLane axis={axis}>
                  <TimelinePlayhead />
                </GridLane>
              </div>
              <div className="sticky bottom-0 z-40 mt-auto flex w-max min-w-full shrink-0 border-foreground/20 border-t bg-background">
                <div className={cn(HEADER_CLASS, COLUMN_CLASS)} />
                <TimelineLane className="h-5 flex-1 border-b-0">
                  <TimelineTicks scale="time" />
                  <TimelinePlayhead />
                </TimelineLane>
              </div>
            </TimelineViewport>
            <TimelineTrackScrollbar />
          </div>
          <div className="flex shrink-0 items-stretch">
            <div
              className={cn(HEADER_CLASS, "relative shrink-0")}
              data-add-track=""
            />
            <TimelineScrollbar className="min-w-0 flex-1" />
          </div>
        </AxisTimeline>
      </div>
      {clipViewIn === undefined ? clipPanel : null}
      {clipViewIn ? createPortal(clipPanel, clipViewIn) : null}
    </div>
  );
}
