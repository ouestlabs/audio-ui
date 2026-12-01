import { lazy } from "react";
import { tunerCode } from "@/lab/experiments/tuner/tuner.code";
import type { Experiment } from "@/lab/types";

export const tuner: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/tuner/tuner.bench");
    return { default: bench.GuitarTunerBench };
  }),
  browserNotes: [],
  code: tunerCode,
  confirm: "Reads the tuner",
  controls: [
    {
      description: "The string is 18 cents flat.",
      key: "flat",
      label: "18 cents flat",
    },
  ],
  examples: [
    {
      description: "Finds nothing: the tuner isn't a component.",
      label: "Read the tuner",
      query: { text: "A4" },
    },
  ],
  id: "tuner",
  name: "Tuner",
  notes: [
    "An agent doesn't see the tuner: it isn't a ui-sdk component.",
    "A screen reader finds a meter for how far the note is from in tune.",
  ],
};
