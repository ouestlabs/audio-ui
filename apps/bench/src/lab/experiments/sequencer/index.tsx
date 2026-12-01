import { lazy } from "react";
import { sequencerCode } from "@/lab/experiments/sequencer/sequencer.code";
import type { Experiment } from "@/lab/types";

const working = {
  disabled: false,
  shaded: false,
  sm: false,
  velocity: false,
};

export const sequencer: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/sequencer/sequencer.bench");
    return { default: bench.SequencerBench };
  }),
  browserNotes: [],
  code: sequencerCode,
  confirm: "Edits the pattern",
  controls: [
    {
      description: "A bar under each row sets how loud each step plays.",
      key: "velocity",
      label: "showVelocity",
    },
    {
      description: "A step that plays softer draws fainter.",
      key: "shaded",
      label: "shadeByVelocity",
    },
    {
      description: "Shorter steps and a thin velocity bar.",
      key: "sm",
      label: 'size="sm"',
    },
    {
      description: "Can't be edited or focused.",
      key: "disabled",
      label: "disabled",
    },
  ],
  examples: [
    {
      description: "Turns the kick's second step on, by its row and step.",
      label: "Flip a step",
      settings: working,
      steps: [
        { action: "toggleCell", args: [{ row: 0, step: 1 }], ref: "Pattern" },
      ],
    },
    {
      description: "Reports ok and changes nothing.",
      label: "Flip a step by numbers",
      settings: working,
      steps: [{ action: "toggleCell", args: [0, 1], ref: "Pattern" }],
    },
    {
      description: "Fails with a raw error.",
      label: "Flip with no step",
      settings: working,
      steps: [{ action: "toggleCell", args: [], ref: "Pattern" }],
    },
    {
      description: "Reads the pattern and the actions it takes.",
      label: "Read the pattern",
      query: { kind: "sequencer" },
    },
    {
      description: "Finds how many steps the app holds.",
      label: "Read the steps on",
      query: { text: "Steps on" },
    },
  ],
  id: "sequencer",
  name: "Sequencer",
  notes: [
    "An agent sees the pattern as one component, named by the root's `aria-label`, with its pattern as `value` and the actions `setTabStop`, `setVelocity` and `toggleCell`: the primitive declares no `agent` key, so these are its own methods.",
    '`toggleCell` takes a step as `{ row, step }` and flips it: the callback receives `details.source === "agent"` with the reason `"keyboard"`. With two numbers it reports ok and changes nothing, and with no argument it fails with a raw error.',
    "`setVelocity` reports ok without changing a velocity, and `setTabStop` only moves the tab stop.",
    "A person flips a step with a press or with Space, drags to paint, and moves with the arrow keys. A disabled pattern takes no edit.",
  ],
};
