import { arrangement } from "@/lab/experiments/arrangement";
import { audioEditor } from "@/lab/experiments/audio-editor";
import { automation } from "@/lab/experiments/automation";
import { drumMachine } from "@/lab/experiments/drum-machine";
import { instrument } from "@/lab/experiments/instrument";
import { parameter } from "@/lab/experiments/parameter";
import { pianoRoll } from "@/lab/experiments/piano-roll";
import { sequence } from "@/lab/experiments/sequence";
import { signal } from "@/lab/experiments/signal";
import { trigger } from "@/lab/experiments/trigger";
import { xy } from "@/lab/experiments/xy";
import type { Experiment } from "@/lab/types";

const all: Experiment[] = [
  arrangement,
  automation,
  drumMachine,
  instrument,
  pianoRoll,
  parameter,
  sequence,
  signal,
  audioEditor,
  trigger,
  xy,
];

/** Every component on the bench, in the order of their names. */
export const experiments = all.toSorted((a, b) =>
  a.name.localeCompare(b.name, "en")
);
