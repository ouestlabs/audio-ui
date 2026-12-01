import { ducker } from "@/lab/experiments/ducker";
import { envelope } from "@/lab/experiments/envelope";
import { fader } from "@/lab/experiments/fader";
import { knob } from "@/lab/experiments/knob";
import { meter } from "@/lab/experiments/meter";
import { pad } from "@/lab/experiments/pad";
import { sequencer } from "@/lab/experiments/sequencer";
import { timeline } from "@/lab/experiments/timeline";
import { xypad } from "@/lab/experiments/xypad";
import type { Experiment } from "@/lab/types";

const all: Experiment[] = [
  ducker,
  envelope,
  fader,
  knob,
  meter,
  pad,
  sequencer,
  timeline,
  xypad,
];

/** Every component on the bench, in the order of their names. */
export const experiments = all.toSorted((a, b) =>
  a.name.localeCompare(b.name, "en")
);
