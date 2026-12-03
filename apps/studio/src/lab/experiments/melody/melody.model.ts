import type { Item, SequenceSpec } from "@/models/sequence";

/** Four bars of notes over five octaves, C2 to C7, on a grid of sixteenths. */
export const MELODY: SequenceSpec = {
  id: "melody",
  kind: "notes",
  label: "Melody",
  length: 16,
  range: { max: 96, min: 36 },
  step: 0.25,
};

/** A phrase to start from. */
export const PHRASE: Item[] = [
  { id: "a", lane: "64", length: 2, start: 0, velocity: 0.8 },
  { id: "b", lane: "67", length: 1, start: 4, velocity: 0.6 },
];
