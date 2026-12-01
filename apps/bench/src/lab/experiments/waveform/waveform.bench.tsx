import { useCallback, useState } from "react";
import { Waveform } from "@/components/audio-ui/waveform";
import { Result } from "@/lab/experiments/result";
import type { BenchChange, BenchProps } from "@/lab/types";

const DURATION = 30;
const START = 4;

/** A track's shape: louder toward the middle. */
const PEAKS = Array.from(
  { length: 96 },
  (_, index) =>
    (0.4 + 0.6 * Math.abs(Math.sin(index / 5))) *
    Math.sin((index / 96) * Math.PI)
);

/** A track to seek in, and the last position the app was told. */
export function WaveformBench({ confirm, onChange, settings }: BenchProps) {
  const [told, setTold] = useState("Nothing yet");

  const seek = useCallback(
    (seconds: number, details: BenchChange) => {
      if (onChange(details)) {
        setTold(`${seconds.toFixed(1)} s`);
      }
    },
    [onChange]
  );
  return (
    <div className="flex flex-col items-center gap-10">
      <div className="h-24 w-96" data-agent-confirm={confirm}>
        <Waveform
          aria-label="Track"
          defaultValue={START}
          disabled={settings.disabled}
          duration={DURATION}
          onValueChange={seek}
          values={PEAKS}
          variant={settings.playhead ? "playhead" : "default"}
        />
      </div>
      <Result label="Position" value={told} />
    </div>
  );
}
