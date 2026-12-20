import type { Item, SequenceSpec } from "@/lib/models/sequence";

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

/** The melody's head over its roll, the same in every view: its name, then the tools of its notes. */
export const MELODY_HEAD_CLASS =
  "flex h-8 shrink-0 items-stretch border-foreground/20 border-b";

/** The melody's name in its head: it grows, so the tools fold while it has too little room. */
export const MELODY_TITLE_CLASS =
  "min-w-0 flex-1 self-center truncate ps-3 pe-3 font-medium text-xs";
