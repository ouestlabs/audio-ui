import { lazy } from "react";
import { pianoRollCode } from "@/lab/experiments/piano-roll/piano-roll.code";
import type { Experiment } from "@/lab/types";

const working = { disabled: false };

export const pianoRoll: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/piano-roll/piano-roll.bench");
    return { default: bench.PianoRollBench };
  }),
  browserNotes: [],
  code: pianoRollCode,
  confirm: "Edits the notes",
  controls: [
    {
      description: "The notes can't be edited.",
      key: "disabled",
      label: "disabled",
    },
  ],
  examples: [
    {
      description: 'Refused: the component is named "Keys", after its keys.',
      label: "Set the notes",
      settings: working,
      steps: [
        {
          action: "setValue",
          args: [[{ id: "c", length: 1, pitch: 62, start: 2, velocity: 0.5 }]],
          ref: "Notes",
        },
      ],
    },
    {
      description: "Reads the notes as its value, with no action.",
      label: "Read the roll",
      query: { kind: "pianoRoll" },
    },
    {
      description: "Finds how many notes the app holds.",
      label: "Read the notes",
      query: { text: "Note count" },
    },
  ],
  id: "piano-roll",
  name: "Piano roll",
  notes: [
    'An agent sees the roll as a component with its notes as `value`, named "Keys" after the keys at its side. It has no action, though its `agent` key names `setValue`: the roll has no such method.',
    "The timeline around it is another component with no name and no action.",
    "A person adds a note by pressing the grid, moves it by dragging, and edits it with the arrow keys.",
  ],
};
