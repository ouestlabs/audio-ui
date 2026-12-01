import { lazy } from "react";
import { xypadCode } from "@/lab/experiments/xypad/xypad.code";
import type { Experiment } from "@/lab/types";

const working = { coarse: false, disabled: false };

export const xypad: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/xypad/xypad.bench");
    return { default: bench.XYPadBench };
  }),
  browserNotes: [],
  code: xypadCode,
  confirm: "Moves the filter",
  controls: [
    {
      description: "The pad moves in steps of 500 Hz and 6 dB.",
      key: "coarse",
      label: "stepX={500} stepY={6}",
    },
    {
      description: "Can't be moved or focused.",
      key: "disabled",
      label: "disabled",
    },
  ],
  examples: [
    {
      description: "Two numbers, x then y, as the pad's method takes them.",
      label: "Move the point",
      settings: working,
      steps: [{ action: "setValue", args: [2000, 6], ref: "Filter" }],
    },
    {
      description: "Reports ok and clamps: 50 000 becomes 10 000.",
      label: "Out of range",
      settings: working,
      steps: [{ action: "setValue", args: [50_000, 6], ref: "Filter" }],
    },
    {
      description:
        "Reports ok, and the point is lost: the pad wants two numbers.",
      label: "An object",
      settings: working,
      steps: [{ action: "setValue", args: [{ x: 2000, y: 6 }], ref: "Filter" }],
    },
    {
      description: "Refused: there is no action on a disabled pad.",
      label: "While disabled",
      settings: { ...working, disabled: true },
      steps: [{ action: "setValue", args: [2000, 6], ref: "Filter" }],
    },
    {
      description: "Lists the pad with its point.",
      label: "Read the pad",
      query: { kind: "xypad" },
    },
    {
      description: "Finds what the app was told.",
      label: "Read the last change",
      query: { text: "Last change" },
    },
  ],
  id: "xypad",
  name: "XYPad",
  notes: [
    'An agent sees one component with `setValue`, named by its horizontal input: "Filter X". Its value is the point, `{ x, y }`.',
    "`setValue` takes two numbers, x then y. An object, as the value reads, reports ok and loses the point: both axes become `null`. One number leaves the other empty.",
    "A number out of range is brought inside, and the step reports ok.",
    "A disabled pad has no action and `setValue` on it fails.",
    "A person moves the point with a drag, or with the arrow keys.",
  ],
};
