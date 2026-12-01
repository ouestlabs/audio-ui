import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  IN_BEATS,
  MAX_ZOOM,
} from "@/lab/experiments/arrangement/arrangement.model";
import { HistoryButtons } from "@/lab/experiments/history-buttons";
import { Result } from "@/lab/experiments/result";
import { TransportBar } from "@/lab/experiments/transport/transport-bar";
import type { BenchProps } from "@/lab/types";
import { gridInterval } from "@/lib/engine/time";
import { createModelHistory } from "@/models/history";
import { createParameter, type Parameter } from "@/models/parameter";
import { useSequence, useToggle, useTransport } from "@/models/react";
import {
  createSequence,
  type Sequence,
  type tracksOf,
} from "@/models/sequence";
import { createTransport, type Transport } from "@/models/transport";

type Track = ReturnType<typeof tracksOf>[number];

/** px the ruler keeps between two numbers. */
const MARK_SPACING = 48;

/**
 * The ruler's numbers at a zoom, in px per beat: every bar, or every few bars
 * when bars are narrow, and each beat as `bar.beat` once beats have room.
 */
function marksAt(zoom: number, duration: number) {
  const beats = zoom >= MARK_SPACING;
  let every = 1;
  if (!beats) {
    every = 4;
    while (every * zoom < MARK_SPACING) {
      every *= 2;
    }
  }
  return Array.from({ length: Math.floor(duration / every) }, (_, index) => {
    const at = index * every;
    const bar = Math.floor(at / 4) + 1;
    const beat = (at % 4) + 1;
    return { at, label: beats && beat > 1 ? `${bar}.${beat}` : String(bar) };
  });
}

/** A track's switches: its mute and its solo, each a parameter the agent sees. */
interface Switches {
  mute: Parameter;
  solo: Parameter;
}

/** One track: its header with its name, mute and solo, and its lane of clips. */
function TrackRow({
  grid,
  switches,
  track,
}: {
  grid: number;
  switches: Switches;
  track: Track;
}) {
  const mute = useToggle(switches.mute);
  const solo = useToggle(switches.solo);
  return (
    <TimelineTrack
      aria-label={track.label}
      className="min-w-full w-max"
      track={track.id}
    >
      <TimelineTrackHeader className="flex w-40 items-center gap-1 px-2">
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
        className="h-14 flex-1"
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
}: {
  sequence: Sequence;
  switches: Record<string, Switches>;
  transport: Transport;
}) {
  const { timeline, tracks } = useSequence(sequence);
  const play = useTransport(transport);
  const { loop } = play.state;
  const { duration } = timeline;
  const frame = useRef<HTMLDivElement>(null);
  // px per beat when the whole arrangement fits beside the headers: the farthest zoom.
  const [fit, setFit] = useState(16);
  // null while it fits, as the timeline reads it.
  const [zoom, setZoom] = useState<number | null>(null);
  useEffect(() => {
    const element = frame.current;
    if (!element) {
      return;
    }
    const measure = () =>
      setFit(Math.max(1, (element.clientWidth - HEADER_WIDTH) / duration));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [duration]);
  const onZoomChange = useCallback(
    (next: number) => {
      setZoom(next <= fit * 1.001 ? null : Math.min(next, MAX_ZOOM));
    },
    [fit]
  );
  const drawn = zoom ?? fit;
  const grid = gridInterval("adaptive", drawn, IN_BEATS);
  const marks = marksAt(drawn, duration);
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
    <div className="w-[48rem]" ref={frame}>
      <Timeline
        {...timeline}
        {...play.timeline}
        className="overflow-hidden rounded-lg border"
        maxZoom={MAX_ZOOM}
        minZoom={fit}
        onZoomChange={onZoomChange}
        snapStep={Math.max(sequence.spec.step, grid)}
        zoom={zoom}
      >
        <TimelineViewport>
          <div className="flex w-max min-w-full border-b">
            <div className="sticky left-0 z-20 w-40 shrink-0 bg-background" />
            <TimelineRuler
              aria-label="Position"
              className="h-8 flex-1"
              getAriaValueText={transport.nameOf}
            >
              {marks.map((mark) => (
                <TimelineMark key={mark.at} value={mark.at}>
                  {mark.label}
                </TimelineMark>
              ))}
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
            </TimelineRuler>
          </div>
          {tracks.map((track) => {
            const own = switches[track.id];
            return own ? (
              <TrackRow
                grid={grid}
                key={track.id}
                switches={own}
                track={track}
              />
            ) : null;
          })}
        </TimelineViewport>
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
