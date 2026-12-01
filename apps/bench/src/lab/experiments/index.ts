import { automation } from "@/lab/experiments/automation";
import { ducker } from "@/lab/experiments/ducker";
import { envelope } from "@/lab/experiments/envelope";
import { fader } from "@/lab/experiments/fader";
import { knob } from "@/lab/experiments/knob";
import { lcd } from "@/lab/experiments/lcd";
import { led } from "@/lab/experiments/led";
import { melody } from "@/lab/experiments/melody";
import { meter } from "@/lab/experiments/meter";
import { needleMeter } from "@/lab/experiments/needle-meter";
import { pad } from "@/lab/experiments/pad";
import { parameter } from "@/lab/experiments/parameter";
import { parameterField } from "@/lab/experiments/parameter-field";
import { piano } from "@/lab/experiments/piano";
import { pianoRoll } from "@/lab/experiments/piano-roll";
import { plot } from "@/lab/experiments/plot";
import { rockerSwitch } from "@/lab/experiments/rocker-switch";
import { sequence } from "@/lab/experiments/sequence";
import { sequencer } from "@/lab/experiments/sequencer";
import { signal } from "@/lab/experiments/signal";
import { spectrumAnalyzer } from "@/lab/experiments/spectrum-analyzer";
import { timeline } from "@/lab/experiments/timeline";
import { transport } from "@/lab/experiments/transport";
import { trigger } from "@/lab/experiments/trigger";
import { tuner } from "@/lab/experiments/tuner";
import { valueDisplay } from "@/lab/experiments/value-display";
import { waveform } from "@/lab/experiments/waveform";
import { xypad } from "@/lab/experiments/xypad";
import type { Experiment } from "@/lab/types";

const all: Experiment[] = [
  automation,
  ducker,
  envelope,
  fader,
  knob,
  lcd,
  led,
  melody,
  meter,
  needleMeter,
  pad,
  parameter,
  parameterField,
  piano,
  pianoRoll,
  plot,
  rockerSwitch,
  sequence,
  sequencer,
  signal,
  spectrumAnalyzer,
  timeline,
  transport,
  trigger,
  tuner,
  valueDisplay,
  waveform,
  xypad,
];

/** Every component on the bench, in the order of their names. */
export const experiments = all.toSorted((a, b) =>
  a.name.localeCompare(b.name, "en")
);
