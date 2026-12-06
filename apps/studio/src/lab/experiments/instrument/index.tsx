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
  confirm: "Plays and sets the synth",
  controls: [
    {
      description:
        "The panel, the keyboard and the bar leave the page; the keys and the controls stay.",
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
    {
      description:
        "In hertz, as its knob writes it: heard on the notes sounding.",
      label: "Open the filter to 2 kHz",
      settings: working,
      steps: [{ action: "set", args: ["2 kHz"], ref: "Cutoff" }],
    },
    {
      description: "In milliseconds: the next notes swell in.",
      label: "A slow attack",
      settings: working,
      steps: [{ action: "set", args: ["250 ms"], ref: "Attack" }],
    },
    {
      description: "The wider of the two, its switch with it.",
      label: "Chorus II",
      settings: working,
      steps: [{ action: "set", args: ["II"], ref: "Chorus" }],
    },
    {
      description: "Refused, with the unit the cutoff takes.",
      label: "A cutoff in milliseconds",
      settings: working,
      steps: [{ action: "set", args: ["3 ms"], ref: "Cutoff" }],
    },
    {
      description: "The same, with the panel gone: still heard.",
      label: "Open the filter, no view",
      settings: { offscreen: true },
      steps: [{ action: "set", args: ["2 kHz"], ref: "Cutoff" }],
    },
    {
      description: "Each group of the synth, with what its controls show.",
      label: "Read the panel",
      query: { kind: "device" },
    },
  ],
  fill: true,
  id: "instrument",
  name: "Instrument",
  notes: [
    "The poly synth played from four octaves of keys across the bench: a pointer, the computer's keys, a MIDI device and an agent strike the same trigger, and each note is heard.",
    "The row from A plays an octave, read by each key's place so every layout plays the same notes, its letters on the keys and in their `aria-keyshortcuts`; Z and X move the octave, C and V the velocity, by their place too.",
    "Hold keeps the notes let go sounding until it is let go, and a MIDI device's sustain pedal (CC 64) moves it.",
    "The synth's seventeen controls sit on a panel by its groups, each titled with its glyph, a knob each, the chorus's with a tick at each of its three detents: each change is heard as it moves, on the notes sounding, and a gesture is one step of undo.",
    "A control takes a value typed in the unit it shows (2 kHz, 250 ms, -12 dB), read back through its own scale.",
    "The agent sees the Keys, the Octave, the Velocity, Hold, the Poly Synth by group and each control by its name, and plays and sets them with the views gone too.",
    "A guard that cancels a strike or a change fails the step, and nothing sounds, lights up or moves.",
  ],
};
