import { lazy } from "react";
import { spectrumAnalyzerCode } from "@/lab/experiments/spectrum-analyzer/spectrum-analyzer.code";
import type { Experiment } from "@/lab/types";

export const spectrumAnalyzer: Experiment = {
  Bench: lazy(async () => {
    const bench = await import(
      "@/lab/experiments/spectrum-analyzer/spectrum-analyzer.bench"
    );
    return { default: bench.OutputSpectrumBench };
  }),
  browserNotes: [],
  code: spectrumAnalyzerCode,
  confirm: "Reads the spectrum analyzer",
  controls: [
    {
      description: "The highest levels stay drawn for a while.",
      key: "peaks",
      label: "peakHold",
    },
  ],
  examples: [
    {
      description: "The plot's own action, with no name: it reports ok.",
      label: "Reset the plot",
      steps: [{ action: "reset", args: [], ref: "c1" }],
    },
    {
      description: "Reads the plot: no name, and no spectrum in it.",
      label: "Read the analyzer",
      query: { kind: "plot" },
    },
  ],
  id: "spectrum-analyzer",
  name: "Spectrum analyzer",
  notes: [
    "An agent sees a plot with no name and `reset` as its action. The spectrum isn't in what it reads.",
    "A person sees the spectrum move. It takes no keys and no presses.",
  ],
};
