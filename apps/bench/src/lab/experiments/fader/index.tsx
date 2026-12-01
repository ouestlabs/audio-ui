import { lazy } from "react";
import { faderCode } from "@/lab/experiments/fader/fader.code";
import type { Experiment } from "@/lab/types";

const working = {
  coarse: false,
  disabled: false,
  editable: false,
  horizontal: false,
  marks: false,
};

export const fader: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/fader/fader.bench");
    return { default: bench.FaderBench };
  }),
  browserNotes: [],
  code: faderCode,
  confirm: "Sets the volume",
  controls: [
    {
      description: "The volume moves in steps of 6 dB, counted from -60.",
      key: "coarse",
      label: "step={6}",
    },
    {
      description: "The fader lies on its side.",
      key: "horizontal",
      label: 'orientation="horizontal"',
    },
    {
      description: "The scale shows beside the fader.",
      key: "marks",
      label: "marks",
    },
    {
      description: "A double click on the readout types the value.",
      key: "editable",
      label: "editableValue",
    },
    {
      description: "Can't be moved or focused.",
      key: "disabled",
      label: "disabled",
    },
  ],
  examples: [
    {
      description: "Sets the volume and checks it.",
      label: "Set the volume",
      settings: working,
      steps: [
        { action: "setValue", args: [-12], ref: "Volume" },
        { action: "expect", args: [-12], ref: "Volume" },
      ],
    },
    {
      description: "Refused, with the bounds.",
      label: "Out of range",
      settings: working,
      steps: [{ action: "setValue", args: [20], ref: "Volume" }],
    },
    {
      description: "A number is needed.",
      label: "Text instead of a number",
      settings: working,
      steps: [{ action: "setValue", args: ["loud"], ref: "Volume" }],
    },
    {
      description: "Moves to the nearest step, -12, and the step fails.",
      label: "Between steps",
      settings: { ...working, coarse: true },
      steps: [{ action: "setValue", args: [-13], ref: "Volume" }],
    },
    {
      description: "A disabled fader takes no action.",
      label: "While disabled",
      settings: { ...working, disabled: true },
      steps: [{ action: "setValue", args: [-12], ref: "Volume" }],
    },
    {
      description: "Lists the fader with its bounds.",
      label: "Read the fader",
      query: { kind: "fader" },
    },
    {
      description: "Finds what the app was told.",
      label: "Read the last change",
      query: { text: "Last change" },
    },
  ],
  id: "fader",
  name: "Fader",
  notes: [
    'A knob is one component with `setValue`, named by its `aria-label`, and the snapshot gives `value`, `min`, `max` and `step`. `onValueChange` receives `details.source === "agent"`.',
    "A number outside `min` and `max` is refused and the value stays, with the bounds in the error. Text and `null` are refused: `setValue` takes a number.",
    "A number between steps moves the fader to the nearest step, counted from `min`, and the step fails, saying the value it holds.",
    'A disabled knob has no action, and `setValue` on it fails. A change the app cancels fails too: "it is still …".',
    '`scale="log"` only changes how the dial turns: the agent still sets the value in its own unit.',
    "Under `data-agent-confirm` around the volume's fader, the bridge's `allow` receives `step.confirm`. Return false until a person approves.",
  ],
};
