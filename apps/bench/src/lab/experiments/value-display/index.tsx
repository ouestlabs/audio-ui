import { lazy } from "react";
import { valueDisplayCode } from "@/lab/experiments/value-display/value-display.code";
import type { Experiment } from "@/lab/types";

export const valueDisplay: Experiment = {
  Bench: lazy(async () => {
    const bench = await import(
      "@/lab/experiments/value-display/value-display.bench"
    );
    return { default: bench.ValueDisplayBench };
  }),
  browserNotes: [],
  code: valueDisplayCode,
  confirm: "Reads the value display",
  controls: [
    {
      description: "A cutoff in hertz instead of a gain in decibels.",
      key: "hz",
      label: 'kind="hz"',
    },
  ],
  examples: [
    {
      description: "Finds nothing: the reading isn't a component.",
      label: "Read the gain",
      query: { text: "Gain" },
    },
  ],
  id: "value-display",
  name: "Value display",
  notes: [
    "An agent doesn't see the reading: it isn't a ui-sdk component, so the snapshot and `query` don't list it.",
    "A person reads the value in its unit, with its label. A screen reader finds it as a status.",
  ],
};
