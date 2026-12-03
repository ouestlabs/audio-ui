import type { NumberParameter } from "@/lib/engine/device";

/** A filter's cutoff: the one description every view, the engine and the agent read. */
export const CUTOFF: NumberParameter = {
  default: 1000,
  id: "cutoff",
  label: "Cutoff",
  max: 20_000,
  min: 20,
  scale: "log",
  unit: "Hz",
};
