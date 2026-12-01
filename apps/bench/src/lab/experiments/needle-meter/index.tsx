import { lazy } from "react";
import { needleMeterCode } from "@/lab/experiments/needle-meter/needle-meter.code";
import type { Experiment } from "@/lab/types";

export const needleMeter: Experiment = {
  Bench: lazy(async () => {
    const bench = await import(
      "@/lab/experiments/needle-meter/needle-meter.bench"
    );
    return { default: bench.OutputMeterBench };
  }),
  browserNotes: [],
  code: needleMeterCode,
  confirm: "Reads the needle meter",
  controls: [
    {
      description: "The levels move, as a song's would.",
      key: "live",
      label: "source (moving)",
    },
  ],
  examples: [
    {
      description: "Finds nothing: the meter isn't a component.",
      label: "Read the meter",
      query: { text: "Output" },
    },
  ],
  id: "needle-meter",
  name: "Needle meter",
  notes: [
    "An agent doesn't see the meter: it isn't a ui-sdk component.",
    "A screen reader finds an image and a status named by `aria-label`.",
  ],
};
