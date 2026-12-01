import { lazy } from "react";
import { automationCode } from "@/lab/experiments/automation/automation.code";
import type { Experiment } from "@/lab/types";

const working = { offscreen: false, web: false };

export const automation: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/automation/automation.bench");
    return { default: bench.AutomationBench };
  }),
  browserNotes: [],
  code: automationCode,
  confirm: "Edits the automation",
  controls: [
    {
      description: "The same envelope as `audio-ui-envelope`.",
      key: "web",
      label: "web components",
    },
    {
      description: "The envelope leaves the page; the sequence stays.",
      key: "offscreen",
      label: "no view",
    },
  ],
  examples: [
    {
      description: "A point at bar 3, at 2 kHz.",
      label: "Add a point",
      settings: working,
      steps: [
        {
          action: "add",
          args: [{ at: "3.1", value: 2000 }],
          ref: "Cutoff automation",
        },
      ],
    },
    {
      description: "The peak a bar earlier, bent toward the next point.",
      label: "Move the peak",
      settings: working,
      steps: [
        {
          action: "move",
          args: ["p2", { at: "2.1" }],
          ref: "Cutoff automation",
        },
        {
          action: "set",
          args: ["p2", { curve: 0.5 }],
          ref: "Cutoff automation",
        },
      ],
    },
    {
      description: "Refused, with the range of the cutoff.",
      label: "A value out of range",
      settings: working,
      steps: [
        {
          action: "add",
          args: [{ at: "2.1", value: 50_000 }],
          ref: "Cutoff automation",
        },
      ],
    },
    {
      description: "Reads the points in bars and Hz.",
      label: "Read the automation",
      query: { text: "Cutoff automation" },
    },
  ],
  id: "automation",
  name: "Automation",
  notes: [
    "A Sequence of points in an Envelope, bound by `useSequence` (its `envelope` props) or `bindSequence`. The same model a piano roll edits as notes.",
    "The agent adds, moves and bends points in bars and in the parameter's range; the envelope shows them in 0 to 1, on the sequence's grid.",
    "A point a person drags lands on the grid, as one batch of edits with its source.",
    "With the envelope gone the agent still writes the automation.",
  ],
};
