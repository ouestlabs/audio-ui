import { fader } from "@/lab/experiments/fader";
import { knob } from "@/lab/experiments/knob";
import { pad } from "@/lab/experiments/pad";
import type { Experiment } from "@/lab/types";

const all: Experiment[] = [fader, knob, pad];

/** Every component on the bench, in the order of their names. */
export const experiments = all.toSorted((a, b) =>
  a.name.localeCompare(b.name, "en")
);
