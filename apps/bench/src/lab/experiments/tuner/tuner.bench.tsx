import { useMemo } from "react";
import { createSource } from "@/components/audio-ui/primitive";
import { TunerDisplay } from "@/components/audio-ui/tuner";
import type { BenchProps } from "@/lab/types";

const IN_TUNE = {
  cents: 2,
  confidence: 0.9,
  frequency: 440.5,
  name: "A",
  octave: 4,
  pitch: 69,
};

const FLAT = { ...IN_TUNE, cents: -18, frequency: 435.4 };

/** A tuner's display on a string that is in tune, or flat. */
export function GuitarTunerBench({ settings }: BenchProps) {
  const source = useMemo(
    () => createSource(settings.flat ? FLAT : IN_TUNE),
    [settings.flat]
  );
  return (
    <div className="w-72">
      <TunerDisplay source={source} />
    </div>
  );
}
