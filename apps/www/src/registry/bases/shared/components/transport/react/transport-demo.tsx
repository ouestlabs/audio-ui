import { useEffect, useMemo, useState } from "react";
import { DEFAULT_TEMPO, type MetronomeRhythm, type Tempo } from "@/engine/time";
import { createSilentPlayer } from "@/primitives/transport";
import {
  Transport,
  TransportRhythm,
  TransportTempo,
  transportTime,
} from "@/registry/bases/shared/audio-ui/elements/transport";

/** Eight bars at 120 BPM, in seconds. */
const LENGTH = 16;
/** The first four bars, in beats. */
const LOOP = { end: 16, on: true, start: 0 };

/** A player on the page's clock standing in for an engine: its time runs while it plays. */
function useClockPlayer() {
  const [player] = useState(() => createSilentPlayer(LENGTH));
  useEffect(() => {
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      player.advance((now - last) / 1000);
      last = now;
      frame = player.playing ? requestAnimationFrame(tick) : 0;
    };
    const follow = () => {
      if (player.playing && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    const stop = player.subscribe(follow);
    return () => {
      stop();
      cancelAnimationFrame(frame);
    };
  }, [player]);
  return player;
}

/** The transport over a clock standing in for an engine: play or pause, go back to the start, loop four bars, swing the metronome (and pick how often it clicks), seek, and change the tempo or the signature. */
export default function TransportDemo() {
  const player = useClockPlayer();
  const [metronome, setMetronome] = useState(true);
  const [rhythm, setRhythm] = useState<MetronomeRhythm>("auto");
  const [tempo, setTempo] = useState<Tempo>(DEFAULT_TEMPO);
  const time = useMemo(() => transportTime(tempo, { rhythm }), [rhythm, tempo]);

  return (
    <div className="w-full">
      <Transport
        aria-label="Transport"
        defaultLoop={LOOP}
        extra="Tempo"
        metronomable
        metronome={metronome}
        onMetronomeChange={setMetronome}
        player={player}
        {...time}
      >
        <div className="flex items-center gap-2">
          <TransportTempo onTempoChange={setTempo} tempo={tempo} />
          <TransportRhythm
            onRhythmChange={setRhythm}
            rhythm={rhythm}
            tempo={tempo}
          />
        </div>
      </Transport>
    </div>
  );
}
