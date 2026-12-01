import { lazy } from "react";
import { timelineCode } from "@/lab/experiments/timeline/timeline.code";
import type { Experiment } from "@/lab/types";

const working = { disabled: false };

export const timeline: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/timeline/timeline.bench");
    return { default: bench.TimelineBench };
  }),
  browserNotes: [],
  code: timelineCode,
  confirm: "Moves the position",
  controls: [
    {
      description: "The position can't be moved.",
      key: "disabled",
      label: "disabled",
    },
  ],
  examples: [
    {
      description: "Refused: the action the timeline names doesn't exist.",
      label: "Move the position",
      settings: working,
      steps: [{ action: "setPosition", args: [8], ref: "Position" }],
    },
    {
      description: "Reads the timeline. It lists no action.",
      label: "Read the timeline",
      query: { kind: "timeline" },
    },
    {
      description: "Finds the last position the app was told.",
      label: "Read the last position",
      query: { text: "Last position" },
    },
  ],
  id: "timeline",
  name: "Timeline",
  notes: [
    "An agent sees the timeline as a component with no action: its `agent` key names `setPosition`, which isn't a method. A step that uses it fails.",
    "The component has no name of its own. The ruler's slider is named by `aria-label`, and it is what an agent and a person find.",
    "A person moves the position with the arrow keys on that slider, a press or a drag on the ruler.",
  ],
};
