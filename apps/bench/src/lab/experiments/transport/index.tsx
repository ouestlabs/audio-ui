import { lazy } from "react";
import { transportCode } from "@/lab/experiments/transport/transport.code";
import type { Experiment } from "@/lab/types";

const working = { offscreen: false, web: false };

export const transport: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/transport/transport.bench");
    return { default: bench.TransportBench };
  }),
  browserNotes: [],
  code: transportCode,
  confirm: "Changes the tempo",
  controls: [
    {
      description:
        "The same bar as plain elements and ui-sdk's number input for the tempo.",
      key: "web",
      label: "web components",
    },
    {
      description: "The bar leaves the page; the transport stays.",
      key: "offscreen",
      label: "no view",
    },
  ],
  examples: [
    {
      description: "From bar 5, at 128 BPM.",
      label: "Play from bar 5",
      settings: working,
      steps: [
        { action: "seek", args: ["5.1"], ref: "Transport" },
        { action: "tempo", args: ["128 BPM"], ref: "Transport" },
        { action: "play", ref: "Transport" },
      ],
    },
    {
      description: "Four bars, from bar 1.",
      label: "Loop bars 1 to 4",
      settings: working,
      steps: [{ action: "loop", args: ["1.1", "5.1"], ref: "Transport" }],
    },
    {
      description: "Stops where it is.",
      label: "Stop",
      settings: working,
      steps: [{ action: "stop", ref: "Transport" }],
    },
    {
      description: "Refused, with what a position is.",
      label: "A position that is not one",
      settings: working,
      steps: [{ action: "seek", args: ["bar five"], ref: "Transport" }],
    },
    {
      description: "The same, with the bar gone.",
      label: "Play, no view",
      settings: { offscreen: true },
      steps: [{ action: "play", ref: "Transport" }],
    },
    {
      description: "Reads the position in bars, the tempo and the loop.",
      label: "Read the transport",
      query: { kind: "transport" },
    },
  ],
  id: "transport",
  name: "Transport",
  notes: [
    "One transport: play, stop, the position, the loop and the tempo. The position runs on a clock and is read when asked, written each frame into one text node by `watchPosition`.",
    'The agent sees one Transport, in bars: `play`, `stop`, `seek("5.1")`, `loop("1.1", "5.1")` or `loop(false)`, `tempo("128 BPM")`.',
    "The tempo is a Parameter: the tempo field binds to it with `useParameter`, and a new tempo keeps the position where it is.",
    "With the bar gone the agent still plays, seeks and loops.",
    "Each change carries who made it: the play button passes its press's source on.",
  ],
};
