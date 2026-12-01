import { lazy } from "react";
import { parameterCode } from "@/lab/experiments/parameter/parameter.code";
import type { Experiment } from "@/lab/types";

const working = { offscreen: false, web: false };

export const parameter: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/parameter/parameter.bench");
    return { default: bench.ParameterBench };
  }),
  browserNotes: [],
  code: parameterCode,
  confirm: "Sets the cutoff",
  controls: [
    {
      description:
        "The same views as custom elements: the knob, the fader and ui-sdk's number input.",
      key: "web",
      label: "web components",
    },
    {
      description: "The views leave the page; the parameter stays.",
      key: "offscreen",
      label: "no view",
    },
  ],
  examples: [
    {
      description: "Text in the parameter's unit, read as a host reads it.",
      label: "Cutoff to 2 kHz",
      settings: working,
      steps: [
        { action: "set", args: ["2 kHz"], ref: "Cutoff" },
        { action: "expect", args: [2000], ref: "Cutoff" },
      ],
    },
    {
      description: "The same, with every view gone.",
      label: "Cutoff to 2 kHz, no view",
      settings: { offscreen: true },
      steps: [
        { action: "set", args: ["2 kHz"], ref: "Cutoff" },
        { action: "expect", args: [2000], ref: "Cutoff" },
      ],
    },
    {
      description: "Brought to 20 kHz, its max, and reported as adjusted.",
      label: "Out of range",
      settings: working,
      steps: [{ action: "set", args: [99_999], ref: "Cutoff" }],
    },
    {
      description: "Refused, with what the parameter takes.",
      label: "Text that is no value",
      settings: working,
      steps: [{ action: "set", args: ["open"], ref: "Cutoff" }],
    },
    {
      description: "Ten hundredths of the travel up, on its log scale.",
      label: "Nudge",
      settings: working,
      steps: [{ action: "nudge", args: [10], ref: "Cutoff" }],
    },
    {
      description: "Back to 1 kHz.",
      label: "Reset",
      settings: working,
      steps: [{ action: "reset", ref: "Cutoff" }],
    },
    {
      description: "Sets the cutoff twice, then presses Undo: back to 2 kHz.",
      label: "Set, then undo",
      settings: working,
      steps: [
        { action: "set", args: ["2 kHz"], ref: "Cutoff" },
        { action: "set", args: ["5 kHz"], ref: "Cutoff" },
        { action: "press", ref: "Undo" },
        { action: "expect", args: [2000], ref: "Cutoff" },
      ],
    },
    {
      description: "Lists the parameter with its value, display and range.",
      label: "Read the parameter",
      query: { kind: "parameter" },
    },
  ],
  id: "parameter",
  name: "Parameter",
  notes: [
    "One parameter, three views: a Knob, a Fader and a ParameterField bound by `useParameter`, which follow it whoever changes it.",
    'The agent sees one Cutoff, the parameter, with `set`, `reset` and `nudge`. `set` takes a number in Hz or text such as "2 kHz".',
    "With every view gone the agent still sets it, and the views show the new value when they come back.",
    'Every change carries its source to the app: "agent", "keyboard", "mouse". A guard that cancels it fails the step and says the value stayed.',
    "A drag is one gesture: changes while it moves, one commit when it ends, and one step of undo.",
    "Undo, Redo and Revert the agent are buttons a person and the agent both press: Revert the agent takes back the agent's sets and keeps what a person did after.",
    "Under `data-agent-confirm` the bridge's `allow` receives `step.confirm`, and without `allow` the step needs a person.",
  ],
};
