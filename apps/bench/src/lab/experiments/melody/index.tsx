import { lazy } from "react";
import { melodyCode } from "@/lab/experiments/melody/melody.code";
import type { Experiment } from "@/lab/types";

const working = { offscreen: false, web: false };

export const melody: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/melody/melody.bench");
    return { default: bench.MelodyBench };
  }),
  browserNotes: [],
  code: melodyCode,
  confirm: "Edits the melody",
  controls: [
    {
      description: "The same roll as `audio-ui-piano-roll`.",
      key: "web",
      label: "web components",
    },
    {
      description: "The roll leaves the page; the sequence stays.",
      key: "offscreen",
      label: "no view",
    },
  ],
  examples: [
    {
      description: "A rising arpeggio, in one edit.",
      label: "Write an arpeggio",
      settings: working,
      steps: [
        {
          action: "add",
          args: [
            [
              { at: "2.1", lane: "C4", length: "1/8" },
              { at: "2.1.3", lane: "E4", length: "1/8" },
              { at: "2.2", lane: "G4", length: "1/8" },
              { at: "2.2.3", lane: "C5", length: "1/8" },
            ],
          ],
          ref: "Melody",
        },
      ],
    },
    {
      description: "The first note up a tone and a bar later.",
      label: "Move a note",
      settings: working,
      steps: [
        {
          action: "move",
          args: [
            { at: "1.1", lane: "E4" },
            { at: "2.1", lane: "F#4" },
          ],
          ref: "Melody",
        },
      ],
    },
    {
      description: "Selects both notes, as a person would before a drag.",
      label: "Select the phrase",
      settings: working,
      steps: [{ action: "select", args: [["a", "b"]], ref: "Melody" }],
    },
    {
      description: "Refused, with the notes the roll has.",
      label: "A note it has no row for",
      settings: working,
      steps: [
        { action: "add", args: [{ at: "1.1", lane: "C2" }], ref: "Melody" },
      ],
    },
    {
      description: "Reads the notes in bars and note names.",
      label: "Read the melody",
      query: { kind: "sequence" },
    },
  ],
  id: "melody",
  name: "Melody",
  notes: [
    "A Sequence of notes in a PianoRoll, bound by `useSequence` (its `pianoRoll` and `timeline` props) or `bindSequence`. The same model a Sequencer edits as steps.",
    'The agent sees one Melody, its notes by name ("E4") and in bars, with the verbs of every sequence.',
    "A note a person draws, drags or stretches is one batch of edits, with its source; the selection is the sequence's, so the agent sees what a person selected.",
    "With the roll gone the agent still writes the melody.",
  ],
};
