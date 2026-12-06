import { lazy } from "react";
import { instrumentCode } from "@/lab/experiments/instrument/instrument.code";
import type { Experiment } from "@/lab/types";

const working = { offscreen: false };

export const instrument: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/instrument/instrument.bench");
    return { default: bench.InstrumentBench };
  }),
  browserNotes: [],
  code: instrumentCode,
  confirm: "Plays a note",
  controls: [
    {
      description: "The keyboard and its bar leave the page; the keys stay.",
      key: "offscreen",
      label: "no view",
    },
    {
      description:
        "The page's MIDI devices play the keys, their sustain pedal Hold. The browser asks for them first.",
      key: "midi",
      label: "MIDI devices",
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
      description: "The computer's keys play from C3, and the letters move.",
      label: "An octave down",
      settings: working,
      steps: [{ action: "set", args: [3], ref: "Octave" }],
    },
    {
      description: "The notes let go keep sounding, as with a sustain pedal.",
      label: "Hold on",
      settings: working,
      steps: [{ action: "set", args: [true], ref: "Hold" }],
    },
    {
      description: "Refused, with the range of the keys.",
      label: "A note it has no key for",
      settings: working,
      steps: [{ action: "playNote", args: ["C1"], ref: "Keys" }],
    },
    {
      description: "The same, with the keyboard gone: still heard.",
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
  fill: true,
  id: "instrument",
  name: "Instrument",
  notes: [
    "The poly synth played from four octaves of keys across the bench: a pointer, the computer's keys, a MIDI device and an agent strike the same trigger, and each note is heard.",
    "The row from A plays an octave, read by each key's place so every layout plays the same notes, its letters on the keys and in their `aria-keyshortcuts`; Z and X move the octave, C and V the velocity, by their place too.",
    "Hold keeps the notes let go sounding until it is let go, and a MIDI device's sustain pedal (CC 64) moves it.",
    "The agent sees the Keys, the Octave, the Velocity and Hold, and plays with the keyboard gone too.",
    "A guard that cancels a strike fails the step, and nothing sounds or lights up.",
  ],
};
