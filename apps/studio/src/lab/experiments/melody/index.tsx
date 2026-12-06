import { lazy } from "react";
import { melodyCode } from "@/lab/experiments/melody/melody.code";
import type { Experiment } from "@/lab/types";

const working = { offscreen: false };

export const melody: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/melody/melody.bench");
    return { default: bench.MelodyBench };
  }),
  browserNotes: [],
  code: melodyCode,
  confirm: "Edits the melody",
  fill: true,
  controls: [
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
        { action: "add", args: [{ at: "1.1", lane: "C1" }], ref: "Melody" },
      ],
    },
    {
      description: "Lights D dorian on the rows; the bar's Scale says it.",
      label: "Light a scale",
      settings: working,
      steps: [{ action: "scale", args: ["D dorian"], ref: "Melody tools" }],
    },
    {
      description:
        "Reverses the notes selected, else every note: one step of undo.",
      label: "Reverse the phrase",
      settings: working,
      steps: [{ action: "reverse", ref: "Melody commands" }],
    },
    {
      description:
        "Loops the second bar and plays it round, the metronome clicking: the playhead goes round it.",
      label: "Loop bar 2 and play it",
      settings: working,
      steps: [
        { action: "loop", args: ["2.1", "3.1"], ref: "Melody transport" },
        { action: "metronome", args: [true], ref: "Melody transport" },
        { action: "play", ref: "Melody transport" },
      ],
    },
    {
      description: "The second bar across the roll.",
      label: "Show bar 2",
      settings: working,
      steps: [{ action: "show", args: ["2.1", "3.1"], ref: "Melody view" }],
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
    "The whole piano roll over a Sequence of notes, the same model a Sequencer edits as steps: the note editor (`createNoteEditor`) holds its axis, its rows, its grid, its tools, its view and its commands, and one roll draws them in React, Vue and on the web. The arrangement's clip view is a note editor too.",
    "The bar in its head: Draw (B), Fold, Preview, the scale lit, the lanes, the grid, and the Notes menu of the commands, each with its key. It folds into a ⋯ menu while the head is narrow.",
    "Preview plays a key pressed, a note drawn or moved through the registry's electric piano: the page's audio starts at the first key or the first play.",
    "A transport plays the melody, in the bench's bar beside undo and redo: play and pause, the loop, the metronome, the position and the tempo, the Transport primitive's bar in React, in Vue and as `audio-ui-transport`. Its notes are heard through the same piano on the audio clock, by the arrangement's player given the melody as one MIDI track; a playhead crosses them, and a play stops at the melody's end unless it loops.",
    "Space plays and pauses, Home and End go to the start and the end, L switches the loop and N the metronome, anywhere on the page but in a field, as over the arrangement.",
    'The agent sees the Melody, its notes by name ("E4") and in bars, and Melody view, Melody tools, Melody grid, Melody commands and Melody transport, each with its verbs.',
    "A note a person draws, drags or stretches is one batch of edits, with its source, and a command one step: Undo and Redo take them back. The selection is the sequence's, so the agent sees what a person selected.",
    "With the roll gone the agent still writes the melody, runs its commands and plays it.",
  ],
};
