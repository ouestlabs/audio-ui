import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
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
  TimelineViewport,
} from "@/components/audio-ui/timeline";
import { Toggle } from "@/components/ui/toggle";
import { getAgent } from "@/lab/agent/bridge";
import {
  ARRANGEMENT,
  CLIPS,
  HEADER_WIDTH,
  MARKERS,
} from "@/lab/experiments/arrangement/arrangement.model";
import { HistoryButtons } from "@/lab/experiments/history-buttons";
import { Result } from "@/lab/experiments/result";
import { TransportBar } from "@/lab/experiments/transport/transport-bar";
import type { BenchProps } from "@/lab/types";
import { createTimeAxis, type TimeAxis } from "@/models/axis";
import { createModelHistory } from "@/models/history";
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

/** The grid as a note value, the way a ruler's menu names it: a quarter, a sixteenth, a bar. */
const gridLabel = (beats: number) =>
  beats >= 4 ? `${beats / 4} bar` : `1/${Math.round(4 / beats)}`;

/** A row of the head: its label under the track headers' column, and its lane beside it. */
function HeadRow({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="flex w-max min-w-full border-foreground/20 border-b">
      <div
        aria-hidden="true"
        className="sticky left-0 z-20 flex h-6 shrink-0 items-center border-foreground/20 border-e bg-background ps-3 text-muted-foreground text-xs tabular-nums"
        style={{ width: HEADER_WIDTH }}
      >
        {label}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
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
  onShape,
  selection,
  switches,
  track,
}: {
  grid: number;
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
  return (
    <TimelineTrack
      aria-label={track.label}
      className="min-w-full w-max border-foreground/20 border-b last:border-b-0"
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
        className="h-16 flex-1 border-b-0"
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
    </TimelineTrack>
  );
}

/** The arrangement: the transport bar, the ruler with the loop, and a row per track. */
function Views({
  sequence,
  switches,
  transport,
  axis,
}: {
  axis: TimeAxis;
  sequence: Sequence;
  switches: Record<string, Switches>;
  transport: Transport;
}) {
  const { selection, timeline, tracks } = useSequence(sequence);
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
          <HeadRow label="Markers">
            <TimelineLane className="h-6 border-b-0 text-foreground text-xs">
              {MARKERS.map((marker) => (
                <TimelineMark
                  key={marker.name}
                  mark={`marker-${marker.name}`}
                  value={marker.at}
                >
                  {marker.name}
                </TimelineMark>
              ))}
            </TimelineLane>
          </HeadRow>
          {tracks.map((track) => {
            const own = switches[track.id];
            return own ? (
              <TrackRow
                grid={grid}
                key={track.id}
                onShape={onShape}
                selection={selection}
                switches={own}
                track={track}
              />
            ) : null;
          })}
        </TimelineViewport>
        <div className="flex items-center">
          <span
            aria-hidden="true"
            className="shrink-0 self-stretch border-foreground/20 border-e ps-3 text-[10px] text-muted-foreground leading-3"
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
  const history = useMemo(() => {
    const made = createModelHistory();
    made.track(sequence);
    for (const own of Object.values(switches)) {
      made.track(own.mute);
      made.track(own.solo);
    }
    return made;
  }, [sequence, switches]);
  const [told, setTold] = useState(`${CLIPS.length} clips`);

  useEffect(() => {
    const agent = getAgent();
    const stops = [
      agent.register(sequence),
      agent.register(transport),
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
  }, [onChange, sequence, switches, transport]);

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
          <Views
            axis={axis}
            sequence={sequence}
            switches={switches}
            transport={transport}
          />
        </div>
      )}
      <div className="flex items-center gap-6">
        <HistoryButtons history={history} />
        <Result label="Arrangement" value={told} />
      </div>
    </div>
  );
}
