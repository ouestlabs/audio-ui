import { lazy } from "react";
import { arrangementCode } from "@/lab/experiments/arrangement/arrangement.code";
import type { Experiment } from "@/lab/types";

const working = { offscreen: false };

export const arrangement: Experiment = {
  Bench: lazy(async () => {
    const bench = await import(
      "@/lab/experiments/arrangement/arrangement.bench"
    );
    return { default: bench.ArrangementBench };
  }),
  browserNotes: [],
  code: arrangementCode,
  confirm: "Edits the arrangement",
  fill: true,
  controls: [
    {
      description: "The arrangement leaves the page; its models stay.",
      key: "offscreen",
      label: "no view",
    },
  ],
  examples: [
    {
      description: "The chords a bar earlier, on the bass's track.",
      label: "Move a clip",
      settings: working,
      steps: [
        {
          action: "move",
          args: ["chords", { at: "4.1", lane: "Bass" }],
          ref: "Arrangement",
        },
      ],
    },
    {
      description: "The groove cut in two at bar 5.",
      label: "Split a clip",
      settings: working,
      steps: [{ action: "split", args: ["groove", "5.1"], ref: "Arrangement" }],
    },
    {
      description: "A clip of keys on bars 1 and 2.",
      label: "Add a clip",
      settings: working,
      steps: [
        {
          action: "add",
          args: [{ at: "1.1", lane: "Keys", length: 8, name: "Intro" }],
          ref: "Arrangement",
        },
      ],
    },
    {
      description: "Loops bars 3 to 4 with the drums muted, and plays.",
      label: "Loop a section",
      settings: working,
      steps: [
        { action: "loop", args: ["3.1", "5.1"], ref: "Transport" },
        { action: "set", args: [true], ref: "Mute Drums" },
        { action: "seek", args: ["3.1"], ref: "Transport" },
        { action: "play", ref: "Transport" },
      ],
    },
    {
      description:
        "Two bars of silence before bar 3, through every track: what follows moves on, the markers and the loop too.",
      label: "Insert time",
      settings: working,
      steps: [{ action: "insert", args: ["2/1", "3.1"], ref: "Time" }],
    },
    {
      description: "Goes to the chorus, then back to the marker before it.",
      label: "Go to a marker",
      settings: working,
      steps: [
        { action: "goTo", args: ["Chorus"], ref: "Markers" },
        { action: "previous", ref: "Markers" },
      ],
    },
    {
      description: "Refused, with the tracks it has.",
      label: "A track it has not",
      settings: working,
      steps: [
        {
          action: "move",
          args: ["beat", { lane: "Strings" }],
          ref: "Arrangement",
        },
      ],
    },
    {
      description: "Reads the clips in bars and track names.",
      label: "Read the arrangement",
      query: { text: "Arrangement" },
    },
  ],
  id: "arrangement",
  name: "Arrangement",
  notes: [
    "An arrangement view: a Timeline over a Sequence of clips (one lane a track) and a Transport (the playhead, a click on the ruler, the loop on the ruler), and each track's mute and solo as parameters.",
    'The agent sees the Arrangement, the Transport and each "Mute Drums", "Solo Bass": it moves, trims, splits and adds clips in bars and track names, loops, plays and mutes, with or without the view.',
    "A clip's drag is one gesture: dragged on its title bar, trimmed by its handles, faded by its fade handles, dropped on another track's lane, or copied with Alt held; one commit, one step of undo.",
    "The markers are places to go: a press on one, or Space, Alt or Ctrl with an arrow for the previous and the next, M to put one where the position is; the agent has goTo, next and previous.",
    "Insert silence (Mod+I), and cut, copy, paste, duplicate and delete time (Mod+Shift+X, C, V, D, Delete), through every track: what follows moves with the time, the markers, the meter's changes and the loop too, and the arrangement grows or shrinks. Mod+X, C and V cut, copy and paste clips. One Clipboard, which the agent reads; the agent has Time.",
    "Undo, Redo and Revert the agent cover the clips, the markers, the meter, the loop, the tracks' heights and the switches; a time command is one step.",
  ],
};
