import { useState } from "react";
import {
  Waveform,
  WaveformHover,
  WaveformMarker,
  WaveformRegion,
  WaveformRegionHandle,
} from "@/registry/bases/shared/audio-ui/elements/waveform";

const RATE = 22_050;
const SECONDS = 8;

/** A made-up sound, in place of a decoded file: a kick every half second under a chord that swells, a little apart left and right. */
const CHANNELS = [0, 1].map((side) =>
  Float32Array.from({ length: RATE * SECONDS }, (_, index) => {
    const time = index / RATE;
    const beat = time % 0.5;
    const kick =
      Math.sin(2 * Math.PI * 50 * beat * (1 + 3 * Math.exp(-beat * 40))) *
      Math.exp(-beat * 9);
    const chord =
      [220, 261.63, 329.63].reduce(
        (sum, hz) => sum + Math.sin(2 * Math.PI * hz * (time + side / 500)),
        0
      ) / 3;
    const swell = 0.3 + 0.7 * Math.sin((Math.PI * time) / SECONDS) ** 2;
    return 0.6 * kick + 0.3 * swell * chord;
  })
);

function formatTime(seconds: number): string {
  return `0:${seconds.toFixed(1).padStart(4, "0")}`;
}

const describePosition = (value: number, duration: number) =>
  `${formatTime(value)} of ${formatTime(duration)}`;

export default function WaveformRegionDemo() {
  const [loop, setLoop] = useState<readonly [number, number]>([2, 4]);

  return (
    <div className="flex w-full min-w-0 flex-col gap-2">
      <Waveform
        aria-label="Loop"
        channels={CHANNELS}
        defaultValue={1}
        duration={SECONDS}
        getAriaValueText={describePosition}
        variant="playhead"
      >
        <WaveformRegion onValueChange={setLoop} value={loop}>
          <WaveformRegionHandle
            aria-label="Loop start"
            edge="start"
            getAriaValueText={formatTime}
          />
          <WaveformRegionHandle
            aria-label="Loop end"
            edge="end"
            getAriaValueText={formatTime}
          />
        </WaveformRegion>
        <WaveformMarker value={0.5}>Verse</WaveformMarker>
        <WaveformMarker value={5}>Chorus</WaveformMarker>
        <WaveformHover format={formatTime} />
      </Waveform>
      <p className="text-muted-foreground text-sm tabular-nums">
        Loop {formatTime(loop[0])} to {formatTime(loop[1])}
      </p>
    </div>
  );
}
