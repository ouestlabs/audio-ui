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
  TimelineClipFadeCurve,
  TimelineClipFadeHandle,
  TimelineClipHandle,
  TimelineClipHeader,
  TimelineLane,
  TimelineMark,
  TimelineNavigator,
  TimelinePlayhead,
  TimelineRange,
  TimelineRangeHandle,
  TimelineRuler,
  TimelineTrack,
  TimelineTrackHeader,
  TimelineTrackResizeHandle,
  TimelineViewport,
} from "@/components/audio-ui/timeline";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toggle } from "@/components/ui/toggle";
import { getAgent } from "@/lab/agent/bridge";
import {
  ARRANGEMENT,
  CLIPS,
  HEADER_WIDTH,
  MARKERS,
} from "@/lab/experiments/arrangement/arrangement.model";
import { HistoryButtons } from "@/lab/experiments/history-buttons";
import { Mounted } from "@/lab/experiments/mounted";
import { Result } from "@/lab/experiments/result";
import { TransportBar } from "@/lab/experiments/transport/transport-bar";
import type { BenchProps } from "@/lab/types";
import { createTimeAxis, type TimeAxis } from "@/models/axis";
import { createModelHistory } from "@/models/history";
import { createLayout, type Layout } from "@/models/layout";
import { createMarkers, type Marker, type Markers } from "@/models/markers";
import { createParameter, type Parameter } from "@/models/parameter";
import {
  useSequence,
  useTimeAxis,
  useToggle,
  useTransport,
} from "@/models/react";
import {
  createSequence,
  type FadeShape,
  type Sequence,
  type tracksOf,
} from "@/models/sequence";
import { createTransport, type Transport } from "@/models/transport";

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

/** The grid as a note value, the way a ruler's menu names it: a quarter, a sixteenth, a bar. */
const gridLabel = (beats: number) =>
  beats >= 4 ? `${beats / 4} bar` : `1/${Math.round(4 / beats)}`;

/** A row of the head: its label under the track headers' column, with what acts on the row beside it, and its lane. */
function HeadRow({
  children,
  label,
  trailing,
}: {
  children: ReactNode;
  label: string;
  trailing?: ReactNode;
}) {
  return (
    <div className="flex w-max min-w-full border-foreground/20 border-b">
      <div
        className="sticky left-0 z-20 flex h-6 shrink-0 items-center border-foreground/20 border-e bg-background ps-3 text-muted-foreground text-xs tabular-nums"
        style={{ width: HEADER_WIDTH }}
      >
        <span aria-hidden="true" className="me-auto">
          {label}
        </span>
        {trailing}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}

/** A name typed into a marker: Enter or leaving the field keeps it, Escape gives it up. */
function MarkerName({
  name,
  onDone,
}: {
  name: string;
  onDone: (name: string | undefined) => void;
}) {
  const wrap = useRef<HTMLSpanElement>(null);
  const done = useRef<boolean>(false);
  useEffect(() => {
    // The mark takes a press to drag it: a press in the field is the field's alone.
    const keep = (event: Event) => event.stopPropagation();
    const own = wrap.current;
    own?.addEventListener("pointerdown", keep);
    return () => own?.removeEventListener("pointerdown", keep);
  }, []);
  const finish = useCallback(
    (value: string | undefined) => {
      if (!done.current) {
        done.current = true;
        onDone(value);
      }
    },
    [onDone]
  );
  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      event.stopPropagation();
      if (event.key === "Enter") {
        finish(event.currentTarget.value);
      } else if (event.key === "Escape") {
        finish(undefined);
      }
    },
    [finish]
  );
  const onBlur = useCallback(
    (event: React.FocusEvent<HTMLInputElement>) =>
      finish(event.currentTarget.value),
    [finish]
  );
  const onFocus = useCallback(
    (event: React.FocusEvent<HTMLInputElement>) => event.currentTarget.select(),
    []
  );
  return (
    <span className="contents" ref={wrap}>
      <Input
        aria-label="Marker name"
        autoFocus
        className="h-5 w-24 px-1 text-xs"
        defaultValue={name}
        onBlur={onBlur}
        onFocus={onFocus}
        onKeyDown={onKeyDown}
      />
    </span>
  );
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
  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLElement>) => {
      const origin = { reason: "keyboard", source: "keyboard" };
      const step = event.shiftKey ? 4 : 1;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        const direction = event.key === "ArrowLeft" ? -1 : 1;
        markers.move(marker.id, marker.at + direction * step, origin);
      } else if (event.key === "Delete" || event.key === "Backspace") {
        markers.remove(marker.id, origin);
      } else if (event.key === "Enter" || event.key === "F2") {
        setNaming(true);
      } else {
        return;
      }
      event.preventDefault();
    },
    [marker.at, marker.id, markers]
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
      className="pointer-events-auto cursor-ew-resize outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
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

/** Jump to the marker before or after the playhead, or put one at the playhead. */
function MarkerSteps({
  markers,
  transport,
}: {
  markers: Markers;
  transport: Transport;
}) {
  const jump = useCallback(
    (next: boolean) => {
      const from = transport.beat();
      const to = next ? markers.next(from) : markers.previous(from);
      if (to) {
        transport.seek(to.at, { reason: "marker", source: "mouse" });
      }
    },
    [markers, transport]
  );
  const onPrevious = useCallback(() => jump(false), [jump]);
  const onNext = useCallback(() => jump(true), [jump]);
  const onAdd = useCallback(() => {
    markers.add(
      `Marker ${markers.get().length + 1}`,
      transport.nameOf(transport.beat()),
      { reason: "add", source: "mouse" }
    );
  }, [markers, transport]);
  return (
    <span className="flex" data-agent-hidden>
      <Button
        aria-label="Previous marker"
        onClick={onPrevious}
        size="icon-xs"
        variant="ghost"
      >
        ‹
      </Button>
      <Button
        aria-label="Next marker"
        onClick={onNext}
        size="icon-xs"
        variant="ghost"
      >
        ›
      </Button>
      <Button
        aria-label="Add a marker at the playhead"
        onClick={onAdd}
        size="icon-xs"
        variant="ghost"
      >
        +
      </Button>
    </span>
  );
}

/** The handle on the middle of a clip's fade, while the fade has a length. */
function FadeCurve({
  clip,
  edge,
  length,
  name,
  onShape,
  shape,
}: {
  clip: string;
  edge: "in" | "out";
  length: number;
  name: string;
  onShape: (
    clip: string,
    edge: "in" | "out",
    shape: FadeShape,
    source: string
  ) => void;
  shape?: FadeShape;
}) {
  const onShapeChange = useCallback(
    (next: FadeShape, details: { source: string }) =>
      onShape(clip, edge, next, details.source),
    [clip, edge, onShape]
  );
  return length > 0 ? (
    <TimelineClipFadeCurve
      aria-label={`${name} fade ${edge} curve`}
      edge={edge}
      onShapeChange={onShapeChange}
      shape={shape}
    />
  ) : null;
}

/** One track: its header with its name, mute and solo, and its lane of clips. */
function TrackRow({
  grid,
  height,
  onResize,
  onResized,
  onShape,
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
  onShape: (
    clip: string,
    edge: "in" | "out",
    shape: FadeShape,
    source: string
  ) => void;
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
      className="relative min-w-full w-max border-foreground/20 border-b"
      height={height ?? DEFAULT_TRACK_HEIGHT}
      maxHeight={MAX_TRACK_HEIGHT}
      minHeight={MIN_TRACK_HEIGHT}
      onHeightChange={onHeightChange}
      onHeightCommitted={onResized}
      step={TRACK_HEIGHT_STEP}
      track={track.id}
    >
      <TimelineTrackHeader
        className="flex items-center gap-1 border-foreground/20 px-2"
        style={{ width: HEADER_WIDTH }}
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
        seekable
      >
        <TimelinePlayhead />
        {track.clips.map((clip) => (
          <TimelineClip
            aria-label={`${track.label}, ${clip.name}`}
            clip={clip.id}
            key={clip.id}
            selected={selection.includes(clip.id)}
            value={clip.value}
          >
            <TimelineClipHeader>{clip.name}</TimelineClipHeader>
            <TimelineClipFade edge="in" />
            <TimelineClipFade edge="out" />
            <TimelineClipHandle
              aria-label={`${clip.name} start`}
              edge="start"
            />
            <TimelineClipHandle aria-label={`${clip.name} end`} edge="end" />
            <FadeCurve
              clip={clip.id}
              edge="in"
              length={clip.value.fadeIn}
              name={clip.name}
              onShape={onShape}
              shape={clip.value.fadeInShape}
            />
            <FadeCurve
              clip={clip.id}
              edge="out"
              length={clip.value.fadeOut}
              name={clip.name}
              onShape={onShape}
              shape={clip.value.fadeOutShape}
            />
            <TimelineClipFadeHandle
              aria-label={`${clip.name} fade in`}
              edge="in"
            />
            <TimelineClipFadeHandle
              aria-label={`${clip.name} fade out`}
              edge="out"
            />
          </TimelineClip>
        ))}
      </TimelineLane>
      <TimelineTrackResizeHandle aria-label={`${track.label} height`} />
    </TimelineTrack>
  );
}

/** The arrangement: the transport bar, the ruler with the loop, and a row per track. */
function Views({
  sequence,
  layout,
  markers,
  switches,
  transport,
  axis,
}: {
  axis: TimeAxis;
  layout: Layout;
  markers: Markers;
  sequence: Sequence;
  switches: Record<string, Switches>;
  transport: Transport;
}) {
  const { selection, timeline, tracks } = useSequence(sequence);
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
  const { grid, marks } = zoom.state;
  const onShape = useCallback(
    (clip: string, edge: "in" | "out", shape: FadeShape, source: string) => {
      sequence.edit(
        [
          {
            fields:
              edge === "in" ? { fadeInShape: shape } : { fadeOutShape: shape },
            id: clip,
            type: "set",
          },
        ],
        { reason: "fade-shape", source }
      );
    },
    [sequence]
  );
  // A press on a lane away from every clip puts the selection down.
  const onLanePress = useCallback(
    (event: React.PointerEvent) => {
      const target = event.target as Element;
      if (
        target.closest('[data-slot="timeline-lane"]') &&
        !target.closest('[data-slot="timeline-clip"]')
      ) {
        sequence.select([], { reason: "press", source: "mouse" });
      }
    },
    [sequence]
  );
  const onLoopChange = useCallback(
    (
      value: readonly [number, number],
      details: { reason: string; source?: string }
    ) => {
      transport.loop(value[0], value[1], {
        reason: details.reason,
        source: details.source,
      });
    },
    [transport]
  );
  return (
    <div className="w-[48rem]" ref={zoom.frame}>
      <Timeline
        {...timeline}
        {...play.timeline}
        {...zoom.timeline}
        className="overflow-hidden rounded-lg border"
        snapStep={axis.snapStep(sequence.spec.step)}
      >
        <TimelineViewport onPointerDown={onLanePress} scrollbar="hidden">
          <HeadRow label="Loop">
            <TimelineLane className="h-6 border-b-0">
              <TimelineRange
                aria-label="Loop"
                className={loop.on ? undefined : "opacity-40"}
                onValueChange={onLoopChange}
                value={[loop.start, loop.end]}
              >
                <TimelineRangeHandle aria-label="Loop start" edge="start" />
                <TimelineRangeHandle aria-label="Loop end" edge="end" />
              </TimelineRange>
              <TimelinePlayhead />
            </TimelineLane>
          </HeadRow>
          <HeadRow label={gridLabel(grid)}>
            <TimelineRuler
              aria-label="Position"
              className="h-6 flex-1 border-b-0"
              getAriaValueText={transport.nameOf}
            >
              {marks.map((mark) => (
                <TimelineMark key={mark.at} value={mark.at}>
                  {mark.label}
                </TimelineMark>
              ))}
              <TimelinePlayhead />
            </TimelineRuler>
          </HeadRow>
          <HeadRow
            label="Markers"
            trailing={<MarkerSteps markers={markers} transport={transport} />}
          >
            <TimelineLane className="h-6 border-b-0 text-foreground text-xs">
              {named.map((marker) => (
                <MarkerMark
                  key={marker.id}
                  marker={marker}
                  markers={markers}
                  place={transport.nameOf(marker.at)}
                />
              ))}
            </TimelineLane>
          </HeadRow>
          {tracks.map((track) => {
            const own = switches[track.id];
            return own ? (
              <TrackRow
                grid={grid}
                height={heights[track.id]}
                key={track.id}
                onResize={onResize}
                onResized={onResized}
                onShape={onShape}
                selection={selection}
                switches={own}
                track={track}
              />
            ) : null;
          })}
        </TimelineViewport>
        <div className="flex items-stretch">
          <span
            aria-hidden="true"
            className="flex shrink-0 items-center border-foreground/20 border-e ps-3 text-muted-foreground text-xs"
            style={{ width: HEADER_WIDTH }}
          >
            Zoom
          </span>
          <div className="min-w-0 flex-1">
            <TimelineNavigator />
          </div>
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
  const sequence = useMemo(
    () => createSequence(ARRANGEMENT, { confirm, items: CLIPS }),
    [confirm]
  );
  const transport = useMemo(() => createTransport(), []);
  const axis = useMemo(
    () =>
      createTimeAxis({ duration: ARRANGEMENT.length, header: HEADER_WIDTH }),
    []
  );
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
      }),
    [confirm]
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
    made.track(layout);
    for (const own of Object.values(switches)) {
      made.track(own.mute);
      made.track(own.solo);
    }
    return made;
  }, [layout, markers, sequence, switches]);
  const [told, setTold] = useState(`${CLIPS.length} clips`);
  const mountWeb = useCallback(
    async (into: Element) => {
      const { mountArrangementElements } = await import(
        "@/lab/experiments/arrangement/arrangement.web"
      );
      return mountArrangementElements(into, {
        axis,
        layout,
        markers,
        sequence,
        switches,
        transport,
      });
    },
    [axis, layout, markers, sequence, switches, transport]
  );
  const mountVue = useCallback(
    async (into: Element) => {
      const { mountArrangementVue } = await import(
        "@/lab/experiments/arrangement/arrangement.vue"
      );
      return mountArrangementVue(into, {
        axis,
        layout,
        markers,
        sequence,
        switches,
        transport,
      });
    },
    [axis, layout, markers, sequence, switches, transport]
  );

  useEffect(() => {
    const agent = getAgent();
    const stops = [
      agent.register(sequence),
      agent.register(transport),
      agent.register(markers),
      agent.register(layout),
      ...Object.values(switches).flatMap((own) => [
        agent.register(own.mute),
        agent.register(own.solo),
      ]),
      sequence.guard((_, details) => {
        onChange({ cancel: details.cancel, source: details.source });
      }),
      sequence.subscribe((change) => {
        if (change.type === "commit") {
          setTold(`${sequence.get().length} clips, by ${change.source}`);
        }
      }),
    ];
    return () => {
      transport.stop();
      for (const stop of stops) {
        stop();
      }
    };
  }, [layout, markers, onChange, sequence, switches, transport]);

  return (
    <div className="flex flex-col items-center gap-4">
      {settings.offscreen ? (
        <p className="text-muted-foreground text-sm">
          No view: the arrangement and the transport are still there for the
          agent.
        </p>
      ) : (
        <div className="flex flex-col gap-3" data-agent-hidden>
          <div className="flex items-center justify-between">
            <TransportBar transport={transport} />
          </div>
          {settings.vue || settings.web ? (
            <Mounted mount={settings.vue ? mountVue : mountWeb} />
          ) : (
            <Views
              axis={axis}
              layout={layout}
              markers={markers}
              sequence={sequence}
              switches={switches}
              transport={transport}
            />
          )}
        </div>
      )}
      <div className="flex items-center gap-6">
        <HistoryButtons history={history} />
        <Result label="Arrangement" value={told} />
      </div>
    </div>
  );
}
