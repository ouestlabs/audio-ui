import { lazy } from "react";
import { meterCode } from "@/lab/experiments/meter/meter.code";
import type { Experiment } from "@/lab/types";

const working = {
  horizontal: false,
  live: false,
  marks: false,
  peaks: false,
  warn: false,
};

export const meter: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/meter/meter.bench");
    return { default: bench.MeterBench };
  }),
  browserNotes: [],
  code: meterCode,
  confirm: "Reads the level",
  controls: [
    {
      description:
        "The level follows a live source, as an audio engine gives it.",
      key: "live",
      label: "source",
    },
    {
      description: "The meter lies on its side.",
      key: "horizontal",
      label: 'orientation="horizontal"',
    },
    {
      description: "The peaks show as marks.",
      key: "peaks",
      label: "peak",
    },
    {
      description: "The scale shows beside the meter.",
      key: "marks",
      label: "marks",
    },
    {
      description: "The top shows as a warning above -10 dB.",
      key: "warn",
      label: "warnThreshold",
    },
  ],
  examples: [
    {
      description: "Refused: a meter takes nothing.",
      label: "Set a level",
      settings: working,
      steps: [{ action: "setValue", args: [0], ref: "Master" }],
    },
    {
      description:
        "Lists the meters. The level isn't among what an agent reads.",
      label: "Read the meter",
      query: { kind: "meter" },
    },
  ],
  id: "meter",
  name: "Meter",
  notes: [
    "An agent sees one component named by `aria-label`, with no action and no value: it can't read the level of a meter. The snapshot has the label only.",
    "A meter shows a `value`, a list of levels in dB, or follows a `source` it reads as it changes. The peaks and the warning zone follow the levels.",
    "The meter takes no action from a person either: it has no focus and no keyboard.",
  ],
};
