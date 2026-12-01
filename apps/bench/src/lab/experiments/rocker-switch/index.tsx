import { lazy } from "react";
import { rockerSwitchCode } from "@/lab/experiments/rocker-switch/rocker-switch.code";
import type { Experiment } from "@/lab/types";

const working = { disabled: false, horizontal: false, sm: false };

export const rockerSwitch: Experiment = {
  Bench: lazy(async () => {
    const bench = await import(
      "@/lab/experiments/rocker-switch/rocker-switch.bench"
    );
    return { default: bench.RockerSwitchBench };
  }),
  browserNotes: [],
  code: rockerSwitchCode,
  confirm: "Turns the power",
  controls: [
    {
      description: "The rocker tips left and right.",
      key: "horizontal",
      label: 'orientation="horizontal"',
    },
    { description: "A smaller rocker.", key: "sm", label: 'size="sm"' },
    {
      description: "Can't be switched or focused.",
      key: "disabled",
      label: "disabled",
    },
  ],
  examples: [
    {
      description: "Turns the power off and checks it.",
      label: "Turn it off",
      settings: working,
      steps: [
        { action: "setChecked", args: [false], ref: "Power" },
        { action: "expect", args: [false], ref: "Power" },
      ],
    },
    {
      description: "A disabled rocker takes no action.",
      label: "While disabled",
      settings: { ...working, disabled: true },
      steps: [{ action: "setChecked", args: [false], ref: "Power" }],
    },
    {
      description: "Reads the switch and whether it is on.",
      label: "Read the switch",
      query: { kind: "switch" },
    },
  ],
  id: "rocker-switch",
  name: "Rocker switch",
  notes: [
    'An agent sees a switch named by `aria-label`, with `setChecked` and whether it is `checked`. Its callback receives `details.source === "agent"` and `details.cancel()`.',
    "A person switches it with a press, or with Space on the focused rocker.",
  ],
};
