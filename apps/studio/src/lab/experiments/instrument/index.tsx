import { faders, midi, window } from "@audio-ui/icons/glyphs";
import { lazy } from "react";
import { instrumentCode } from "@/lab/experiments/instrument/instrument.code";
import type { Experiment } from "@/lab/types";
import { INIT_PRESET } from "@/lib/models/device/presets";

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
      icon: window,
      key: "offscreen",
      label: "no view",
    },
    {
      description:
        "The MIDI devices that play the keys, their sustain pedal Hold: every one, or one alone, by its name once the browser lets the page reach them.",
      icon: midi,
      key: "midi",
      label: "MIDI device",
      options: [
        { label: "Off", value: "off" },
        { label: "Every device", value: "all" },
      ],
    },
    {
      description:
        "The instrument's sound: Init, its defaults, or one of its presets, the instrument chosen in the bar's. One loaded is a step of undo, and the bar stars it once a control moves.",
      icon: faders,
      key: "preset",
      label: "preset",
      options: [{ label: INIT_PRESET, value: INIT_PRESET }],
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
      description:
        "By its name: the bar and the panel change, the notes held go on sounding on it, and the settings list its presets.",
      label: "Play the organ",
      settings: working,
      steps: [{ action: "set", args: ["Organ"], ref: "Instrument" }],
    },
    {
      description:
        "A step after the instrument chosen reaches its controls: the 4' drawbar's fader goes up.",
      label: "Pull the 4' drawbar",
      settings: working,
      steps: [
        { action: "set", args: ["Organ"], ref: "Instrument" },
        { action: "set", args: [6], ref: "Drawbar 4'" },
      ],
    },
    {
      description: "Refused, with the instruments there are.",
      label: "An instrument it has not",
      settings: working,
      steps: [{ action: "set", args: ["Harp"], ref: "Instrument" }],
    },
    {
      description: "Lists the keys with their range and what is held.",
      label: "Read the keys",
      query: { kind: "keys" },
    },
    {
      description:
        "In hertz, as the pad writes it: its thumb and the curve's peak move, heard on the notes sounding.",
      label: "Open the filter to 2 kHz",
      settings: working,
      steps: [
        { action: "set", args: ["Poly Synth"], ref: "Instrument" },
        { action: "set", args: ["2 kHz"], ref: "Cutoff" },
      ],
    },
    {
      description:
        "Each in its unit: the thumb goes to 4 kHz and the curve's peak up to 7 dB.",
      label: "A ringing filter",
      settings: working,
      steps: [
        { action: "set", args: ["Poly Synth"], ref: "Instrument" },
        { action: "set", args: ["4 kHz"], ref: "Cutoff" },
        { action: "set", args: ["7 dB"], ref: "Resonance" },
      ],
    },
    {
      description: "In milliseconds: the next notes swell in.",
      label: "A slow attack",
      settings: working,
      steps: [
        { action: "set", args: ["Poly Synth"], ref: "Instrument" },
        { action: "set", args: ["250 ms"], ref: "Attack" },
      ],
    },
    {
      description:
        "In seconds: the release's handle moves left, the release as wide as it lasts.",
      label: "A long release",
      settings: working,
      steps: [
        { action: "set", args: ["Poly Synth"], ref: "Instrument" },
        { action: "set", args: ["3 s"], ref: "Release" },
      ],
    },
    {
      description:
        "In dB: the knob turns down, and the meter with it on the notes sounding.",
      label: "Turn the volume down",
      settings: working,
      steps: [{ action: "set", args: ["-20 dB"], ref: "Volume" }],
    },
    {
      description:
        "Each channel's level and peak in dB, and the channels that clipped in the last 3 s.",
      label: "Read the output level",
      query: { text: "Output level" },
    },
    {
      description: "Refused: a level is read, never set.",
      label: "Set the output level",
      settings: working,
      steps: [{ action: "set", args: [-6], ref: "Output level" }],
    },
    {
      description: "The wider of the two, its switch with it.",
      label: "Chorus II",
      settings: working,
      steps: [
        { action: "set", args: ["Poly Synth"], ref: "Instrument" },
        { action: "set", args: ["II"], ref: "Chorus" },
      ],
    },
    {
      description: "Refused, with the unit the cutoff takes.",
      label: "A cutoff in milliseconds",
      settings: working,
      steps: [
        { action: "set", args: ["Poly Synth"], ref: "Instrument" },
        { action: "set", args: ["3 ms"], ref: "Cutoff" },
      ],
    },
    {
      description: "The same, with the panel gone: still heard.",
      label: "Open the filter, no view",
      settings: { offscreen: true },
      steps: [
        { action: "set", args: ["Poly Synth"], ref: "Instrument" },
        { action: "set", args: ["2 kHz"], ref: "Cutoff" },
      ],
    },
    {
      description: "Each group of the synth, with what its controls show.",
      label: "Read the panel",
      query: { kind: "device" },
    },
    {
      description:
        "Every control to its sound, one step of undo, and the settings show it.",
      label: "Load Brass",
      settings: working,
      steps: [
        { action: "set", args: ["Poly Synth"], ref: "Instrument" },
        { action: "load", args: ["Brass"], ref: "Presets" },
      ],
    },
    {
      description: "Refused, with the names of the presets there are.",
      label: "A preset it has not",
      settings: working,
      steps: [
        { action: "set", args: ["Poly Synth"], ref: "Instrument" },
        { action: "load", args: ["Choir"], ref: "Presets" },
      ],
    },
    {
      description:
        "The preset loaded, whether a control moved since, and the others.",
      label: "Read the presets",
      query: { kind: "presets" },
    },
  ],
  fill: true,
  id: "instrument",
  name: "Instrument",
  notes: [
    "The instrument chosen played from four octaves of keys across the bench: a pointer, the computer's keys, a MIDI device and an agent strike the same trigger, and each note is heard.",
    "The instrument is chosen by its name in the bar, a menu of the studio's five: the poly synth, the electric piano, the organ, the string machine and the tape keys. Each has its own panel, drawn from its description, its own presets and its own undo; the keys, the octave, the velocity and Hold stay, and the notes sounding go on at once on the one chosen, the one before fading out in 30 ms. One chosen again sounds as it was left, and the link keeps the one playing.",
    "The organ's nine drawbars are faders, from 0 to 8 in whole steps, before its groups; its percussion is a toggle on a button, its rotary a knob of three detents at the head of the output, as the poly synth's chorus; the tape keys' track heads their tape's controls.",
    "The row from A plays an octave, read by each key's place so every layout plays the same notes, its letters on the keys and in their `aria-keyshortcuts`; Z and X move the octave, C and V the velocity, by their place too.",
    "Hold keeps the notes let go sounding until it is let go, and a MIDI device's sustain pedal (CC 64) moves it.",
    "The MIDI device is a setting: every device the page reaches, or one alone, by its name, the others switched off, those plugged later too; the names come once the browser lets the page reach them, and the one chosen stays listed while it is not connected.",
    "The poly synth's seventeen controls sit on a panel by its groups, each titled with its glyph, a knob each but the filter's two, the chorus's with a tick at each of its three detents: each change is heard as it moves, on the notes sounding, and a gesture is one step of undo.",
    "The cutoff and the resonance share a pad over the filter's response, in place of their knobs: the cutoff across on its log scale, 40 Hz to 12 kHz, the resonance up, above 0 dB. A drag is one gesture of both and one step of undo, an arrow one step of either, and the curve's peak sits under the thumb, at the cutoff and as high as the resonance, whoever moves them.",
    "The attack, the decay, the sustain and the release are drawn before their knobs, on the curves the engine plays: a handle at the attack's peak, one at the decay's end, one at the release's start, the ends fixed. Each time is as wide as it lasts on one log scale, 3 ms to 5 s, so a 3 ms attack and a 5 s release both show, the release ending at the right edge. A drag sets its point's stages in one gesture and one step of undo, the attack's peak taking the points after it along; an arrow moves a point, Home, End and the pages go from one handle to another, and a knob turned or the agent moves the points.",
    "The output is metered beside the volume's knob, as the synth puts it out, before the page's bus: each channel's loudest sample, rising with it at once and falling 20 dB in 1.7 s, its peak held 1.5 s, a level from 6 dB under full scale warning, and a sample at full scale lighting the channel's clip for 3 s. An analyser per channel measures it every animation frame, and the meter draws it from a source, never a render.",
    "A control takes a value typed in the unit it shows (2 kHz, 250 ms, -12 dB), read back through its own scale.",
    "The preset is a setting: Init or one of the instrument's, each control to its sound in one step of undo, which puts the name back with them; the bar writes its name under the instrument's, a star after it once a control moves, which a screen reader reads as edited, none once it is back. One the agent loads, or an undo puts back, is chosen in the settings in turn.",
    "The agent sees the Instrument, the Keys, the Octave, the Velocity, Hold, the Output level, and the instrument playing by group, each of its controls by its name and its Presets, and chooses, plays, sets, loads and reads them with the views gone too; a step after another instrument is chosen reaches that one's controls.",
    "A guard that cancels a strike or a change fails the step, and nothing sounds, lights up or moves.",
  ],
};
