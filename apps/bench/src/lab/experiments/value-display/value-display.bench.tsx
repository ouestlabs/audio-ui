import { ValueDisplay } from "@/components/audio-ui/value-display";
import type { BenchProps } from "@/lab/types";

/** A reading in its unit: a gain in decibels, or a cutoff in hertz. */
export function ValueDisplayBench({ settings }: BenchProps) {
  return settings.hz ? (
    <ValueDisplay kind="hz" label="Cutoff" value={440} />
  ) : (
    <ValueDisplay kind="db" label="Gain" value={-6} />
  );
}
