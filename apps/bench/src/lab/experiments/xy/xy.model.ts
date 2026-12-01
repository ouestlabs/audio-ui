import type { NumberParameter } from "@/lib/engine/device";

/** A filter's cutoff, across the pad, on a log scale. */
export const CUTOFF: NumberParameter = {
  default: 1000,
  id: "cutoff",
  label: "Cutoff",
  max: 20_000,
  min: 20,
  scale: "log",
  unit: "Hz",
};

/** Its resonance, up the pad, as a quality factor. */
export const RESONANCE: NumberParameter = {
  default: 1,
  id: "resonance",
  label: "Resonance",
  max: 20,
  min: 0.1,
  scale: "log",
  step: 0.1,
  unit: "Q",
};
