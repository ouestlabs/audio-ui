import { Waveform } from "@/registry/bases/shared/audio-ui/elements/waveform";
import { MOTION, noise, ramp } from "../motion.ts";

const DURATION = 8;
const RATE = 8000;

/** A loop's samples: a kick on each beat under a swelling tone, with some grit. */
const CHANNELS = [
  Float32Array.from({ length: DURATION * RATE }, (_, index) => {
    const time = index / RATE;
    const beat = time % 0.5;
    const kick = Math.sin(2 * Math.PI * 55 * beat) * Math.exp(-beat * 10);
    const swell = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.9));
    const tone = Math.sin(2 * Math.PI * 220 * time) * 0.3 * swell;
    return 0.6 * kick + tone + 0.08 * (noise(index) - 0.5);
  }),
];

const clock = (seconds: number) =>
  `0:${String(Math.floor(seconds)).padStart(2, "0")}`;

/** A loop playing: the sound comes in from the left, then the playhead runs across it. */
export function WaveformShowcase({ t }: { t: number }) {
  const position = (Math.max(t, 0) * 1.3) % DURATION;
  const shown = MOTION.enter(ramp(t, 0.55));
  return (
    <div className="flex h-full flex-col justify-center gap-3">
      <div className="flex justify-between text-muted-foreground text-xs">
        <span>loop-120bpm.wav</span>
        <span className="font-mono tabular-nums">
          {clock(position)} / {clock(DURATION)}
        </span>
      </div>
      <div style={{ clipPath: `inset(0 ${(1 - shown) * 100}% 0 0)` }}>
        <Waveform
          aria-label="Track progress"
          channels={CHANNELS}
          className="h-20"
          duration={DURATION}
          value={position}
          variant="playhead"
        />
      </div>
    </div>
  );
}
