import { lazy } from "react";
import { padCode } from "@/lab/experiments/pad/pad.code";
import type { Experiment } from "@/lab/types";

const working = { disabled: false, lit: false, row: false };

export const pad: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/pad/pad.bench");
    return { default: bench.PadBench };
  }),
  browserNotes: [],
  code: padCode,
  confirm: "Strikes the pads",
  controls: [
    {
      description: "Four pads in a row instead of two.",
      key: "row",
      label: "columns={4}",
    },
    {
      description: "The kick is lit from elsewhere, as a sequencer lights it.",
      key: "lit",
      label: "activePads",
    },
    {
      description: "Can't be struck or focused.",
      key: "disabled",
      label: "disabled",
    },
  ],
  examples: [
    {
      description: "Refused: an agent has no action on the pads.",
      label: "Press the kick",
      settings: working,
      steps: [{ action: "press", args: ["Kick"], ref: "Drums" }],
    },
    {
      description: "Refused too: there is no value to set.",
      label: "Set a value",
      settings: working,
      steps: [{ action: "setValue", args: ["kick"], ref: "Drums" }],
    },
    {
      description: "Reads the pads, which list no actions and no items.",
      label: "Read the pads",
      query: { kind: "pad" },
    },
    {
      description: "Finds what the app was told of the last strike.",
      label: "Read the last strike",
      query: { text: "Last strike" },
    },
  ],
  id: "pad",
  name: "Pad",
  notes: [
    "An agent sees the pads as one component, named by the root's `aria-label`, with no action: the primitive declares no `agent` key. It can't strike a pad, and the snapshot doesn't list the pads.",
    "A person strikes with a press, or with Enter or Space on the focused pad. The arrow keys move between pads. `onPadOn` receives the pad, `details.source` and the velocity.",
    "`activePads` lights a pad without a strike: nothing is told to the app.",
    "A disabled set takes no strike and no focus.",
  ],
};
