import { lazy } from "react";
import { drumMachineCode } from "@/lab/experiments/drum-machine/drum-machine.code";
import type { Experiment } from "@/lab/types";

const working = { offscreen: false };

export const drumMachine: Experiment = {
  Bench: lazy(async () => {
    const bench = await import(
      "@/lab/experiments/drum-machine/drum-machine.bench"
    );
    return { default: bench.DrumMachineBench };
  }),
  browserNotes: [],
  code: drumMachineCode,
  confirm: "Strikes the pads",
  controls: [
    {
      description:
        "The pads and the bar leave the page; the pads and the velocity stay for the agent.",
      key: "offscreen",
      label: "no view",
    },
    {
      description:
        "The MIDI devices that strike the pads, by their General MIDI notes: every one, or one alone, by its name once the browser lets the page reach them.",
      key: "midi",
      label: "MIDI device",
      options: [
        { label: "Off", value: "off" },
        { label: "Every device", value: "all" },
      ],
    },
  ],
  examples: [
    {
      description: "A pad by its name, how hard, and for how long it is held.",
      label: "Hit the snare",
      settings: working,
      steps: [{ action: "playNote", args: ["Snare", 1, 0.2], ref: "Pads" }],
    },
    {
      description: "A pad by its General MIDI note: 36 is the kick.",
      label: "Hit note 36",
      settings: working,
      steps: [{ action: "playNote", args: [36, 0.9, 0.2], ref: "Pads" }],
    },
    {
      description:
        "The open hat rings, then the closed hat cuts it short, as a hi-hat closing.",
      label: "Close the hat",
      settings: working,
      steps: [
        { action: "playNote", args: ["Open Hat", 1, 0.1], ref: "Pads" },
        { action: "playNote", args: ["Closed Hat", 1, 0.1], ref: "Pads" },
      ],
    },
    {
      description: "The computer's keys strike softer.",
      label: "Velocity 60",
      settings: working,
      steps: [{ action: "set", args: [60], ref: "Velocity" }],
    },
    {
      description: "Refused, with the pads there are.",
      label: "A pad it has not",
      settings: working,
      steps: [{ action: "playNote", args: ["Cowbell"], ref: "Pads" }],
    },
    {
      description: "The same, with the pads gone: still heard.",
      label: "Hit the snare, no view",
      settings: { offscreen: true },
      steps: [{ action: "playNote", args: ["Snare", 1, 0.2], ref: "Pads" }],
    },
    {
      description: "Lists the pads with their notes and what is held.",
      label: "Read the pads",
      query: { kind: "pads" },
    },
  ],
  fill: true,
  id: "drum-machine",
  name: "Drum machine",
  notes: [
    "The registry's kit of nine pads, three to a row: each a Drum Synth heard from the first strike, sitting where the kit puts it, the snare and the clap in a small room. A pad rings for its decay however long it is held, louder toward its top edge.",
    "The first strike waits 30 ms for the page's limiter, which starts fully reduced and would take 12 dB off it.",
    "The hats are a choke group: the closed hat cuts the open one short, and the open one the closed, whoever strikes them, the other's gain closing in 10 ms.",
    "The computer's keys strike the pads from three rows of three from Q, read by each key's place so every layout strikes the same pads, at the velocity set in the bar; each pad shows its letter and says it in its `aria-keyshortcuts`.",
    "The MIDI device is a setting: every device the page reaches, or one alone, by its name; a device strikes the pads by their General MIDI notes (36 the kick, 38 the snare, 42 the closed hat, 46 the open hat).",
    "The agent sees the Pads and the Velocity, and strikes a pad by its name or its note, with the views gone too; what it holds lights up.",
    "A guard that cancels a strike fails the step, and nothing sounds or lights up.",
  ],
};
