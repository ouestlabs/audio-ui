import { lazy } from "react";
import { duckerCode } from "@/lab/experiments/ducker/ducker.code";
import type { Experiment } from "@/lab/types";

const working = { off: false };

export const ducker: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/ducker/ducker.bench");
    return { default: bench.DuckerBench };
  }),
  browserNotes: [],
  code: duckerCode,
  confirm: "Changes the ducker",
  controls: [
    {
      description: "The ducker starts off: its knobs wait for it.",
      key: "off",
      label: "enabled: false",
      needsHeight: true,
    },
  ],
  examples: [
    {
      description: "Sets two knobs in one call, and checks the threshold.",
      label: "Duck harder",
      settings: working,
      steps: [
        { action: "setValue", args: [-12], ref: "Threshold" },
        { action: "setValue", args: [8], ref: "Ratio" },
        { action: "expect", args: [-12], ref: "Threshold" },
      ],
    },
    {
      description: "Refused, with the bounds.",
      label: "Out of range",
      settings: working,
      steps: [{ action: "setValue", args: [10], ref: "Threshold" }],
    },
    {
      description: "The step fails: the nearest step is kept.",
      label: "Between steps",
      settings: working,
      steps: [{ action: "setValue", args: [4.15], ref: "Ratio" }],
    },
    {
      description: "The knobs wait for the ducker to be on.",
      label: "Set while off",
      settings: { off: true },
      steps: [{ action: "setValue", args: [-12], ref: "Threshold" }],
    },
    {
      description: "The toggle takes setPressed. Its knobs then wait.",
      label: "Turn it off",
      settings: working,
      steps: [{ action: "setPressed", args: [false], ref: "On" }],
    },
    {
      description: "Refused: a press names two components.",
      label: "Press On",
      settings: working,
      steps: [{ action: "press", args: [], ref: "On" }],
    },
    {
      description: "Puts the curve back, as its own action.",
      label: "Reset the plot",
      settings: working,
      steps: [
        {
          action: "reset",
          args: [],
          ref: "Gain on the sound for the level of the key",
        },
      ],
    },
    {
      description: "Lists the knobs with their bounds.",
      label: "Read the knobs",
      query: { kind: "knob" },
    },
    {
      description: "Finds what the app was told.",
      label: "Read the last change",
      query: { text: "Last change" },
    },
  ],
  id: "ducker",
  name: "Ducker",
  notes: [
    "An agent sees the panel as its parts: six knobs with `setValue` and their bounds (Threshold, Ratio, Knee, Range, Attack, Release), a toggle for the power, and the curve with `reset`. The Threshold handle on the curve is a slider for a person: the agent sets the Threshold knob.",
    'The toggle is named "On", and the curve "Gain on the sound for the level of the key": "On" is a word of the second, so the label matches both and a step that uses it is refused. Use the ref from the snapshot.',
    "With the ducker off, its knobs are disabled: they have no action and a step on them fails.",
    "The panel's callback gives the whole state, without who made the change or a way to cancel it: an app can't tell an agent's change, and the `app cancels changes` setting does nothing here. The journal still says who made each change.",
    "Under `data-agent-confirm` around the panel, the bridge's `allow` receives `step.confirm` for every knob.",
  ],
};
