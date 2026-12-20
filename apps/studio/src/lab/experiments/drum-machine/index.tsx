import { beat, midi, pad, window } from "@audio-ui/icons/glyphs";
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
        "The pads, the grid, the pad's panel and the bar leave the page; the pads, the velocity, the pattern, its length and its swing, the pad chosen, its sound, the transport and the recording stay for the agent.",
      icon: window,
      key: "offscreen",
      label: "no view",
    },
    {
      description:
        "The MIDI devices that strike the pads, by their General MIDI notes: every one, or one alone, by its name once the browser lets the page reach them.",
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
        "The kit's sound to start from: the registry's (Studio), or each pad tighter, deeper or darker. One chosen loads every pad's Drum Synth and pan, one step of undo; the link keeps it.",
      icon: pad,
      key: "kit",
      label: "Kit",
      options: [
        { label: "Studio", value: "studio" },
        { label: "Tight", value: "tight" },
        { label: "Deep", value: "deep" },
        { label: "Lo-fi", value: "lo-fi" },
      ],
    },
    {
      description:
        "The beat to start from, its length with it: one chosen takes the pattern's place, one step of undo; the link keeps it.",
      icon: beat,
      key: "beat",
      label: "Beat",
      options: [
        { label: "Backbeat", value: "backbeat" },
        { label: "Four on the floor", value: "four-on-the-floor" },
        { label: "Breakbeat", value: "breakbeat" },
        { label: "Half time", value: "half-time" },
        { label: "Two bars", value: "two-bars" },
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
      description: "Hats on the offbeat sixteenths of beat one, in one edit.",
      label: "Add hats",
      settings: working,
      steps: [
        {
          action: "add",
          args: [
            [
              { at: "1.1.2", lane: "Closed Hat" },
              { at: "1.1.4", lane: "Closed Hat" },
            ],
          ],
          ref: "Pattern",
        },
      ],
    },
    {
      description:
        "Hats on the off-beat sixteenths of beat one, then swung: they play late, the others where they are.",
      label: "Swing the hats",
      settings: working,
      steps: [
        {
          action: "add",
          args: [
            [
              { at: "1.1.2", lane: "Closed Hat" },
              { at: "1.1.4", lane: "Closed Hat" },
            ],
          ],
          ref: "Pattern",
        },
        { action: "set", args: [60], ref: "Swing" },
      ],
    },
    {
      description:
        "The pattern two bars long, then the kick on the second's one: the transport loops both.",
      label: "Two bars",
      settings: working,
      steps: [
        { action: "set", args: [32], ref: "Length" },
        { action: "add", args: [{ at: "2.1", lane: "Kick" }], ref: "Pattern" },
      ],
    },
    {
      description:
        "Records the pads struck while the pattern plays, from where it is: each pass round the loop written to the steps nearest its hits.",
      label: "Record",
      settings: working,
      steps: [{ action: "record", ref: "Pattern recording" }],
    },
    {
      description:
        "Stops recording, the pass so far written; the pattern plays on. Refused when nothing records.",
      label: "Stop recording",
      settings: working,
      steps: [{ action: "stop", ref: "Pattern recording" }],
    },
    {
      description:
        "The Deep kit: every pad lower, longer and darker, one step of undo.",
      label: "Deep kit",
      settings: working,
      steps: [{ action: "set", args: ["Deep"], ref: "Kit" }],
    },
    {
      description:
        "Four on the floor in the pattern's place: the kick on every beat, the clap on two and four.",
      label: "Four on the floor",
      settings: working,
      steps: [{ action: "set", args: ["Four on the floor"], ref: "Beat" }],
    },
    {
      description: "The snare on four, softer: one step of undo.",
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
      description: "The kick on three leaves the pattern.",
      label: "Remove a kick",
      settings: working,
      steps: [
        {
          action: "remove",
          args: [{ at: "1.3", lane: "Kick" }],
          ref: "Pattern",
        },
      ],
    },
    {
      description: "The pattern round its bar, from its first step.",
      label: "Play the beat",
      settings: working,
      steps: [
        { action: "seek", args: ["1.1"], ref: "Transport" },
        { action: "play", ref: "Transport" },
      ],
    },
    {
      description: "Slower, then played: the tempo is the bar's.",
      label: "Play at 90 BPM",
      settings: working,
      steps: [
        { action: "tempo", args: [90], ref: "Transport" },
        { action: "play", ref: "Transport" },
      ],
    },
    {
      description: "Stops where it is: the hits not heard yet are taken back.",
      label: "Stop",
      settings: working,
      steps: [{ action: "stop", ref: "Transport" }],
    },
    {
      description:
        "The snare chosen, then its Drum Synth three semitones up: the next hit is higher.",
      label: "Tune the snare up",
      settings: working,
      steps: [
        { action: "set", args: ["Snare"], ref: "Chosen row" },
        { action: "set", args: [3], ref: "Tune" },
      ],
    },
    {
      description: "The closed hat chosen, then halfway to the left.",
      label: "Pan the hat left",
      settings: working,
      steps: [
        { action: "set", args: ["Closed Hat"], ref: "Chosen row" },
        { action: "set", args: [-0.5], ref: "Pan" },
      ],
    },
    {
      description: "The snare's velocities under its row.",
      label: "Choose the snare",
      settings: working,
      steps: [{ action: "set", args: ["Snare"], ref: "Chosen row" }],
    },
    {
      description: "Refused, with the rows there are.",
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
    {
      description: "Reads the pattern's steps, in bars and pad names.",
      label: "Read the pattern",
      query: { kind: "sequence" },
    },
    {
      description:
        "Reads the transport: playing or not, where, the loop and the tempo.",
      label: "Read the transport",
      query: { kind: "transport" },
    },
    {
      description:
        "Reads the sound of the pad chosen, group by group, as its panel shows it.",
      label: "Read the pad's sound",
      query: { kind: "device" },
    },
  ],
  fill: true,
  id: "drum-machine",
  name: "Drum machine",
  notes: [
    "The registry's kit of nine pads, three to a row: each a Drum Synth heard from the first strike, sitting where the kit puts it, the snare and the clap in a small room. A pad rings for its decay however long it is held, louder toward its top edge.",
    "The first strike waits 30 ms for the page's limiter, which starts fully reduced and would take 12 dB off it.",
    "The hats are a choke group: the closed hat cuts the open one short, and the open one the closed, whoever strikes them, the other's gain closing in 10 ms.",
    "The computer's keys strike the pads from three rows of three from Q, read by each key's place so every layout strikes the same pads, at the velocity set over the grid; each pad shows its letter and says it in its `aria-keyshortcuts`.",
    "The MIDI device is a setting: every device the page reaches, or one alone, by its name; a device strikes the pads by their General MIDI notes (36 the kick, 38 the snare, 42 the closed hat, 46 the open hat).",
    "Beside the pads, the pattern: a bar of sixteen steps, a row per pad, starting from a beat (the kick on one and three, the snare on two and four, the closed hat on every eighth). A press turns a step on or off, a stroke across the row paints the same, Space or Enter on a step does it from the keys, each step fainter the softer it plays.",
    "Under the row of the pad chosen, its velocities: a bar per step, set by a press, a drag or the arrows. A pad struck on the pads by a pointer or Enter is the one chosen, its edge drawn; the computer's keys, a MIDI device and the agent play the pads and choose none.",
    "Each change of the pattern is one step of undo: a press, a stroke across eight steps, a velocity dragged, a key, or a verb of the agent. Choosing a pad is none.",
    "Under the pads, the panel of the pad chosen: its Drum Synth's voice, tune, decay, tone and snap, then its pan and its volume, a knob each, the voice a detent per drum, and the pad's meter beside the volume, read after its pan. Each pad keeps its own sound; a change is heard on its next hit, the volume and the pan at once, and is one step of undo, a drag or an arrow each.",
    "The pads take what the panel leaves of the column: square while the bench has room, shorter with the console open, the longest name clear of its key's letter.",
    "Over the grid, the pattern's head: its length in a field, any number of steps from 1 to 64, with 16, 32, 48 and 64 at hand beside it, its swing, and the velocity the computer's keys strike at, which left the bar so the transport keeps its loop, its record button and its tempo at 1440x750 with the inspector open. The transport loops the pattern, its steps on one row, narrower the more there are; a length is one step of undo, shortening it takes the steps past its end away in the same step, and brings a playhead past the end back into it.",
    "Swing, from 0 % (straight) to 100 % (a third of a step late, as in a triplet), plays the off-beat sixteenths late and the others where they are; the grid draws each step on its own. The beat it starts from has none: Swing the hats adds some to hear it.",
    "The transport plays the pattern round its bars on the audio clock, in the bar: back to the start, play, record, the loop, the position and the tempo, what has no room folding into its ⋯. Space plays and stops over the page, L switches the loop, F9 records; a playhead marks the step playing.",
    "Each step sounds its pad at its velocity, told a little ahead of time so it is heard as the playhead reaches it, the speakers' delay taken off; the step a play begins on sounds at once, though making the page's audio on the first play takes a while. A change of the tempo or the loop goes on from what is told, so no step sounds twice; a stop or a seek takes back the hits not heard yet, a drum ringing now ringing on.",
    'The agent sees the Pads, the Velocity, the Pattern, its Length in steps and its Swing, the Chosen row (the pad whose sound and velocities are shown), the Kit and the Beat, the Transport, the Pattern recording (record, stop), the Pad level and the sound of the pad chosen (its panel, named for the pad, as "Snare, Drum Synth", then Voice, Tune, Decay, Tone, Snap, Volume and Pan): it strikes a pad by its name or its note, edits the pattern with `add`, `move`, `remove` and `set`, a step named by its id or by `{ lane: "Snare", at: "1.2" }`, chooses a pad by its name and sets its sound in the same call, and plays, stops, seeks and sets the tempo, with the views gone too; what it holds lights up.',
    "Record in the bar, F9 or the agent records the pads struck while the pattern plays (a pointer, the computer's keys, a MIDI device or the agent), from where it is: each hit marked on the step nearest it as it comes, in the recording colour, then written there at its velocity when the loop turns or the recording stops, one step of undo a pass; on a step already on, its velocity; one rounding up to the end comes round to the start. Each press counts, however soon it is let go; the pattern's own steps are not recorded.",
    "The settings choose the Kit (Studio, the registry's, then Tight, Deep and Lo-fi, each pad's sound moved the same way) and the Beat to start from (Backbeat, Four on the floor, Breakbeat, Half time, Two bars, its length with it); the agent chooses them too. One chosen is one step of undo with what it loads, and the link keeps both: the bench opens on them with nothing to undo.",
    "Tab goes through the bar, the pads (one stop, the arrows between them), the pad's panel (a stop a knob), the pattern's head, the grid (one stop, the arrows across its steps and rows) and the velocities under the chosen pad's row (one stop on the grid's step, the arrows across moving along them, up and down changing one).",
    "Right to left the panel, the bar and the head mirror; the grid's time still runs left to right and the pads keep the computer's keys' places, and the length's names read in their own direction.",
    "What the agent strikes is said to a screen reader, the pads struck together at once (Played Kick and Closed Hat.); what a person strikes is not, since it is seen and heard.",
    "A guard that cancels a strike, an edit or a change of a pad's sound fails the step: nothing sounds, lights up or changes.",
  ],
};
