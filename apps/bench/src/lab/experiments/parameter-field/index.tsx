import { lazy } from "react";
import { parameterFieldCode } from "@/lab/experiments/parameter-field/parameter-field.code";
import type { Experiment } from "@/lab/types";

const working = { disabled: false, sm: false, steppers: false };

export const parameterField: Experiment = {
  Bench: lazy(async () => {
    const bench = await import(
      "@/lab/experiments/parameter-field/parameter-field.bench"
    );
    return { default: bench.ParameterFieldBench };
  }),
  browserNotes: [],
  code: parameterFieldCode,
  confirm: "Sets the gain",
  controls: [
    {
      description: "Minus and plus buttons at its ends.",
      key: "steppers",
      label: "steppers",
    },
    { description: "A smaller field.", key: "sm", label: 'size="sm"' },
    {
      description: "Can't be typed in, scrubbed or focused.",
      key: "disabled",
      label: "disabled",
    },
  ],
  examples: [
    {
      description: "Sets the gain and checks it.",
      label: "Set the gain",
      settings: working,
      steps: [
        { action: "setValue", args: [3], ref: "Gain" },
        { action: "expect", args: [3], ref: "Gain" },
      ],
    },
    {
      description: "One step up, as the field's own action.",
      label: "Step up",
      settings: working,
      steps: [{ action: "increment", args: [], ref: "Gain" }],
    },
    {
      description: "Refused, with the bounds.",
      label: "Out of range",
      settings: working,
      steps: [{ action: "setValue", args: [99], ref: "Gain" }],
    },
    {
      description: "Moves to the nearest step, and the step fails.",
      label: "Between steps",
      settings: working,
      steps: [{ action: "setValue", args: [3.17], ref: "Gain" }],
    },
    {
      description: "A disabled field takes no action.",
      label: "While disabled",
      settings: { ...working, disabled: true },
      steps: [{ action: "setValue", args: [3], ref: "Gain" }],
    },
    {
      description: "Reads the field with its bounds and step.",
      label: "Read the field",
      query: { kind: "number-input" },
    },
  ],
  id: "parameter-field",
  name: "Parameter field",
  notes: [
    "An agent sees a number input named by its label, with `setValue`, `increment` and `decrement`, its value, bounds and step.",
    "A number out of range is refused with the bounds. One between steps moves to the nearest step and the step fails.",
    "The field's callback gives the value alone: the app can't tell an agent's change from a person's, and can't refuse it. The journal still says who made it.",
  ],
};
