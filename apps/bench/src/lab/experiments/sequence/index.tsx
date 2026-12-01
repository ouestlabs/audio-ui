import { lazy } from "react";
import { sequenceCode } from "@/lab/experiments/sequence/sequence.code";
import type { Experiment } from "@/lab/types";

const working = { offscreen: false, web: false };

export const sequence: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/sequence/sequence.bench");
    return { default: bench.SequenceBench };
  }),
  browserNotes: [],
  code: sequenceCode,
  confirm: "Edits the pattern",
  controls: [
    {
      description: "The same grid as `audio-ui-sequencer`.",
      key: "web",
      label: "web components",
    },
    {
      description: "The grid leaves the page; the sequence stays.",
      key: "offscreen",
      label: "no view",
    },
  ],
  examples: [
    {
      description: "Hats on every eighth, in one edit.",
      label: "Add hats",
      settings: working,
      steps: [
        {
          action: "add",
          args: [
            [
              { at: "1.1.1", lane: "Hat" },
              { at: "1.1.3", lane: "Hat" },
              { at: "1.2.1", lane: "Hat" },
              { at: "1.2.3", lane: "Hat" },
              { at: "1.3.1", lane: "Hat" },
              { at: "1.3.3", lane: "Hat" },
              { at: "1.4.1", lane: "Hat" },
              { at: "1.4.3", lane: "Hat" },
            ],
          ],
          ref: "Pattern",
        },
      ],
    },
    {
      description: "The kick on three moves to the last sixteenth.",
      label: "Move a kick",
      settings: working,
      steps: [
        {
          action: "move",
          args: [{ at: "1.3", lane: "Kick" }, { at: "1.4.4" }],
          ref: "Pattern",
        },
      ],
    },
    {
      description: "A softer snare on four.",
      label: "Soften a snare",
      settings: working,
      steps: [
        {
          action: "set",
          args: [{ at: "1.4", lane: "Snare" }, { velocity: 0.4 }],
          ref: "Pattern",
        },
      ],
    },
    {
      description: "Refused, with the rows it has.",
      label: "A row it has not",
      settings: working,
      steps: [
        {
          action: "add",
          args: [{ at: "1.1", lane: "Cowbell" }],
          ref: "Pattern",
        },
      ],
    },
    {
      description: "The same, with the grid gone.",
      label: "Add a kick, no view",
      settings: { offscreen: true },
      steps: [
        {
          action: "add",
          args: [{ at: "1.2.3", lane: "Kick" }],
          ref: "Pattern",
        },
      ],
    },
    {
      description: "Reads the pattern's steps, in bars and row names.",
      label: "Read the pattern",
      query: { kind: "sequence" },
    },
  ],
  id: "sequence",
  name: "Sequence",
  notes: [
    "One sequence of steps, bound to a Sequencer by `useSequence` or to `audio-ui-sequencer` by `bindSequence`. The same model holds notes, automation points and clips.",
    'The agent sees one Pattern, its steps in bars and row names, with `add`, `move`, `resize`, `remove`, `set` and `select`. A step is named by its id or by `{ lane: "Kick", at: "1.3" }`.',
    "Every verb is one batch of edits: eight hats are one change, one commit and one step of undo.",
    "A cell a person toggles reaches the sequence with its source, and the guard's refusal cancels it.",
    "With the grid gone the agent still edits the pattern, and the grid shows it when it comes back.",
  ],
};
