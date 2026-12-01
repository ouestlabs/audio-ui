import { ducker } from "@/lab/experiments/ducker";
import { envelope } from "@/lab/experiments/envelope";
import { fader } from "@/lab/experiments/fader";
import { knob } from "@/lab/experiments/knob";
import { lcd } from "@/lab/experiments/lcd";
import { led } from "@/lab/experiments/led";
import { meter } from "@/lab/experiments/meter";
import { needleMeter } from "@/lab/experiments/needle-meter";
import { pad } from "@/lab/experiments/pad";
import { parameterField } from "@/lab/experiments/parameter-field";
import { rockerSwitch } from "@/lab/experiments/rocker-switch";
import { sequencer } from "@/lab/experiments/sequencer";
import { spectrumAnalyzer } from "@/lab/experiments/spectrum-analyzer";
import { timeline } from "@/lab/experiments/timeline";
import { tuner } from "@/lab/experiments/tuner";
import { valueDisplay } from "@/lab/experiments/value-display";
import { xypad } from "@/lab/experiments/xypad";
import type { Experiment } from "@/lab/types";

const all: Experiment[] = [
  lcd,
  led,
  needleMeter,
  parameterField,
  rockerSwitch,
  spectrumAnalyzer,
  tuner,
  valueDisplay,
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
