import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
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
import { Toggle } from "@/components/ui/toggle";
import { getAgent } from "@/lab/agent/bridge";
import {
  ARRANGEMENT,
  CLIPS,
  HEADER_CLASS,
  headerWidth,
  MARKERS,
} from "@/lab/experiments/arrangement/arrangement.model";
import { HistoryButtons } from "@/lab/experiments/history-buttons";
import { Mounted } from "@/lab/experiments/mounted";
import { TransportBar } from "@/lab/experiments/transport/transport-bar";
import type { BenchProps } from "@/lab/types";
import { cn } from "@/lib/utils";
import {
  createArrangementHandlers,
  keyOnMarker,
  markerOnLane,
} from "@/models/arrangement";
import { snapPointsOf } from "@/models/arrangement/clip-drag";
import { bindClips } from "@/models/arrangement/clip-gestures";
import { CLIP_LOOK_CLASS, clipLook } from "@/models/arrangement/clip-look";
import { LOOP_OFF_CLASS, nameField } from "@/models/arrangement/gestures";
import { bindGrid } from "@/models/arrangement/grid-menu";
import { bindLocators } from "@/models/arrangement/locators";
import { bindMeterLane } from "@/models/arrangement/meter-lane";
import { bindSelection } from "@/models/arrangement/selection-gestures";
import { bindViewKeys } from "@/models/arrangement/view-keys";
import { createTimeAxis, type TimeAxis } from "@/models/axis";
import { createClipboard } from "@/models/clipboard";
import { type Clips, createClips } from "@/models/clips";
import { createGrid, type GridModel } from "@/models/grid";
import { createModelHistory } from "@/models/history";
import { createLayout, type Layout } from "@/models/layout";
import { createMarkers, type Marker, type Markers } from "@/models/markers";
import { createMeter, type Meter } from "@/models/meter";
import { createParameter, type Parameter } from "@/models/parameter";
import {
  useSequence,
  useTimeAxis,
  useToggle,
  useTransport,
  useView,
} from "@/models/react";
import { createSelection, type Selection } from "@/models/selection";
import {
  createSequence,
  type Sequence,
  type tracksOf,
} from "@/models/sequence";
import { createTimeCommands, type TimeCommands } from "@/models/time-commands";
import {
  createTransport,
  type LoopModel,
  loopOf,
  type Transport,
} from "@/models/transport";
import { createView, type View } from "@/models/view";

type Track = ReturnType<typeof tracksOf>[number];

/** A track's switches: its mute and its solo, each a parameter the agent sees. */
interface Switches {
  mute: Parameter;
  solo: Parameter;
}

/** How short and how tall a track goes, and by what it steps: a track is a lane of 64px unless it is told. */
const DEFAULT_TRACK_HEIGHT = 64;
const MIN_TRACK_HEIGHT = 48;
const MAX_TRACK_HEIGHT = 240;
const TRACK_HEIGHT_STEP = 8;

/** A row of the head: the grid's menu over the track headers' column, which its binding draws, and its lanes. */
function HeadRow({ children }: { children: ReactNode }) {
  return (
    <div className="sticky top-0 z-40 flex w-max min-w-full shrink-0 border-foreground/20 border-b bg-background">
      <div
        className={cn(
          HEADER_CLASS,
          "sticky left-0 z-20 flex min-h-6 shrink-0 items-center self-stretch border-foreground/20 border-e bg-background ps-3 text-muted-foreground text-xs tabular-nums"
        )}
      >
        <div data-grid-menu="" />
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
      className="pointer-events-auto z-10 cursor-ew-resize border-s-2 border-foreground bg-background pe-1.5 font-medium outline-none focus-visible:bg-accent"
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

/** One track: its header with its name, mute and solo, and its lane of clips. */
function TrackRow({
  grid,
  height,
  onResize,
  onResized,
  selection,
  switches,
  track,
}: {
  grid: number;
  /** A height set by hand, or none: the track keeps its own. */
  height?: number;
  onResize: (
    track: string,
    height: number | undefined,
    source: string,
    during: boolean
  ) => void;
  onResized: () => void;
  selection: readonly string[];
  switches: Switches;
  track: Track;
}) {
  const mute = useToggle(switches.mute);
  const solo = useToggle(switches.solo);
  const onHeightChange = useCallback(
    (next: number | undefined, details?: { source?: string }) =>
      onResize(track.id, next, details?.source ?? "mouse", true),
    [onResize, track.id]
  );
  return (
    <TimelineTrack
      aria-label={track.label}
      // A height set by hand holds; the rest of the tracks share the room there is.
      className={
        height === undefined
          ? "relative min-w-full w-max shrink-0 grow basis-16 border-foreground/20 border-b"
          : "relative min-w-full w-max border-foreground/20 border-b"
      }
      height={height}
      maxHeight={MAX_TRACK_HEIGHT}
      minHeight={MIN_TRACK_HEIGHT}
      onHeightChange={onHeightChange}
      onHeightCommitted={onResized}
      step={TRACK_HEIGHT_STEP}
      track={track.id}
    >
      <TimelineTrackHeader
        className={cn(
          HEADER_CLASS,
          "flex items-center gap-1 border-foreground/20 px-2"
        )}
      >
        <span className="flex-1 truncate font-medium text-sm">
          {track.label}
        </span>
        <Toggle {...mute} className="size-6 px-0" size="sm" variant="outline">
          M
        </Toggle>
        <Toggle {...solo} className="size-6 px-0" size="sm" variant="outline">
          S
        </Toggle>
      </TimelineTrackHeader>
      <TimelineLane
        className="h-auto flex-1 border-b-0"
        data-track={track.id}
        gridStep={grid}
      >
        <TimelinePlayhead />
        {track.clips.map((clip) => {
          const { title, ...look } = clipLook(clip);
          return (
            <TimelineClip
              {...look}
              aria-label={`${track.label}, ${title}`}
              className={CLIP_LOOK_CLASS}
              clip={clip.id}
              key={clip.id}
              selected={selection.includes(clip.id)}
              value={clip.value}
            >
              <TimelineClipHeader>{title}</TimelineClipHeader>
              <TimelineClipFade edge="in" />
              <TimelineClipFade edge="out" />
              <TimelineClipHandle
                aria-label={`${clip.name} start`}
                edge="start"
              />
              <TimelineClipHandle aria-label={`${clip.name} end`} edge="end" />
              <TimelineClipFadeHandle
                aria-label={`${clip.name} fade in`}
                edge="in"
              />
              <TimelineClipFadeHandle
                aria-label={`${clip.name} fade out`}
                edge="out"
              />
            </TimelineClip>
          );
        })}
      </TimelineLane>
      <TimelineTrackResizeHandle aria-label={`${track.label} height`} />
    </TimelineTrack>
  );
}

/** The arrangement: the transport bar, the ruler with the loop, and a row per track. */
function Views({
  clips,
  division,
  meter,
  sequence,
  layout,
  edges,
  markers,
  switches,
  transport,
  axis,
  selected,
  time,
  view,
}: {
  axis: TimeAxis;
  clips: Clips;
  division: GridModel;
  selected: Selection;
  view: View;
  layout: Layout;
  /** The loop's edges, as the history keeps them. */
  edges: LoopModel;
  markers: Markers;
  sequence: Sequence;
  switches: Record<string, Switches>;
  meter: Meter;
  /** The time commands, through every track. */
  time: TimeCommands;
  transport: Transport;
}) {
  const { selection, timeline, tracks } = useSequence(sequence);
  const shown = useView(view);
  const changes = useSyncExternalStore(
    (listener) => meter.subscribe(() => listener()),
    meter.get,
    meter.get
  );
  const meterLane = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const lane = meterLane.current;
    return lane
      ? bindMeterLane(
          lane,
          { meter, transport },
          { step: () => axis.snapStep(sequence.spec.step) }
        )
      : undefined;
  }, [axis, meter, sequence, transport]);
  const named = useSyncExternalStore(
    (listener) => markers.subscribe(() => listener()),
    markers.get,
    markers.get
  );
  const heights = useSyncExternalStore(
    (listener) => layout.subscribe(() => listener()),
    layout.get,
    layout.get
  );
  const onResize = useCallback(
    (
      track: string,
      height: number | undefined,
      source: string,
      during: boolean
    ) => {
      if (during) {
        layout.begin({ reason: "resize", source });
      }
      layout.resize(track, height, { reason: "resize", source });
    },
    [layout]
  );
  const onResized = useCallback(() => layout.end(), [layout]);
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
      bindGrid(root, division, axis),
      bindClips(root, { clips, selection: selected, sequence, time }),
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
    axis,
    clips,
    division,
    markers,
    meter,
    selected,
    sequence,
    time,
    transport,
    view,
    zoom.frame,
  ]);
  const on = useMemo(
    () =>
      createArrangementHandlers({
        layout,
        loop: edges,
        markers,
        sequence,
        transport,
      }),
    [edges, layout, markers, sequence, transport]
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
    <div className="@container h-full w-full" ref={zoom.frame}>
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
          <TimelineViewport className="flex flex-1 flex-col" scrollbar="hidden">
            <HeadRow>
              <TimelineLane
                aria-label="Loop and markers"
                className="h-5 select-none whitespace-nowrap border-b-0 text-foreground text-xs"
                onDoubleClick={onMarkerLaneDoubleClick}
              >
                <TimelineRegion
                  aria-label="Loop"
                  className={loop.on ? undefined : LOOP_OFF_CLASS}
                  data-punch-in={play.state.punch.in ? "" : undefined}
                  data-punch-out={play.state.punch.out ? "" : undefined}
                  onValueChange={on.onLoopChange}
                  onValueCommit={on.onLoopCommit}
                  value={[loop.start, loop.end]}
                >
                  <TimelineRegionHandle aria-label="Loop start" edge="start" />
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
              <TimelineLane
                aria-label="Signatures and tempi"
                className="h-5 select-none border-b-0 text-xs"
              >
                <div className="absolute inset-0" ref={meterLane} />
              </TimelineLane>
              <TimelineRuler
                aria-label="Position"
                className="h-5 border-b-0"
                getAriaValueText={transport.nameOf}
              >
                <TimelineTicks />
                <TimelinePlayhead />
              </TimelineRuler>
            </HeadRow>
            {tracks.map((track) => {
              const own = switches[track.id];
              return own ? (
                <TrackRow
                  grid={zoom.state.lines}
                  height={heights[track.id]}
                  key={track.id}
                  onResize={onResize}
                  onResized={onResized}
                  selection={selection}
                  switches={own}
                  track={track}
                />
              ) : null;
            })}
            <div className="sticky bottom-0 z-40 mt-auto flex w-max min-w-full shrink-0 border-foreground/20 border-t bg-background">
              <div
                className={cn(
                  HEADER_CLASS,
                  "sticky left-0 z-20 shrink-0 border-foreground/20 border-e bg-background"
                )}
              />
              <TimelineLane className="h-5 flex-1 border-b-0">
                <TimelineTicks scale="time" />
                <TimelinePlayhead />
              </TimelineLane>
            </div>
          </TimelineViewport>
          <TimelineTrackScrollbar />
        </div>
        <div className="flex shrink-0 items-stretch">
          <span
            aria-hidden="true"
            className={cn(HEADER_CLASS, "shrink-0 border-y border-e bg-muted")}
          />
          <TimelineScrollbar className="min-w-0 flex-1" />
        </div>
      </Timeline>
    </div>
  );
}

/**
 * An arrangement: clips on tracks, a transport, each track's mute and solo.
 * The agent arranges the clips in bars and track names, plays, loops and
 * mutes, through the models, so it does with the arrangement gone too.
 */
export function ArrangementBench({ confirm, onChange, settings }: BenchProps) {
  const meter = useMemo(
    () => createMeter({ confirm, length: ARRANGEMENT.length }),
    [confirm]
  );
  const sequence = useMemo(
    () => createSequence(ARRANGEMENT, { confirm, items: CLIPS, places: meter }),
    [confirm, meter]
  );
  const transport = useMemo(() => createTransport({ meter }), [meter]);
  const edges = useMemo(() => loopOf(transport), [transport]);
  const selected = useMemo(
    () => createSelection({ places: meter, sequence, transport }),
    [meter, sequence, transport]
  );
  const clipboard = useMemo(
    () => createClipboard({ trackName: sequence.laneName }),
    [sequence]
  );
  const clips = useMemo(
    () =>
      createClips({
        clipboard,
        confirm,
        places: meter,
        selection: selected,
        sequence,
      }),
    [clipboard, confirm, meter, selected, sequence]
  );
  const view = useMemo(
    () =>
      createView({
        duration: ARRANGEMENT.length,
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
  const switches = useMemo(
    () =>
      Object.fromEntries(
        (ARRANGEMENT.lanes ?? []).map((lane) => [
          lane.id,
          {
            mute: createParameter({
              default: false,
              id: `${lane.id}-mute`,
              kind: "toggle",
              label: `Mute ${lane.label}`,
            }),
            solo: createParameter({
              default: false,
              id: `${lane.id}-solo`,
              kind: "toggle",
              label: `Solo ${lane.label}`,
            }),
          },
        ])
      ) as Record<string, Switches>,
    []
  );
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
  const layout = useMemo(
    () =>
      createLayout({
        confirm,
        defaultHeight: DEFAULT_TRACK_HEIGHT,
        maxHeight: MAX_TRACK_HEIGHT,
        minHeight: MIN_TRACK_HEIGHT,
        step: TRACK_HEIGHT_STEP,
        tracks: (ARRANGEMENT.lanes ?? []).map((lane) => lane.id),
      }),
    [confirm]
  );
  const history = useMemo(() => {
    const made = createModelHistory();
    made.track(sequence);
    made.track(markers);
    made.track(meter);
    made.track(edges);
    made.track(layout);
    for (const own of Object.values(switches)) {
      made.track(own.mute);
      made.track(own.solo);
    }
    return made;
  }, [edges, layout, markers, meter, sequence, switches]);
  // Each a step of the history: several models' commits are one.
  const time = useMemo(
    () =>
      createTimeCommands({
        batch: history.batch,
        clipboard,
        confirm,
        markers,
        meter,
        selection: selected,
        sequence,
        transport,
      }),
    [clipboard, confirm, history, markers, meter, selected, sequence, transport]
  );
  const mountWeb = useCallback(
    async (into: Element) => {
      const { mountArrangementElements } = await import(
        "@/lab/experiments/arrangement/arrangement.web"
      );
      return mountArrangementElements(into, {
        axis,
        clips,
        grid: division,
        layout,
        loop: edges,
        markers,
        meter,
        selected,
        sequence,
        switches,
        time,
        transport,
        view,
      });
    },
    [
      axis,
      clips,
      division,
      edges,
      layout,
      markers,
      meter,
      selected,
      sequence,
      switches,
      time,
      transport,
      view,
    ]
  );
  const mountVue = useCallback(
    async (into: Element) => {
      const { mountArrangementVue } = await import(
        "@/lab/experiments/arrangement/arrangement.vue"
      );
      return mountArrangementVue(into, {
        axis,
        clips,
        grid: division,
        layout,
        loop: edges,
        markers,
        meter,
        selected,
        sequence,
        switches,
        time,
        transport,
        view,
      });
    },
    [
      axis,
      clips,
      division,
      edges,
      layout,
      markers,
      meter,
      selected,
      sequence,
      switches,
      time,
      transport,
      view,
    ]
  );

  useEffect(() => {
    const agent = getAgent();
    const stops = [
      agent.register(sequence),
      agent.register(transport),
      agent.register(markers),
      agent.register(meter),
      agent.register(layout),
      agent.register(selected),
      agent.register(clips),
      agent.register(clipboard),
      agent.register(time),
      agent.register(division),
      agent.register(view),
      ...Object.values(switches).flatMap((own) => [
        agent.register(own.mute),
        agent.register(own.solo),
      ]),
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
    clipboard,
    clips,
    division,
    layout,
    markers,
    meter,
    onChange,
    selected,
    sequence,
    switches,
    time,
    transport,
    view,
  ]);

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
                  <TransportBar meter={meter} transport={transport} />
                )}
              </div>
              <HistoryButtons history={history} />
            </div>
          </div>
          <div className="min-h-0 flex-1" data-agent-hidden>
            {settings.vue || settings.web ? (
              <Mounted
                className="h-full [&>div]:h-full"
                mount={settings.vue ? mountVue : mountWeb}
              />
            ) : (
              <Views
                axis={axis}
                clips={clips}
                division={division}
                edges={edges}
                layout={layout}
                markers={markers}
                meter={meter}
                selected={selected}
                sequence={sequence}
                switches={switches}
                time={time}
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
