import { useCallback, useMemo } from "react";
import { Waveform } from "@/components/audio-ui/waveform/react";
import {
  loopOf,
  loopTo,
  PEAKS,
  SONG_BEATS,
  seekTo,
} from "@/lab/experiments/transport/song.model";
import { useTransport } from "@/models/react";
import { positionSourceOf, type Transport } from "@/models/transport";

/** What the song wears: the same classes in every framework. */
const songClasses = {
  bar: "h-[calc(var(--waveform-level)*100%)] w-full rounded-full bg-muted-foreground/40 data-played:bg-primary",
  bars: "absolute inset-0 flex items-center gap-px px-1",
  control:
    "h-full cursor-pointer overflow-hidden rounded-lg bg-muted/40 ring-1 ring-foreground/10 has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
  edge: "pointer-events-auto absolute inset-y-0 w-1.5 cursor-ew-resize bg-primary/60 has-focus-visible:bg-primary",
  playhead: "absolute inset-y-0 w-px bg-primary",
  region:
    "pointer-events-none absolute inset-y-0 bg-primary/10 data-[loop=off]:opacity-40",
  root: "relative h-16 w-96",
};

/** One bar of the waveform, wearing the song's classes. */
const renderBar = (index: number) => (
  <Waveform.Bar className={songClasses.bar} index={index} key={index} />
);

/** A time as the loop's bars and beats: the position `"3.2.1"`. */
const describe = (transport: Transport) => (value: number) =>
  transport.nameOf(value);

/**
 * The song's shape with the transport on it: the playhead is the position, a
 * press or a drag seeks, and the region is the loop, its edges moved by
 * dragging or by keys. Every move is the transport's own verb.
 */
export function Song({ transport }: { transport: Transport }) {
  const { state } = useTransport(transport);
  const source = useMemo(() => positionSourceOf(transport), [transport]);
  const loop = loopOf(transport);
  const say = useMemo(() => describe(transport), [transport]);
  const onValueChange = useCallback(
    (
      beat: number,
      details: { cancel: () => void; reason: string; source?: string }
    ) => seekTo(transport, beat, details),
    [transport]
  );
  const onRegionChange = useCallback(
    (
      range: readonly [number, number],
      details: { cancel: () => void; reason: string; source?: string }
    ) => loopTo(transport, range, details),
    [transport]
  );
  return (
    <Waveform.Root
      aria-label="Song"
      className={songClasses.root}
      data-agent-hidden=""
      duration={SONG_BEATS}
      onRegionChange={onRegionChange}
      onValueChange={onValueChange}
      peaks={PEAKS}
      source={source}
      step={1}
    >
      <Waveform.Control
        aria-label="Song position"
        className={songClasses.control}
        getAriaValueText={say}
      >
        <Waveform.Bars className={songClasses.bars} count={64}>
          {renderBar}
        </Waveform.Bars>
        <Waveform.Playhead className={songClasses.playhead} />
      </Waveform.Control>
      <Waveform.Region
        className={songClasses.region}
        data-loop={state.loop.on ? "on" : "off"}
        region="loop"
        value={loop.range}
      >
        <Waveform.RegionHandle
          aria-label="Loop start"
          className={`${songClasses.edge} left-0`}
          edge="start"
          getAriaValueText={say}
          region="loop"
        />
        <Waveform.RegionHandle
          aria-label="Loop end"
          className={`${songClasses.edge} right-0`}
          edge="end"
          getAriaValueText={say}
          region="loop"
        />
      </Waveform.Region>
    </Waveform.Root>
  );
}
