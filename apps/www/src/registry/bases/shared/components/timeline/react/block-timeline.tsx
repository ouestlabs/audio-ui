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
  DropdownMenuGroup,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { toggleVariants } from "@/components/ui/toggle";
import type { ChoiceParameter, ParameterDescriptor } from "@/engine/device";
import { createMidiInput } from "@/engine/midi";
import { pageAgent } from "@/models/agent";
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
import { bindNoteTools, NOTE_TOOLS_CLASS } from "@/models/note-editor/bar";
import { createParameter, type Parameter } from "@/models/parameter";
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
  type Item,
  type Sequence,
  type SequenceSpec,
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
  createTransport,
  type LoopModel,
  loopOf,
  type Transport,
} from "@/models/transport";
import { createView, type View } from "@/models/view";
import type { TimelineWindow } from "@/primitives/timeline";
import { PianoRollStrip } from "@/registry/bases/shared/audio-ui/elements/piano-roll";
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
} from "@/registry/bases/shared/audio-ui/elements/timeline";
import { useFolded } from "@/registry/bases/shared/audio-ui/elements/transport";
import {
  Waveform,
  WaveformRegion,
  WaveformRegionHandle,
} from "@/registry/bases/shared/audio-ui/elements/waveform";
import { ChoiceSubmenu } from "@/registry/bases/shared/audio-ui/panels/choice-menu";
import {
  HistoryButtons,
  HistoryMenuItems,
} from "@/registry/bases/shared/audio-ui/panels/history-buttons";
import { NoteRoll } from "@/registry/bases/shared/audio-ui/panels/note-roll";
import { TransportBar } from "@/registry/bases/shared/audio-ui/panels/transport-bar";
import {
  type ArrangementPlayer,
  createArrangementPlayer,
} from "@/registry/lib/arrangement/arrangement-player";
import { demoArrangementSources } from "@/registry/lib/demo/demo-arrangement";
import {
  DEFAULT_KEYS_INSTRUMENT,
  KEYS_INSTRUMENT_CHOICES,
  KEYS_INSTRUMENTS,
  type KeysInstrumentId,
} from "@/registry/lib/devices/keys-instrument";
import {
  CLIP_EDGE_LABELS,
  type ClipEditor,
  createClipEditor,
  createSoundEngine,
  editorPropsOf,
  placeIn,
  type SoundNames,
} from "@/registry/lib/editing/clip-editor";
import {
  bindMonitor,
  createCodeNotes,
  createDeviceNotes,
  noteInputOf,
} from "@/registry/lib/input/note-input";
import {
  createMicInput,
  createToneInput,
} from "@/registry/lib/input/record-input";
import { cn } from "@/registry/lib/utils";
import { webAudio } from "@/registry/lib/web-audio";

type Track = ReturnType<typeof tracksOf>[number];

/** Eight bars of 4/4 on three tracks, on a grid of beats. */
const ARRANGEMENT: SequenceSpec = {
  id: "arrangement",
  kind: "clips",
  label: "Arrangement",
  lanes: [
    { id: "drums", label: "Drums" },
    { id: "bass", label: "Bass" },
    { id: "keys", label: "Keys" },
  ],
  length: 32,
  step: 0.25,
};

/** The keys' take lanes: three passes at its chords, which its own lane plays the second of. */
const TAKES = [
  { id: "keys-take-1", name: "Take 1" },
  { id: "keys-take-2", name: "Take 2" },
  { id: "keys-take-3", name: "Take 3" },
];

/** A song's start: drums all along, the bass from bar 3, chords from bar 5, from the second of three takes, the third begun a bar late. */
const CLIPS: Item[] = [
  {
    id: "beat",
    lane: "drums",
    length: 32,
    name: "Beat",
    source: "beat",
    start: 0,
  },
  {
    fadeIn: 1,
    id: "groove",
    lane: "bass",
    length: 24,
    name: "Groove",
    source: "groove",
    start: 8,
  },
  {
    id: "chords",
    lane: "keys",
    length: 16,
    name: "Chords",
    source: "chords-2",
    start: 16,
  },
  ...[16, 16, 12].map((length, index) => ({
    id: `chords-${index + 1}`,
    lane: `keys-take-${index + 1}`,
    length,
    name: `Chords ${index + 1}`,
    source: `chords-${index + 1}`,
    start: 32 - length,
  })),
];

/** What every track's automation can be of: its volume and its pan. */
const PARAMETERS: readonly ParameterDescriptor[] = [
  {
    default: 0,
    id: "volume",
    label: "Volume",
    max: 6,
    min: -70,
    step: 0.1,
    unit: "dB",
  },
  {
    anchor: 0,
    default: 0,
    format: (value) => {
      if (value === 0) {
        return "C";
      }
      return value < 0 ? `${-value}L` : `${value}R`;
    },
    id: "pan",
    label: "Pan",
    max: 50,
    min: -50,
    step: 1,
  },
];

/** The whole mix's volume, into the output: at its bottom, silence. */
const MAIN_VOLUME: ParameterDescriptor = {
  default: 0,
  id: "main-volume",
  label: "Main volume",
  max: 6,
  min: -70,
  step: 0.1,
  unit: "dB",
};

/** The keys' cutoff, on a log scale, and a switch of the drums': a track's own parameters, beside every track's. */
const CUTOFF: ParameterDescriptor = {
  default: 20_000,
  id: "cutoff",
  label: "Cutoff",
  max: 20_000,
  min: 20,
  scale: "log",
  unit: "Hz",
};
const ROOM: ParameterDescriptor = {
  default: false,
  id: "room",
  kind: "toggle",
  label: "Room",
};

/** The automation's points: a lane per parameter of each track, which the tracks name. */
const AUTOMATION: SequenceSpec = {
  id: "automation",
  kind: "points",
  label: "Automation",
  length: 32,
  step: 0.25,
};

/** The keys' cutoff opening through the chorus, the bass coming up as it enters, the drums' room on for the chorus. */
const POINTS: Item[] = [
  { id: "cutoff-1", lane: "keys/cutoff", length: 0, start: 16, value: 400 },
  {
    curve: 0.4,
    id: "cutoff-2",
    lane: "keys/cutoff",
    length: 0,
    start: 28,
    value: 12_000,
  },
  { id: "cutoff-3", lane: "keys/cutoff", length: 0, start: 32, value: 12_000 },
  { id: "volume-1", lane: "bass/volume", length: 0, start: 8, value: -24 },
  { id: "volume-2", lane: "bass/volume", length: 0, start: 12, value: 0 },
  { id: "room-1", lane: "drums/room", length: 0, start: 0, value: 0 },
  { id: "room-2", lane: "drums/room", length: 0, start: 16, value: 1 },
  { id: "room-3", lane: "drums/room", length: 0, start: 24, value: 0 },
];

/** The width of the track headers in an arrangement `width` px wide, what the lanes start after: less in a narrow one. `FRAME_CLASS` is the same in CSS. */
const headerWidth = (width: number) =>
  Math.min(220, Math.max(128, width * 0.3));

/** What an arrangement is in: a container, the width of its track headers set from its own. */
const FRAME_CLASS =
  "@container [--timeline-header-width:clamp(128px,30cqw,220px)]";

/** As wide as the track headers. */
const HEADER_CLASS = "w-(--timeline-header-width)";

/** The track headers' column where there is no track: under the last one, and beside the time. */
const COLUMN_CLASS =
  "sticky left-0 z-20 shrink-0 border-foreground/20 border-e bg-background";

/** The sections of the song, named on the markers row: where each begins, in beats. */
const MARKERS = [
  { at: 0, name: "Intro" },
  { at: 8, name: "Verse" },
  { at: 16, name: "Chorus" },
] as const;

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
            toggleVariants({ size: "sm", variant: "default" }),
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
              toggleVariants({ size: "sm", variant: "default" }),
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
            toggleVariants({ size: "sm", variant: "default" }),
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
            toggleVariants({ size: "sm", variant: "default" }),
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

/** A MIDI clip's notes in the note roll, over the span of its source, the transport's playhead across them; over them, its brace while the clip loops, else its region, whose edges trim it; what it does not play shaded. */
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
          className={NOTE_TOOLS_CLASS}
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

/** What a recording of sound takes in: a note on each beat made in code, or the microphone, which the browser asks for first. */
const SOUND_INPUT: ChoiceParameter = {
  default: "tone",
  id: "sound-input",
  kind: "choice",
  label: "Record sound from",
  options: [
    { label: "Made in code", value: "tone" },
    { label: "Microphone", value: "mic" },
  ],
};

/** Where a MIDI track's notes come from, recorded and heard while it is armed: an arpeggio made in code, or the page's MIDI devices. */
const NOTES_INPUT: ChoiceParameter = {
  default: "code",
  id: "notes-input",
  kind: "choice",
  label: "Record notes from",
  options: [
    { label: "Made in code", value: "code" },
    { label: "MIDI devices", value: "midi" },
  ],
};

/** What the keys' notes play through: an instrument of the registry, at its defaults. */
const KEYS_INSTRUMENT: ChoiceParameter = {
  default: DEFAULT_KEYS_INSTRUMENT,
  id: "keys-instrument",
  kind: "choice",
  label: "Keys instrument",
  options: KEYS_INSTRUMENT_CHOICES.map((id) => ({
    label: KEYS_INSTRUMENTS[id].name,
    value: id,
  })),
};

/** A choice's value, as it changes. */
function useChosen(parameter: Parameter) {
  return String(
    useSyncExternalStore(parameter.subscribe, parameter.get, parameter.get)
  );
}

/**
 * An arrangement for a whole screen: clips of sound and of notes on tracks,
 * with take lanes, automation lanes, markers, a meter and tempo lane, a
 * loop, and the clip view under it, which edits a clip's notes or its sound;
 * a transport that plays it all, records sound or notes into the armed
 * tracks, each pass a step, and undo and redo. The page's agent reaches
 * every model: the clips, the tracks, the takes, the automation, the time,
 * the markers, the transport and the recording.
 */
export default function BlockTimeline() {
  const meter = useMemo(() => createMeter({ length: ARRANGEMENT.length }), []);
  const sequence = useMemo(
    () => createSequence(ARRANGEMENT, { items: CLIPS, places: meter }),
    [meter]
  );
  const transport = useMemo(() => createTransport({ meter }), [meter]);
  const points = useMemo(
    () => createSequence(AUTOMATION, { items: POINTS, places: meter }),
    [meter]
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
        initial: MARKERS,
        length: ARRANGEMENT.length,
        places: meter,
        transport,
      }),
    [meter, transport]
  );
  // How a key of the clip view is heard, once the player is made after it.
  const played = useRef<ArrangementPlayer["monitor"]>(undefined);
  // The tracks, the sources and the history are made together: a duplicate, a delete or a clip's own notes is one step of it.
  const { clipView, editor, history, names, sources, tracks } = useMemo(() => {
    const made = createModelHistory();
    const heard = createSources({
      batch: made.batch,
      initial: demoArrangementSources(),
      places: meter,
      sequence,
    });
    const own = createTracks({
      automation: points,
      batch: made.batch,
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
    // The sounds the edits' scripts open by name, which the engine reads.
    const opened: SoundNames = {};
    // What edits the sound of the audio clip shown: an edit is a step of the same history.
    const edits = createClipEditor({
      batch: made.batch,
      clipView: shows,
      names: opened,
      sequence,
      sources: heard,
    });
    return {
      clipView: shows,
      editor: edits,
      history: made,
      names: opened,
      sources: heard,
      tracks: own,
    };
  }, [edges, markers, meter, points, selected, sequence, transport]);
  // A MIDI clip loops its whole source unless it says otherwise: the sources say where a clip loops.
  const clips = useMemo(
    () =>
      createClips({
        clipboard,
        loopOf: sources.loopOf,
        places: meter,
        selection: selected,
        sequence,
      }),
    [clipboard, meter, selected, sequence, sources]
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
  // audio.js makes and plays the clip's edits, on the page's context.
  useEffect(() => {
    editor.connect(
      createSoundEngine({
        context: () => webAudio.getContext(),
        sources: names,
      })
    );
    return () => editor.connect(null);
  }, [editor, names]);
  useEffect(() => () => editor.destroy(), [editor]);
  // A control moved writes while the transport records with the automation arm on: the recording is made later, a ref reads it.
  const recorded = useRef<Recording | null>(null);
  const automation = useMemo(
    () =>
      createAutomation({
        batch: history.batch,
        // A clip moved takes its points, one step of the history with the move: the history hears the clips first.
        clips: sequence,
        clipboard,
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
    [clipboard, history, meter, points, selected, sequence, tracks, transport]
  );
  // Its points follow the clips once mounted: a memo made twice in development leaves one following.
  useEffect(() => automation.follow(), [automation]);
  // Each a step of the history: several models' commits are one.
  const time = useMemo(
    () =>
      createTimeCommands({
        batch: history.batch,
        clipboard,
        markers,
        meter,
        points,
        selection: selected,
        sequence,
        transport,
      }),
    [clipboard, history, markers, meter, points, selected, sequence, transport]
  );
  const takes = useMemo(
    () =>
      createTakes({
        places: meter,
        selection: selected,
        sequence,
        tracks,
      }),
    [meter, selected, sequence, tracks]
  );
  // What a recording takes in, and the keys play through: choices of the bar, which the agent reaches too.
  const { keysInstrument, notesInput, soundInput, volume } = useMemo(
    () => ({
      keysInstrument: createParameter(KEYS_INSTRUMENT),
      notesInput: createParameter(NOTES_INPUT),
      soundInput: createParameter(SOUND_INPUT),
      // The whole mix's volume, beside the tempo.
      volume: createParameter(MAIN_VOLUME),
    }),
    []
  );
  const inputs = useMemo(
    () => ({
      mic: createMicInput(() => webAudio.getContext()),
      tone: createToneInput(transport),
    }),
    [transport]
  );
  const soundFrom = useChosen(soundInput) === "mic" ? inputs.mic : inputs.tone;
  const input = useRef(soundFrom);
  input.current = soundFrom;
  const noteSources = useMemo(
    () => ({
      code: createCodeNotes(transport),
      midi: createDeviceNotes(createMidiInput()),
    }),
    [transport]
  );
  const notesFrom =
    useChosen(notesInput) === "midi" ? noteSources.midi : noteSources.code;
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
  // The arrangement heard as the transport plays, on the page's context.
  const instrument = useChosen(keysInstrument) as KeysInstrumentId;
  const heard = useRef(instrument);
  heard.current = instrument;
  const [player, setPlayer] = useState<ArrangementPlayer>();
  useEffect(() => {
    const made = createArrangementPlayer({
      automation,
      context: () => webAudio.getContext(),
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
  useEffect(() => player?.setInstrument(instrument), [player, instrument]);
  // An armed MIDI track plays the notes coming in, recording or not.
  useEffect(
    () =>
      player &&
      bindMonitor({ monitor: player.monitor, source: notesFrom, tracks }),
    [player, notesFrom, tracks]
  );

  useEffect(() => {
    const agent = pageAgent();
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
      agent.register(soundInput),
      agent.register(notesInput),
      agent.register(keysInstrument),
      // A sound stays on an audio track, notes on a MIDI one.
      holdKinds(sequence, { clip: sources.kindOf, lane: tracks.kindOf }),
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
    keysInstrument,
    markers,
    meter,
    notesInput,
    recording,
    selected,
    sequence,
    soundInput,
    sources,
    takes,
    time,
    tracks,
    transport,
    view,
    volume,
  ]);

  const bar = useRef<HTMLDivElement>(null);
  const folded = useFolded(bar);

  return (
    <div className="cn-audio-panel flex h-full min-h-144 w-full min-w-0 flex-col overflow-hidden border bg-card">
      <div
        className="@container/bar flex shrink-0 items-center justify-between gap-6 border-b px-3 py-2 @max-2xl/bar:gap-2"
        ref={bar}
      >
        <div className="min-w-0 flex-1" data-agent-hidden>
          <TransportBar
            automatable
            countable
            menu={
              <>
                {folded ? (
                  <>
                    <HistoryMenuItems history={history} />
                    <DropdownMenuSeparator />
                  </>
                ) : null}
                <DropdownMenuGroup>
                  <ChoiceSubmenu parameter={soundInput} />
                  <ChoiceSubmenu parameter={notesInput} />
                  <ChoiceSubmenu parameter={keysInstrument} />
                </DropdownMenuGroup>
              </>
            }
            meter={meter}
            metronomable
            punchable
            recording={recording}
            shortcuts={transportSwitchKeys}
            transport={transport}
            volume={volume}
          />
        </div>
        {/* Where the bar has no room, the history goes into the transport's ⋯: it stays mounted, for its keys. */}
        <div className={cn("shrink-0", folded && "hidden")}>
          <HistoryButtons history={history} />
        </div>
      </div>
      {/* What it shows takes the height it is given, adding none: the clip view opens in its share of it. */}
      <div className="relative min-h-0 flex-1">
        <div className="absolute inset-0">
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
        </div>
      </div>
    </div>
  );
}
