import { useEffect, useMemo } from "react";
import { createSource } from "@/components/audio-ui/primitive";
import { SpectrumAnalyzer } from "@/components/audio-ui/spectrum-analyzer";
import type { BenchProps } from "@/lab/types";

const BINS = 256;

/** A spectrum that falls with the frequency, and a bump that moves. */
function spectrumAt(time: number) {
  const frame = new Float32Array(BINS);
  for (let bin = 0; bin < BINS; bin += 1) {
    const share = bin / BINS;
    const bump = Math.exp(
      -(((share - 0.3 - 0.1 * Math.sin(time)) / 0.05) ** 2)
    );
    frame[bin] = -30 - share * 50 + bump * 24 + (Math.random() - 0.5) * 4;
  }
  return frame;
}

/** A spectrum analyzer on the output, its spectrum moving. */
export function OutputSpectrumBench({ settings }: BenchProps) {
  const source = useMemo(() => createSource(spectrumAt(0)), []);
  useEffect(() => {
    let time = 0;
    const timer = setInterval(() => {
      time += 0.1;
      source.set(spectrumAt(time));
    }, 60);
    return () => {
      clearInterval(timer);
    };
  }, [source]);
  return (
    <div className="h-40 w-96">
      <SpectrumAnalyzer peakHold={settings.peaks} source={source} />
    </div>
  );
}
