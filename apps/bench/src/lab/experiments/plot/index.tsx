import { lazy } from "react";
import { plotCode } from "@/lab/experiments/plot/plot.code";
import type { Experiment } from "@/lab/types";

const working = { disabled: false };

export const plot: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/plot/plot.bench");
    return { default: bench.PlotBench };
  }),
  browserNotes: [],
  code: plotCode,
  confirm: "Moves the band",
  controls: [
    {
      description: "The band can't be moved.",
      key: "disabled",
      label: "disabled",
    },
  ],
  examples: [
    {
      description: "Refused: the band isn't on the page for an agent.",
      label: "Move the band",
      settings: working,
      steps: [{ action: "setValue", args: [{ x: 2000, y: 6 }], ref: "Band 1" }],
    },
    {
      description: "The plot's own action: it reports ok.",
      label: "Reset the plot",
      settings: working,
      steps: [{ action: "reset", args: [], ref: "Equalizer" }],
    },
    {
      description: "Reads the plot and its one action.",
      label: "Read the plot",
      query: { kind: "plot" },
    },
    {
      description: "Finds the last band the app was told.",
      label: "Read the last change",
      query: { text: "Last change" },
    },
  ],
  id: "plot",
  name: "Plot",
  notes: [
    "An agent sees the plot as one component named by `aria-label`, with `reset` as its action. The band, a handle on it, isn't a component: an agent can't move it, and naming it fails.",
    "A person moves the band with a drag, or with the arrow keys on its two sliders, across for the frequency and up for the gain.",
    "A disabled plot keeps its band, and takes no move.",
  ],
};
