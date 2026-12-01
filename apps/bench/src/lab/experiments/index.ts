import { fader } from "@/lab/experiments/fader";
import { knob } from "@/lab/experiments/knob";
import type { Experiment } from "@/lab/types";

const all: Experiment[] = [fader, knob];

/** Every component on the bench, in the order of their names. */
export const experiments = all.toSorted((a, b) =>
  a.name.localeCompare(b.name, "en")
);
