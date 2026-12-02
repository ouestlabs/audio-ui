import { arrangement } from "@/lab/experiments/arrangement";
import { automation } from "@/lab/experiments/automation";
import { mark } from "@/lab/experiments/mark";
import { melody } from "@/lab/experiments/melody";
import { parameter } from "@/lab/experiments/parameter";
import { sequence } from "@/lab/experiments/sequence";
import { signal } from "@/lab/experiments/signal";
import { transport } from "@/lab/experiments/transport";
import { trigger } from "@/lab/experiments/trigger";
import { xy } from "@/lab/experiments/xy";
import type { Experiment } from "@/lab/types";

const all: Experiment[] = [
  arrangement,
  automation,
  mark,
  melody,
  parameter,
  sequence,
  signal,
  transport,
  trigger,
  xy,
];

/** Every component on the bench, in the order of their names. */
export const experiments = all.toSorted((a, b) =>
  a.name.localeCompare(b.name, "en")
);
