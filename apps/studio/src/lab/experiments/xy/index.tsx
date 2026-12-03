import { lazy } from "react";
import { xyCode } from "@/lab/experiments/xy/xy.code";
import type { Experiment } from "@/lab/types";

const working = { offscreen: false };

export const xy: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/xy/xy.bench");
    return { default: bench.XYBench };
  }),
  browserNotes: [],
  code: xyCode,
  confirm: "Moves the filter",
  controls: [
    {
      description: "The pad and the plot leave the page; the parameters stay.",
      key: "offscreen",
      label: "no view",
    },
  ],
  examples: [
    {
      description: "Both axes, each in its own unit.",
      label: "Open the filter",
      settings: working,
      steps: [
        { action: "set", args: ["4 kHz"], ref: "Cutoff" },
        { action: "set", args: [8], ref: "Resonance" },
        { action: "expect", args: [8], ref: "Resonance" },
      ],
    },
    {
      description: "A tenth of the travel up the resonance, on its log scale.",
      label: "Nudge the resonance",
      settings: working,
      steps: [{ action: "nudge", args: [10], ref: "Resonance" }],
    },
    {
      description: "Refused, with what the resonance takes.",
      label: "A resonance out of range",
      settings: working,
      steps: [{ action: "set", args: ["huge"], ref: "Resonance" }],
    },
    {
      description: "Both values back to their defaults.",
      label: "Reset",
      settings: working,
      steps: [
        { action: "reset", ref: "Cutoff" },
        { action: "reset", ref: "Resonance" },
      ],
    },
  ],
  id: "xy",
  name: "XY",
  notes: [
    "Two Parameters on one XYPad, bound by `useXY` or `bindXY`: the cutoff across, the resonance up, each on its own scale and in its own unit.",
    "The agent sees two parameters, Cutoff and Resonance, not a point: it sets each in its unit, and the pad follows.",
    "A drag on the pad is one gesture of both parameters, and either guard's refusal cancels the point.",
    "Beside the pad, the same two parameters on a Plot: the filter's response curve, a function of both, with one handle that carries the cutoff along the log frequency axis and the resonance as the height of the peak.",
    "With the pad gone the agent still moves both.",
  ],
};
