import { lazy } from "react";
import { signalCode } from "@/lab/experiments/signal/signal.code";
import type { Experiment } from "@/lab/types";

export const signal: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/signal/signal.bench");
    return { default: bench.SignalBench };
  }),
  browserNotes: [],
  code: signalCode,
  confirm: "Reads the levels",
  controls: [
    {
      description: "The levels move, as a song's would.",
      key: "live",
      label: "live",
    },
    {
      description: "The same levels as `audio-ui-meter`.",
      key: "web",
      label: "web components",
    },
    {
      description: "The meter leaves the page; the signal stays.",
      key: "offscreen",
      label: "no view",
    },
  ],
  examples: [
    {
      description: "The levels in dB, as they are now.",
      label: "Read the master",
      query: { text: "Master" },
    },
    {
      description: "Refused: a reading takes no action.",
      label: "Try to set it",
      steps: [{ action: "set", args: [-6], ref: "Master" }],
    },
  ],
  id: "signal",
  name: "Signal",
  notes: [
    "A signal wraps a source the engine publishes to: a Meter draws it every frame, from `master.source`, with no binding.",
    "The agent reads it on demand, summed up in its units: levels and peaks in dB, a pitch as a note and cents, a spectrum as its loudest frequency and octave bands, never a raw buffer.",
    "It takes no action, and a step on it says it is a reading.",
    "With the meter gone the agent still reads the levels.",
  ],
};
