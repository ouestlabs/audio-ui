import type { Item, SequenceSpec } from "@/models/sequence";

/** A cutoff's automation over four bars, from 20 Hz to 20 kHz. */
export const AUTOMATION: SequenceSpec = {
  id: "cutoff-automation",
  kind: "points",
  label: "Cutoff automation",
  length: 16,
  range: { max: 20_000, min: 20 },
  scale: "log",
  step: 0.25,
  unit: "Hz",
};

/** A sweep up and back. */
export const SWEEP: Item[] = [
  { id: "p1", lane: "", length: 0, start: 0, value: 200 },
  { id: "p2", lane: "", length: 0, start: 8, value: 12_000 },
  { id: "p3", lane: "", length: 0, start: 16, value: 200 },
];
