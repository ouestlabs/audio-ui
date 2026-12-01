import { lazy } from "react";
import { triggerCode } from "@/lab/experiments/trigger/trigger.code";
import type { Experiment } from "@/lab/types";

const working = { offscreen: false, web: false };

export const trigger: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/trigger/trigger.bench");
    return { default: bench.TriggerBench };
  }),
  browserNotes: [],
  code: triggerCode,
  confirm: "Plays a note",
  controls: [
    {
      description: "The same views as custom elements: the piano and the pads.",
      key: "web",
      label: "web components",
    },
    {
      description: "The views leave the page; the triggers stay.",
      key: "offscreen",
      label: "no view",
    },
  ],
  examples: [
    {
      description: "A note by name, how hard, and for how long.",
      label: "Play E4",
      settings: working,
      steps: [{ action: "playNote", args: ["E4", 0.8, 0.5], ref: "Keys" }],
    },
    {
      description: "Held until it is released.",
      label: "Hold a chord",
      settings: working,
      steps: [
        { action: "press", args: ["C4"], ref: "Keys" },
        { action: "press", args: ["E4"], ref: "Keys" },
        { action: "press", args: ["G4"], ref: "Keys" },
      ],
    },
    {
      description: "Lets the chord go.",
      label: "Release the chord",
      settings: working,
      steps: [
        { action: "release", args: ["C4"], ref: "Keys" },
        { action: "release", args: ["E4"], ref: "Keys" },
        { action: "release", args: ["G4"], ref: "Keys" },
      ],
    },
    {
      description: "A pad by its name.",
      label: "Hit the snare",
      settings: working,
      steps: [{ action: "playNote", args: ["Snare", 1, 0.2], ref: "Drums" }],
    },
    {
      description: "Refused, with the range of the keys.",
      label: "A note it has no key for",
      settings: working,
      steps: [{ action: "playNote", args: ["C2"], ref: "Keys" }],
    },
    {
      description: "The same, with every view gone.",
      label: "Play E4, no view",
      settings: { offscreen: true },
      steps: [{ action: "playNote", args: ["E4", 0.8, 0.5], ref: "Keys" }],
    },
    {
      description: "Lists the keys with their range and what is held.",
      label: "Read the keys",
      query: { kind: "keys" },
    },
  ],
  id: "trigger",
  name: "Trigger",
  notes: [
    "Two triggers, keys and drum pads, bound to a Piano and a Pad by `useTrigger`, or to their custom elements by `bindTrigger`.",
    'The agent sees one Keys and one Drums, with `playNote`, `press` and `release`. A note is a name ("C4", from audio.js\'s note) or a MIDI pitch, a pad its id or its name.',
    "What the agent holds lights up on the views, and a key a person strikes reaches the trigger with its velocity and its source.",
    "With every view gone the agent still plays, and an engine listening with `onNote` still hears it.",
    "A guard that cancels a strike fails the step and says the note stayed silent.",
  ],
};
