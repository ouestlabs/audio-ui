import { lazy } from "react";
import { knobCode } from "@/lab/experiments/knob/knob.code";
import type { Experiment } from "@/lab/types";

const working = {
  coarse: false,
  disabled: false,
  editable: false,
  log: false,
  marks: false,
};

export const knob: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/knob/knob.bench");
    return { default: bench.KnobBench };
  }),
  browserNotes: [],
  code: knobCode,
  confirm: "Sets the cutoff",
  controls: [
    {
      description: "The cutoff moves in hundreds, counted from 20 Hz.",
      key: "coarse",
      label: "step={100}",
    },
    {
      description: "The cutoff moves on a log scale.",
      key: "log",
      label: 'scale="log"',
    },
    {
      description: "The scale shows around the cutoff's dial.",
      key: "marks",
      label: "marks",
    },
    {
      description: "A double click on the readout types the value.",
      key: "editable",
      label: "editableValue",
    },
    {
      description: "Can't be turned or focused.",
      key: "disabled",
      label: "disabled",
    },
  ],
  examples: [
    {
      description: "Sets the cutoff and checks it.",
      label: "Set the cutoff",
      settings: working,
      steps: [
        { action: "setValue", args: [440], ref: "Cutoff" },
        { action: "expect", args: [440], ref: "Cutoff" },
      ],
    },
    {
      description: "Two knobs in one call.",
      label: "Set both knobs",
      settings: working,
      steps: [
        { action: "setValue", args: [5000], ref: "Cutoff" },
        { action: "setValue", args: [80], ref: "Resonance" },
      ],
    },
    {
      description: "Refused, with the bounds.",
      label: "Out of range",
      settings: working,
      steps: [{ action: "setValue", args: [99_999], ref: "Cutoff" }],
    },
    {
      description: "A number is needed.",
      label: "Text instead of a number",
      settings: working,
      steps: [{ action: "setValue", args: ["open"], ref: "Cutoff" }],
    },
    {
      description: "Moves to the nearest step, 420, and the step fails.",
      label: "Between steps",
      settings: { ...working, coarse: true },
      steps: [{ action: "setValue", args: [440], ref: "Cutoff" }],
    },
    {
      description: "A disabled knob takes no action.",
      label: "While disabled",
      settings: { ...working, disabled: true },
      steps: [{ action: "setValue", args: [440], ref: "Cutoff" }],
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
  id: "knob",
  name: "Knob",
  notes: [
    'A knob is one component with `setValue`, named by its `aria-label`, and the snapshot gives `value`, `min`, `max` and `step`. `onValueChange` receives `details.source === "agent"`.',
    "A number outside `min` and `max` is refused and the value stays, with the bounds in the error. Text and `null` are refused: `setValue` takes a number.",
    "A number between steps moves the knob to the nearest step, counted from `min`, and the step fails, saying the value it holds.",
    'A disabled knob has no action, and `setValue` on it fails. A change the app cancels fails too: "it is still …".',
    '`scale="log"` only changes how the dial turns: the agent still sets the value in its own unit.',
    "Under `data-agent-confirm` around the cutoff's knob, the bridge's `allow` receives `step.confirm`. Return false until a person approves.",
  ],
};
