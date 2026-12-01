import { lazy } from "react";
import { pianoCode } from "@/lab/experiments/piano/piano.code";
import type { Experiment } from "@/lab/types";

const working = { disabled: false, held: false, vertical: false };

export const piano: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/piano/piano.bench");
    return { default: bench.PianoBench };
  }),
  browserNotes: [],
  code: pianoCode,
  confirm: "Plays the keys",
  controls: [
    {
      description: "The keys stand up, as a piano roll's side.",
      key: "vertical",
      label: 'orientation="vertical"',
    },
    {
      description: "C4 and E4 are lit, as a MIDI input lights them.",
      key: "held",
      label: "activeNotes",
    },
    {
      description: "Can't be played or focused.",
      key: "disabled",
      label: "disabled",
    },
  ],
  examples: [
    {
      description: "Refused: an agent has no action on the keys.",
      label: "Play a key",
      settings: working,
      steps: [{ action: "press", args: ["C4"], ref: "Keys" }],
    },
    {
      description: "Reads the keys, which list no actions and no notes.",
      label: "Read the keys",
      query: { kind: "piano" },
    },
    {
      description: "Finds the last note the app was told.",
      label: "Read the last note",
      query: { text: "Last note" },
    },
  ],
  id: "piano",
  name: "Piano",
  notes: [
    "An agent sees the keyboard as one component, named by `aria-label`, with no action: the primitive declares no `agent` key. It can't play a note, and the keys aren't listed.",
    "A person plays a key with a press, or with Enter or Space on the focused key. Pressing and dragging along the keys plays a glide. The app hears the pitch and the velocity, with who played it.",
    "`activeNotes` lights keys without playing them: nothing is told to the app.",
  ],
};
