import { useLayoutEffect, useRef, useState } from "react";
import { DEFAULT_TEMPO, secondsPerBar } from "@/engine/time";
import { createPlayer } from "@/primitives/transport";
import {
  Transport,
  TransportTempo,
  transportTime,
} from "@/registry/bases/shared/audio-ui/elements/transport";

const LOOP_BARS = 4;
const START = 0.3;
const LENGTH = 2 * LOOP_BARS * secondsPerBar(DEFAULT_TEMPO);
const LOOP = { end: LOOP_BARS * DEFAULT_TEMPO.beatsPerBar, on: true, start: 0 };
const TIME = transportTime(DEFAULT_TEMPO);
const ignore = () => undefined;

/** A transport, playing a four-bar loop at 120 BPM with the metronome on: the frame's time is the player's. */
export function TransportShowcase({ t }: { t: number }) {
  const playing = t > START;
  const seconds =
    Math.max(t - START, 0) % (LOOP_BARS * secondsPerBar(DEFAULT_TEMPO));
  const now = useRef({ playing, seconds });
  const [player] = useState(() =>
    createPlayer({
      duration: () => LENGTH,
      pause: ignore,
      play: ignore,
      playing: () => now.current.playing,
      seek: ignore,
      time: () => now.current.seconds,
    })
  );
  useLayoutEffect(() => {
    now.current = { playing, seconds };
    player.changed();
  }, [player, playing, seconds]);
  return (
    <div className="flex h-full items-center">
      <Transport
        aria-label="Transport"
        defaultLoop={LOOP}
        extra="Tempo"
        metronomable
        metronome
        player={player}
        {...TIME}
      >
        <TransportTempo onTempoChange={ignore} tempo={DEFAULT_TEMPO} />
      </Transport>
    </div>
  );
}
