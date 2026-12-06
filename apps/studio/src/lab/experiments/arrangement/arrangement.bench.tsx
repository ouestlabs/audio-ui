import { glyphs } from "@audio-ui/icons";
import { GlyphIcon } from "@audio-ui/icons/react";
import {
  type CSSProperties,
  createContext,
  Fragment,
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
import {
  PianoRoll,
  PianoRollGrid,
  PianoRollKeys,
  PianoRollLanes,
  PianoRollStrip,
  PianoRollVelocity,
  PianoRollVelocityScale,
  PianoRollViewport,
} from "@/components/audio-ui/piano-roll/react";
import type { TimelineWindow } from "@/components/audio-ui/timeline/core/window";
import {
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
} from "@/components/audio-ui/timeline/react";
import {
  Waveform,
  WaveformRegion,
  WaveformRegionHandle,
} from "@/components/audio-ui/waveform/react";
import { toggleVariants } from "@/components/ui/toggle";
import { getAgent } from "@/lab/agent/bridge";
import {
  clipLookOf,
  clipSettings,
} from "@/lab/experiments/arrangement/arrangement.look";
import {
  ARRANGEMENT,
  AUTOMATION,
  CLIPS,
  COLUMN_CLASS,
  CUTOFF,
  FRAME_CLASS,
  HEADER_CLASS,
  headerWidth,
  MAIN_VOLUME,
  MARKERS,
  PARAMETERS,
  POINTS,
  ROOM,
  TAKES,
} from "@/lab/experiments/arrangement/arrangement.model";
import { benchSources } from "@/lab/experiments/arrangement/arrangement.sounds";
import {
  type ArrangementPlayer,
  createArrangementPlayer,
} from "@/lab/experiments/arrangement/arrangement-player";
import {
  type ClipEditor,
  createAudioJsEngine,
  createClipEditor,
} from "@/lab/experiments/arrangement/clip-editor";
import {
  CLIP_EDGE_LABELS,
  clipSoundWear,
  editorPropsOf,
  placeIn,
} from "@/lab/experiments/arrangement/clip-sound";
import {
  DEFAULT_KEYS_INSTRUMENT,
  KEYS_INSTRUMENT_CHOICES,
} from "@/lab/experiments/arrangement/keys-instrument";
import {
  bindMonitor,
  createCodeNotes,
  createDeviceNotes,
  noteInputOf,
} from "@/lab/experiments/arrangement/note-input";
import {
  createMicInput,
  createToneInput,
  RECORD_OFFSETS,
} from "@/lab/experiments/arrangement/record-input";
import { HistoryButtons } from "@/lab/experiments/history-buttons";
import { Mounted } from "@/lab/experiments/mounted";
import { TransportBar } from "@/lab/experiments/transport/transport-bar";
import type { BenchProps } from "@/lab/types";
import { createMidiInput } from "@/lib/engine/midi";
import { cn } from "@/lib/utils";
import {
  type ArrangementHandlers,
  createArrangementHandlers,
  keyOnMarker,
  markerOnLane,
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
import { snapPointsOf } from "@/models/arrangement/clip-drag";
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
  CLIP_TOOLS_CLASS,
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
import { bindGrid } from "@/models/arrangement/grid-menu";
import { bindLocators } from "@/models/arrangement/locators";
import { bindMeterLane } from "@/models/arrangement/meter-lane";
import { arrangementPictureOf } from "@/models/arrangement/picture";
import { timeMapOf } from "@/models/arrangement/playback";
import { bindRecordingTake } from "@/models/arrangement/recording-take";
import { bindSelection } from "@/models/arrangement/selection-gestures";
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
import {
  bindTransportKeys,
  transportSwitchKeys,
} from "@/models/arrangement/transport-keys";
import { bindViewKeys } from "@/models/arrangement/view-keys";
import {
  type Automation,
  type AutomationLane,
  createAutomation,
} from "@/models/automation";
import { createTimeAxis, type TimeAxis } from "@/models/axis";
import { type ClipView, createClipView } from "@/models/clip-view";
import { createClipboard } from "@/models/clipboard";
import { type Clips, createClips } from "@/models/clips";
import { createGrid, type GridModel } from "@/models/grid";
import { createModelHistory } from "@/models/history";
import { createMarkers, type Marker, type Markers } from "@/models/markers";
import { createMeter, lengthenTo, type Meter } from "@/models/meter";
import { bindNoteTools } from "@/models/note-editor/bar";
import { bindNoteRows } from "@/models/note-editor/rows";
import { createParameter } from "@/models/parameter";
import {
  useSequence,
  useTimeAxis,
  useTransport,
  useView,
} from "@/models/react";
import { createRecording, type Recording } from "@/models/recording";
import { createSelection, type Selection } from "@/models/selection";
import {
  createSequence,
  type Sequence,
  type tracksOf,
} from "@/models/sequence";
import { createSources, holdKinds, type Sources } from "@/models/sources";
import { createTakes, type Takes } from "@/models/takes";
import { createTimeCommands, type TimeCommands } from "@/models/time-commands";
import {
  createTracks,
  playedLane,
  type Take,
  TRACK_HEIGHT,
  type Track as TrackState,
  type Tracks,
  takeLabel,
} from "@/models/tracks";
import {
  COUNT_IN_BARS,
  createTransport,
  type LoopModel,
  loopOf,
  type Transport,
} from "@/models/transport";
import { createView, type View } from "@/models/view";

type Track = ReturnType<typeof tracksOf>[number];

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
 * with Shift); a double-click or Enter names it; Delete takes it away. The
 * markers can refuse each of those, and say who made them.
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
    ) => {
      const moved = markers.move(marker.id, value, {
        reason: details.reason,
        source: details.source,
      });
      if (!moved.ok) {
        details.cancel();
      }
    },
    [marker.id, markers]
  );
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
      role="button"
      tabIndex={0}
      value={marker.at}
    >
      {naming ? <MarkerName name={marker.name} onDone={onDone} /> : marker.name}
    </TimelineMark>
  );
}

/** One track: its header with its fold, its name, mute, solo and arm, and its lane of clips. */
function TrackRow({
  grid,
  on,
  own,
  selection,
  silent,
  track,
}: {
  grid: number;
  on: Pick<ArrangementHandlers, "onResize" | "onResized">;
  /** What the tracks hold of it: its name, its colour, its height and its switches, which `bindTracks` presses. */
  own: TrackState;
  selection: readonly string[];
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
        style={trackLook(own) as CSSProperties}
      >
        <button
          aria-expanded={!folded}
          aria-label={`Fold ${own.name}`}
          className={cn(
            toggleVariants({ size: "sm", variant: "ghost" }),
            FOLD_CLASS,
            "size-6 min-w-6 px-0"
          )}
          data-slot="toggle"
          data-track-action="fold"
          type="button"
        >
          <GlyphIcon className="size-4 shrink-0" glyph={glyphs.chevron} />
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
              toggleVariants({ size: "sm", variant: "ghost" }),
              TAKES_TOGGLE_CLASS
            )}
            data-slot="toggle"
            data-take-action="toggle"
            type="button"
          >
            <GlyphIcon className="size-4 shrink-0" glyph={glyphs.takes} />
          </button>
        ) : null}
        <button
          aria-expanded={shown.expanded}
          aria-label={shown.label}
          className={cn(
            toggleVariants({ size: "sm", variant: "ghost" }),
            AUTOMATION_TOGGLE_CLASS
          )}
          data-automation-action="toggle"
          data-slot="toggle"
          type="button"
        >
          <GlyphIcon className="size-4 shrink-0" glyph={glyphs.automation} />
        </button>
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
      </TimelineTrackHeader>
      <TimelineLane
        className="h-auto flex-1 border-b-0"
        data-track={track.id}
        gridStep={grid}
      >
        <TimelinePlayhead />
        <LaneClips
          clips={track.clips}
          label={own.name}
          own={own}
          selection={selection}
        />
      </TimelineLane>
      {folded ? null : (
        <TimelineTrackResizeHandle aria-label={`${own.name} height`} />
      )}
    </TimelineTrack>
  );
}

/** How far each clip's edges reach in what it plays, by its id: see `reachesOf`. */
const ClipReaches = createContext<ReadonlyMap<string, number>>(new Map());

/** A lane's clips, named after it: a clip with no colour of its own wears its track's; its edges held by its source while it plays it once, backwards when it is reversed. */
function LaneClips({
  clips,
  label,
  own,
  selection,
}: {
  clips: Track["clips"];
  /** The lane's name: its track's, or its take lane's. */
  label: string;
  own: TrackState;
  selection: readonly string[];
}) {
  const reaches = use(ClipReaches);
  return clips.map((clip) => {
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
        key={clip.id}
        reversed={clip.reversed}
        selected={selection.includes(clip.id)}
        sourceLength={reaches.get(clip.id)}
        value={clip.value}
      >
        <div className={CLIP_CONTENT_CLASS} data-clip-content={clip.id} />
        <div className={CLIP_TURNS_CLASS} data-clip-turns={clip.id} />
        <TimelineClipHeader>{title}</TimelineClipHeader>
        <TimelineClipFade edge="in" />
        <TimelineClipFade edge="out" />
        <TimelineClipHandle aria-label={`${clip.name} start`} edge="start" />
        <TimelineClipHandle aria-label={`${clip.name} end`} edge="end" />
        <TimelineClipFadeHandle aria-label={`${clip.name} fade in`} edge="in" />
        <TimelineClipFadeHandle
          aria-label={`${clip.name} fade out`}
          edge="out"
        />
      </TimelineClip>
    );
  });
}

/** A take lane of a track: its header with its name, and its lane of clips, which `bindTakes` draws what the track plays from in. */
function TakeRow({
  grid,
  lane,
  on,
  owner,
  selection,
  take,
}: {
  grid: number;
  lane: Track;
  on: Pick<ArrangementHandlers, "onResize" | "onResized">;
  owner: TrackState;
  selection: readonly string[];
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
        style={trackLook(owner) as CSSProperties}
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
          <GlyphIcon className="size-4 shrink-0" glyph={glyphs.headphones} />
        </button>
      </TimelineTrackHeader>
      <TimelineLane
        className="h-auto flex-1 border-b-0"
        data-track={take.id}
        gridStep={grid}
      >
        <TimelinePlayhead />
        <LaneClips
          clips={lane.clips}
          label={label}
          own={owner}
          selection={selection}
        />
      </TimelineLane>
      <TimelineTrackResizeHandle aria-label={`${label} height`} />
    </TimelineTrack>
  );
}

/** An automation lane of a track: its header with its parameter and its value at the position, and its lane, which `bindAutomation` draws the line in. */
function AutomationRow({
  grid,
  lane,
  on,
}: {
  grid: number;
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
        style={trackLook(lane.track) as CSSProperties}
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
            toggleVariants({ size: "sm", variant: "ghost" }),
            AUTOMATION_REENABLE_CLASS
          )}
          data-automation-reenable=""
          type="button"
        >
          <GlyphIcon className="size-4 shrink-0" glyph={glyphs.restore} />
        </button>
      </TimelineTrackHeader>
      <TimelineLane className="h-auto flex-1 border-b-0" gridStep={grid}>
        <TimelinePlayhead />
        <div className={AUTOMATION_LANE_CLASS} data-automation-lane={lane.id} />
      </TimelineLane>
      <TimelineTrackResizeHandle aria-label={`${label} height`} />
    </TimelineTrack>
  );
}

/** The arrangement: the transport bar, the ruler with the loop, and a row per track. */
/** A MIDI clip's notes in a piano roll, over the span of its source, the grid following the zoom and firmer each bar, the transport's playhead across them; over them, its brace while the clip loops, else its region, whose edges trim it; what it does not play shaded. */
function ClipNotes({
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
  const { notes, notesAxis: axis, notesRows, notesView, tools } = clipView;
  const { pianoRoll, timeline } = useSequence(notes);
  const zoom = useTimeAxis(axis);
  const shown = useView(notesView);
  // Draw or select, the rows folded, the scale lit and the lanes shown, as in Vue and on the web.
  const { lanes } = useSyncExternalStore(tools.subscribe, tools.get, tools.get);
  const { frame } = zoom;
  // What the clip does not play, shaded over its notes: outside its loop while it loops, as in Vue and on the web.
  const played = loop ?? window;
  const shade = played ? clipShadeStyles(played) : undefined;
  // A key pressed, a note drawn or moved is heard while the tools preview, as in Vue and on the web.
  const heard = useMemo(
    () => ({
      onNoteOff: (pitch: number) => clipView.audition(pitch, 0),
      onNoteOn: (pitch: number, details: { velocity: number }) =>
        clipView.audition(pitch, details.velocity),
    }),
    [clipView]
  );
  // The rows' height, the opening on the notes and Alt + wheel, as in Vue and on the web.
  useEffect(() => {
    const element = frame.current;
    return element ? bindNoteRows(element, notes, notesRows) : undefined;
  }, [frame, notes, notesRows]);
  return (
    <div
      className="h-full w-full overflow-hidden"
      data-agent-hidden
      ref={frame}
    >
      <Timeline
        className="h-full rounded-none border-0"
        {...timeline}
        {...zoom.timeline}
        onRangeChange={shown.onRangeChange}
        reveal={shown.reveal}
        snapStep={axis.snapStep(notes.spec.step)}
        source={position}
        // The keys step by the notes' step at every zoom, as in Vue and on the web.
        step={notes.spec.step}
      >
        <PianoRoll
          {...pianoRoll}
          {...tools.roll()}
          {...heard}
          className="h-full rounded-none border-0"
        >
          <PianoRollViewport>
            {loop ? (
              <PianoRollStrip sticky="top">
                <TimelineLane
                  aria-label="Clip loop"
                  className={CLIP_BRACE_LANE_CLASS}
                >
                  <TimelineRegion
                    className={LOOP_CLASS}
                    minLength={notes.spec.step}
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
                <TimelineLane
                  aria-label="Clip"
                  className={CLIP_BRACE_LANE_CLASS}
                >
                  <TimelineRegion
                    className={CLIP_TRIM_CLASS}
                    minLength={notes.spec.step}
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
            <PianoRollStrip className="flex-1" lead={<PianoRollKeys />}>
              <PianoRollGrid
                accentStep={4}
                aria-label="Notes"
                gridStep={zoom.state.lines}
              >
                {shade ? (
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
                ) : null}
                <TimelinePlayhead />
              </PianoRollGrid>
            </PianoRollStrip>
            {lanes.length > 0 ? (
              <PianoRollLanes>
                {lanes.map((level) => (
                  <PianoRollStrip
                    className="border-t"
                    key={level}
                    lead={<PianoRollVelocityScale level={level} />}
                  >
                    <PianoRollVelocity
                      accentStep={4}
                      gridStep={zoom.state.lines}
                      level={level}
                    />
                  </PianoRollStrip>
                ))}
              </PianoRollLanes>
            ) : null}
          </PianoRollViewport>
        </PianoRoll>
      </Timeline>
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
  editor,
  sequence,
  sources,
  transport,
}: {
  clipView: ClipView;
  editor: ClipEditor;
  sequence: Sequence;
  sources: Sources;
  transport: Transport;
}) {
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
  if (!sound) {
    return null;
  }
  return (
    <div className="h-full *:data-[slot=waveform]:h-full *:data-[slot=waveform]:grid-rows-[minmax(0,1fr)_auto_auto]">
      <Waveform
        {...editorPropsOf(editor)}
        aria-label={sound.label}
        channels={sound.channels}
        className="h-auto min-h-0 rounded-none"
        cues={sound.cues}
        duration={sound.duration}
        gainLine={sound.gainLine}
        getAriaValueText={place}
        grid
        guides={guides}
        largeStep={sound.steps.large}
        levelRuler
        notes={editor.notes()}
        onValueChange={seek}
        pauses={sound.pauses}
        ruler
        source={position}
        step={sound.steps.small}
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
            className={clipSoundWear.region}
            onValueChange={trim}
            onValueCommit={sequence.end}
            region={CLIP_REGION}
            value={sound.window}
          >
            <WaveformRegionHandle
              aria-label={CLIP_EDGE_LABELS.start}
              className={clipSoundWear.handle}
              edge="start"
              getAriaValueText={place}
            />
            <WaveformRegionHandle
              aria-label={CLIP_EDGE_LABELS.end}
              className={clipSoundWear.handle}
              edge="end"
              getAriaValueText={place}
            />
          </WaveformRegion>
        )}
      </Waveform>
    </div>
  );
}

/** The clip view under the arrangement: its bar, which opens and closes it, and once open the clip shown's notes or its sound. */
function ClipPanel({
  clips,
  clipView,
  editor,
  sequence,
  sources,
  transport,
}: {
  clips: Clips;
  clipView: ClipView;
  editor: ClipEditor;
  sequence: Sequence;
  sources: Sources;
  transport: Transport;
}) {
  const state = useSyncExternalStore(
    clipView.subscribe,
    clipView.get,
    clipView.get
  );
  // What the bar says follows the clip's name and source too, which the arrangement draws again for.
  const said = clipPanelOf(clipView, sources);
  const position = useMemo(
    () => clipPositionOf(clipView, transport, sources),
    [clipView, sources, transport]
  );
  const loopShown = useCallback(
    () => loopClipShown(clipView, clips),
    [clipView, clips]
  );
  // The tools of the notes in its bar, and B, as in Vue and on the web.
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = panel.current;
    return element
      ? bindNoteTools(element, clipView, () =>
          clipNotesShown(clipView, sources)
        )
      : undefined;
  }, [clipView, sources]);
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
  if (state.open && said.notes) {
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
        editor={editor}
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
          <GlyphIcon className="size-4 shrink-0" glyph={glyphs.chevron} />
          <span className={CLIP_TITLE_CLASS}>{said.title}</span>
          <span className={CLIP_DETAIL_CLASS}>{said.detail}</span>
        </button>
        <div
          className={CLIP_TOOLS_CLASS}
          data-note-tools=""
          hidden={!(state.open && said.notes)}
        />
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
          <GlyphIcon className="size-4 shrink-0" glyph={glyphs.loop} />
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

function Views({
  automation,
  clipView,
  editor,
  recording,
  clips,
  division,
  meter,
  sequence,
  sources,
  edges,
  markers,
  tracks: own,
  transport,
  axis,
  selected,
  takes,
  time,
  view,
}: {
  /** The tracks' automation lanes. */
  automation: Automation;
  axis: TimeAxis;
  /** What shows the clip selected, under the arrangement. */
  clipView: ClipView;
  editor: ClipEditor;
  recording: Recording;
  clips: Clips;
  division: GridModel;
  selected: Selection;
  view: View;
  /** The loop's edges, as the history keeps them. */
  edges: LoopModel;
  markers: Markers;
  sequence: Sequence;
  /** What the clips play. */
  sources: Sources;
  meter: Meter;
  /** The take lanes of the tracks. */
  takes: Takes;
  /** The time commands, through every track. */
  time: TimeCommands;
  /** The tracks: their names, colours, heights and switches. */
  tracks: Tracks;
  transport: Transport;
}) {
  const { selection, timeline, tracks } = useSequence(
    sequence,
    own,
    sources.kindOf,
    automation.steer
  );
  const items = useSyncExternalStore(
    sequence.subscribe,
    sequence.get,
    sequence.get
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
  const zoom = useTimeAxis(axis);
  useEffect(() => {
    const root = zoom.frame.current;
    if (!root) {
      return;
    }
    const stops = [
      bindLocators(root, markers, transport),
      bindViewKeys(root, view),
      bindGrid(root, division, axis, automation),
      bindClips(root, {
        clips,
        kinds: { clip: sources.kindOf, lane: own.kindOf },
        selection: selected,
        sequence,
        time,
      }),
      bindTracks(root, {
        automation,
        selection: selected,
        sequence,
        takes,
        tracks: own,
      }),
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
        }
      ),
      bindClipContent(root, { sequence, sources, tracks: own, view }),
      bindRecordingTake(root, recording),
      bindTransportKeys(root, { meter, recording, transport }),
      // Over the arrangement and the clip view beside it.
      bindClipView(root.parentElement ?? root, clipView),
      bindAutomation(
        root,
        { automation, selection: selected, tracks: own, transport },
        {
          nameOf: meter.nameOf,
          step: () => axis.snapStep(sequence.spec.step),
        }
      ),
      bindSelection(
        root,
        { meter, selection: selected },
        {
          points: () => snapPointsOf(sequence, markers),
          step: () => axis.snapStep(sequence.spec.step),
        }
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
    clips,
    division,
    markers,
    meter,
    own,
    recording,
    selected,
    sequence,
    sources,
    takes,
    time,
    transport,
    view,
    zoom.frame,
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
  return (
    <div className="flex h-full w-full flex-col">
      <div
        className={cn(FRAME_CLASS, "min-h-0 w-full flex-1")}
        data-agent-hidden
        ref={zoom.frame}
      >
        <Timeline
          {...timeline}
          {...play.timeline}
          {...zoom.timeline}
          className="h-full overflow-hidden rounded-none border-0"
          duration={changes.length}
          onRangeChange={shown.onRangeChange}
          reveal={shown.reveal}
          signatures={changes.signatures}
          snapPoints={axis.grid().snap ? snapPointsOf(sequence, markers) : []}
          snapStep={axis.snapStep(sequence.spec.step)}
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
              <ClipReaches value={reaches}>
                {tracks.map((track, index) => {
                  const owned =
                    states.length > 0 ? own.laneOf(track.id) : undefined;
                  if (!owned) {
                    return null;
                  }
                  const row = owned.take ? (
                    <TakeRow
                      grid={zoom.state.lines}
                      lane={track}
                      on={on}
                      owner={owned.track}
                      selection={selection}
                      take={owned.take}
                    />
                  ) : (
                    <TrackRow
                      grid={zoom.state.lines}
                      on={on}
                      own={owned.track}
                      selection={selection}
                      // Not heard, or a take of it heard alone.
                      silent={
                        !own.heard(track.id) ||
                        playedLane(owned.track) !== track.id
                      }
                      track={track}
                    />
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
                          grid={zoom.state.lines}
                          key={lane.id}
                          lane={lane}
                          on={on}
                        />
                      ))}
                    </Fragment>
                  );
                })}
              </ClipReaches>
              <div className={UNDER_TRACKS_CLASS} data-under-tracks="">
                <div className={cn(HEADER_CLASS, COLUMN_CLASS)} />
                <TimelineLane
                  className="h-auto flex-1 border-b-0"
                  gridStep={zoom.state.lines}
                >
                  <TimelinePlayhead />
                </TimelineLane>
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
        </Timeline>
      </div>
      <ClipPanel
        clips={clips}
        clipView={clipView}
        editor={editor}
        sequence={sequence}
        sources={sources}
        transport={transport}
      />
    </div>
  );
}

/**
 * An arrangement: clips on tracks, a transport, each track's mute and solo.
 * The agent arranges the clips in bars and track names, plays, loops and
 * mutes, through the models, so it does with the arrangement gone too.
 */
export function ArrangementBench({
  confirm,
  onChange,
  onSettingsChange,
  settings,
}: BenchProps) {
  const meter = useMemo(
    () => createMeter({ confirm, length: ARRANGEMENT.length }),
    [confirm]
  );
  const sequence = useMemo(
    () => createSequence(ARRANGEMENT, { confirm, items: CLIPS, places: meter }),
    [confirm, meter]
  );
  const transport = useMemo(() => createTransport({ meter }), [meter]);
  const points = useMemo(
    () => createSequence(AUTOMATION, { confirm, items: POINTS, places: meter }),
    [confirm, meter]
  );
  const edges = useMemo(() => loopOf(transport), [transport]);
  const clipboard = useMemo(
    () =>
      createClipboard({
        // A copy of automation is of its lanes.
        trackName: (lane) =>
          points.lanes({ hidden: true }).some((each) => each.id === lane)
            ? points.laneName(lane)
            : sequence.laneName(lane),
      }),
    [points, sequence]
  );
  // The history is made after it: a command over several stretches is one step of it.
  const batching = useRef<(<T>(run: () => T) => T) | null>(null);
  const selected = useMemo(
    () =>
      createSelection({
        batch: (run) => (batching.current ? batching.current(run) : run()),
        clipboard,
        places: meter,
        points,
        sequence,
        transport,
      }),
    [clipboard, meter, points, sequence, transport]
  );
  // What the agent reads of the window shown, made once the tracks and the sources are.
  const picturing = useRef<(shown: TimelineWindow) => unknown>(() => undefined);
  const view = useMemo(
    () =>
      createView({
        duration: ARRANGEMENT.length,
        picture: (shown) => picturing.current(shown),
        places: meter,
        selection: selected.span,
      }),
    [meter, selected]
  );
  const axis = useMemo(
    () => createTimeAxis({ duration: ARRANGEMENT.length, header: headerWidth }),
    []
  );
  // The arrangement's length is the meter's: a time command changes it, and the axis spreads it.
  useEffect(
    () => meter.subscribe(() => axis.setDuration(meter.length())),
    [axis, meter]
  );
  const division = useMemo(() => createGrid(axis), [axis]);
  const markers = useMemo(
    () =>
      createMarkers({
        confirm,
        initial: MARKERS,
        length: ARRANGEMENT.length,
        places: meter,
        transport,
      }),
    [confirm, meter, transport]
  );
  // How a key of the clip view is heard, once the player is made after it.
  const played = useRef<ArrangementPlayer["monitor"]>(undefined);
  // The tracks, the sources and the history are made together: a duplicate, a delete or a clip's own notes is one step of it.
  const { clipView, editor, history, sources, tracks } = useMemo(() => {
    const made = createModelHistory();
    const heard = createSources({
      batch: made.batch,
      confirm,
      initial: benchSources(),
      places: meter,
      sequence,
    });
    const own = createTracks({
      automation: points,
      batch: made.batch,
      confirm,
      initial: [
        { id: "drums", parameters: [ROOM] },
        {
          automation: ["cutoff"],
          automationShown: true,
          id: "keys",
          kind: "midi",
          parameters: [CUTOFF],
          takes: TAKES,
        },
      ],
      parameters: PARAMETERS,
      selection: selected,
      sequence,
    });
    // The tracks before the clips and the points: an undo puts a track back before them.
    made.track(own);
    made.track(sequence);
    made.track(heard);
    made.track(points);
    made.track(markers);
    made.track(meter);
    made.track(edges);
    // What shows the clip selected: its edits to the notes are steps of the same history.
    const shows = createClipView({
      batch: made.batch,
      // A split of the notes cuts where the transport is.
      beat: transport.beat,
      // A note played or edited in the roll is heard through its track, as a key played live.
      play: (into, event) => played.current?.(into, event),
      sequence,
      sources: heard,
    });
    // What edits the sound of the audio clip shown: an edit is a step of the same history.
    const edits = createClipEditor({
      batch: made.batch,
      clipView: shows,
      sequence,
      sources: heard,
    });
    return {
      clipView: shows,
      editor: edits,
      history: made,
      sources: heard,
      tracks: own,
    };
  }, [confirm, edges, markers, meter, points, selected, sequence, transport]);
  // A MIDI clip loops its whole source unless it says otherwise: the sources say where a clip loops.
  const clips = useMemo(
    () =>
      createClips({
        clipboard,
        confirm,
        loopOf: sources.loopOf,
        places: meter,
        selection: selected,
        sequence,
      }),
    [clipboard, confirm, meter, selected, sequence, sources]
  );
  picturing.current = (shown) =>
    arrangementPictureOf({
      heard: tracks.heard,
      items: sequence.get(),
      nameOf: meter.nameOf,
      sources,
      time: timeMapOf(transport.state().bpm, meter.get().tempi),
      tracks: tracks.get(),
      window: shown,
    });
  // audio.js's engine makes and plays the clip's edits, its elements out of sight.
  useEffect(() => {
    const host = document.createElement("div");
    host.hidden = true;
    document.body.append(host);
    let live = true;
    createAudioJsEngine(host)
      .then((engine) => {
        if (live) {
          editor.connect(engine);
        } else {
          engine?.remove();
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
      editor.connect(null);
      host.remove();
    };
  }, [editor]);
  // A control moved writes while the transport records with the automation arm on: the recording is made later, a ref reads it.
  const recorded = useRef<Recording | null>(null);
  const automation = useMemo(
    () =>
      createAutomation({
        batch: history.batch,
        // A clip moved takes its points, one step of the history with the move: the history hears the clips first.
        clips: sequence,
        clipboard,
        confirm,
        join: history.join,
        // Written past the end, the arrangement lasts until there.
        lengthen: (end, origin) => lengthenTo(meter, end, origin),
        places: meter,
        position: transport.beat,
        selection: selected,
        sequence: points,
        tracks,
        writes: () => {
          const { automationArm, playing } = transport.state();
          return (
            automationArm &&
            playing &&
            (recorded.current?.get().recording ?? false)
          );
        },
      }),
    [
      clipboard,
      confirm,
      history,
      meter,
      points,
      selected,
      sequence,
      tracks,
      transport,
    ]
  );
  // Its points follow the clips once mounted: a memo made twice in development leaves one following.
  useEffect(() => automation.follow(), [automation]);
  // Each a step of the history: several models' commits are one.
  const time = useMemo(
    () =>
      createTimeCommands({
        batch: history.batch,
        clipboard,
        confirm,
        markers,
        meter,
        points,
        selection: selected,
        sequence,
        transport,
      }),
    [
      clipboard,
      confirm,
      history,
      markers,
      meter,
      points,
      selected,
      sequence,
      transport,
    ]
  );
  const takes = useMemo(
    () =>
      createTakes({
        confirm,
        places: meter,
        selection: selected,
        sequence,
        tracks,
      }),
    [confirm, meter, selected, sequence, tracks]
  );
  // What a recording takes in, as the settings say: the microphone, or a sound made in code.
  const inputs = useMemo(
    () => ({
      mic: createMicInput(),
      tone: createToneInput(transport),
    }),
    [transport]
  );
  const input = useRef(inputs.tone);
  input.current = settings["input.mic"] ? inputs.mic : inputs.tone;
  // Where the MIDI tracks' notes come from, as the settings say: an arpeggio made in code, or the page's MIDI devices.
  const noteSources = useMemo(
    () => ({
      code: createCodeNotes(transport),
      midi: createDeviceNotes(createMidiInput()),
    }),
    [transport]
  );
  const notesFrom = settings["notes.midi"]
    ? noteSources.midi
    : noteSources.code;
  const notes = useRef(notesFrom);
  notes.current = notesFrom;
  // Takes of the input and the notes, into the armed tracks: each pass a step of the same history.
  const recording = useMemo(
    () =>
      createRecording({
        batch: history.batch,
        input: { start: () => input.current.start() },
        // A take past the end makes the arrangement last until it ends.
        lengthen: (end, origin) => lengthenTo(meter, end, origin),
        meter,
        notes: noteInputOf(() => notes.current),
        sequence,
        sources,
        takes,
        tracks,
        transport,
      }),
    [history, meter, sequence, sources, takes, tracks, transport]
  );
  recorded.current = recording;
  // A command over several stretches is one step of the history the page keeps.
  batching.current = history.batch;
  // The recording's offset is the settings', and the agent's moves them, to the nearest they offer.
  const offset =
    RECORD_OFFSETS.find((ms) => settings[`offset.${ms}`]) ?? RECORD_OFFSETS[0];
  const offsetShown = useRef<number>(RECORD_OFFSETS[0]);
  useEffect(() => {
    if (offset !== offsetShown.current) {
      offsetShown.current = offset;
      recording.setOffset(offset, { reason: "settings", source: "user" });
    }
  }, [offset, recording]);
  useEffect(() => {
    let held = recording.get().offset;
    return recording.subscribe(() => {
      const now = recording.get().offset;
      if (now === held) {
        return;
      }
      held = now;
      const nearest = RECORD_OFFSETS.reduce((best, ms) =>
        Math.abs(ms - now) < Math.abs(best - now) ? ms : best
      );
      offsetShown.current = nearest;
      onSettingsChange?.(
        Object.fromEntries(
          RECORD_OFFSETS.slice(1).map((ms) => [`offset.${ms}`, ms === nearest])
        )
      );
    });
  }, [onSettingsChange, recording]);
  // The whole mix's volume, beside the tempo.
  const volume = useMemo(() => createParameter(MAIN_VOLUME), []);
  // The arrangement heard as the transport plays, the same under every framework's view.
  const keysInstrument =
    KEYS_INSTRUMENT_CHOICES.find((id) => settings[`instrument.${id}`]) ??
    DEFAULT_KEYS_INSTRUMENT;
  const heard = useRef(keysInstrument);
  heard.current = keysInstrument;
  const [player, setPlayer] = useState<ArrangementPlayer>();
  useEffect(() => {
    const made = createArrangementPlayer({
      automation,
      instrument: heard.current,
      meter,
      sequence,
      sources,
      tracks,
      transport,
      volume,
    });
    setPlayer(made);
    played.current = made.monitor;
    return () => {
      played.current = undefined;
      made.dispose();
    };
  }, [automation, meter, sequence, sources, tracks, transport, volume]);
  useEffect(
    () => player?.setInstrument(keysInstrument),
    [player, keysInstrument]
  );
  // An armed MIDI track plays the notes coming in, recording or not.
  useEffect(
    () =>
      player &&
      bindMonitor({ monitor: player.monitor, source: notesFrom, tracks }),
    [player, notesFrom, tracks]
  );
  const mountWeb = useCallback(
    async (into: Element) => {
      const { mountArrangementElements } = await import(
        "@/lab/experiments/arrangement/arrangement.web"
      );
      return mountArrangementElements(into, {
        automation,
        axis,
        clipView,
        editor,
        recording,
        clips,
        grid: division,
        loop: edges,
        markers,
        meter,
        selected,
        sequence,
        sources,
        takes,
        time,
        tracks,
        transport,
        view,
        volume,
      });
    },
    [
      automation,
      axis,
      clipView,
      editor,
      recording,
      clips,
      division,
      edges,
      markers,
      meter,
      selected,
      sequence,
      sources,
      takes,
      time,
      tracks,
      transport,
      view,
      volume,
    ]
  );
  const mountVue = useCallback(
    async (into: Element) => {
      const { mountArrangementVue } = await import(
        "@/lab/experiments/arrangement/arrangement.vue"
      );
      return mountArrangementVue(into, {
        automation,
        axis,
        clipView,
        editor,
        recording,
        clips,
        grid: division,
        loop: edges,
        markers,
        meter,
        selected,
        sequence,
        sources,
        takes,
        time,
        tracks,
        transport,
        view,
        volume,
      });
    },
    [
      automation,
      axis,
      clipView,
      editor,
      recording,
      clips,
      division,
      edges,
      markers,
      meter,
      selected,
      sequence,
      sources,
      takes,
      time,
      tracks,
      transport,
      view,
      volume,
    ]
  );

  useEffect(() => {
    const agent = getAgent();
    const stops = [
      agent.register(sequence),
      agent.register(transport),
      agent.register(markers),
      agent.register(meter),
      agent.register(selected),
      agent.register(clips),
      agent.register(clipboard),
      agent.register(time),
      agent.register(division),
      agent.register(view),
      agent.register(tracks),
      agent.register(takes),
      agent.register(automation),
      agent.register(sources),
      agent.register(clipView),
      agent.register(clipView.notes),
      agent.register(clipView.notesView),
      agent.register(clipView.tools),
      agent.register(clipView.notesGrid),
      agent.register(clipView.commands),
      agent.register(recording),
      agent.register(volume),
      // A sound stays on an audio track, notes on a MIDI one.
      holdKinds(sequence, { clip: sources.kindOf, lane: tracks.kindOf }),
      sequence.guard((_, details) => {
        onChange({ cancel: details.cancel, source: details.source });
      }),
    ];
    return () => {
      transport.stop();
      for (const stop of stops) {
        stop();
      }
    };
  }, [
    automation,
    clipView,
    clipboard,
    clips,
    division,
    markers,
    meter,
    onChange,
    recording,
    selected,
    sequence,
    sources,
    takes,
    time,
    tracks,
    transport,
    view,
    volume,
  ]);

  // The count-in's length is the settings': a choice switches it on, and the agent's length moves them.
  const countBars =
    COUNT_IN_BARS.find((bars) => settings[`count.${bars}`]) ?? COUNT_IN_BARS[0];
  useEffect(() => {
    if (transport.state().countIn.bars !== countBars) {
      transport.countIn(countBars, { reason: "settings", source: "user" });
    }
  }, [countBars, transport]);
  useEffect(() => {
    let { countIn } = transport.state();
    return transport.subscribe(() => {
      const now = transport.state().countIn;
      if (now.bars !== countIn.bars) {
        onSettingsChange?.(
          Object.fromEntries(
            COUNT_IN_BARS.map((each) => [`count.${each}`, each === now.bars])
          )
        );
      }
      countIn = now;
    });
  }, [onSettingsChange, transport]);

  // The clips' look is the settings', and an agent's look moves the settings.
  const clipsLook = useMemo(() => clipSettings.read(settings), [settings]);
  useEffect(() => {
    view.wear(clipLookOf(clipsLook), { reason: "settings", source: "user" });
  }, [clipsLook, view]);
  useEffect(() => {
    let worn = view.look();
    return view.subscribe(() => {
      if (view.look() !== worn) {
        worn = view.look();
        onSettingsChange?.(clipSettings.write(worn));
      }
    });
  }, [onSettingsChange, view]);

  return (
    <div className="flex h-full w-full flex-col">
      {settings.offscreen ? (
        <p className="p-6 text-muted-foreground text-sm">
          No view: the arrangement and the transport are still there for the
          agent.
        </p>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="@container/bar sticky top-0 z-10 shrink-0 border-b bg-background px-3 py-2">
            <div className="flex items-center justify-between gap-6 @max-2xl/bar:gap-2">
              <div className="min-w-0 flex-1" data-agent-hidden>
                {settings.vue || settings.web ? null : (
                  <TransportBar
                    automatable
                    countable
                    meter={meter}
                    metronomable
                    recording={recording}
                    shortcuts={transportSwitchKeys}
                    transport={transport}
                    volume={volume}
                  />
                )}
              </div>
              <HistoryButtons history={history} />
            </div>
          </div>
          {/* The arrangement is the models' to the agent; the clip view's sound is its waveform's. */}
          <div className="min-h-0 flex-1">
            {settings.vue || settings.web ? (
              <Mounted
                className="h-full [&>div]:h-full"
                mount={settings.vue ? mountVue : mountWeb}
              />
            ) : (
              <Views
                automation={automation}
                axis={axis}
                clips={clips}
                clipView={clipView}
                division={division}
                edges={edges}
                editor={editor}
                markers={markers}
                meter={meter}
                recording={recording}
                selected={selected}
                sequence={sequence}
                sources={sources}
                takes={takes}
                time={time}
                tracks={tracks}
                transport={transport}
                view={view}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
