import {
  countIn,
  keyboard,
  latency,
  mic,
  noteKeys,
  window,
} from "@audio-ui/icons/glyphs";
import { lazy } from "react";
import { arrangementCode } from "@/lab/experiments/arrangement/arrangement.code";
import { clipSettings } from "@/lab/experiments/arrangement/arrangement.look";
import { RECORD_OFFSETS } from "@/lab/experiments/arrangement/arrangement.model";
import type { Experiment } from "@/lab/types";
import {
  KEYS_INSTRUMENT_CHOICES,
  KEYS_INSTRUMENTS,
} from "@/lib/keys-instrument";
import { COUNT_IN_BARS } from "@/lib/models/transport";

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
      icon: window,
      key: "offscreen",
      label: "no view",
    },
    {
      description:
        "What a recording takes in: a note on each beat made in code, or the microphone, which the browser asks for first.",
      icon: mic,
      key: "input",
      label: "input",
      options: [
        { label: "Sound made in code", value: "tone" },
        { label: "Microphone", value: "mic" },
      ],
    },
    {
      description:
        "Where a MIDI track's notes come from, recorded and heard while it is armed: an arpeggio made in code, a note on each beat as the transport plays, or the page's MIDI devices, which the browser asks for first.",
      icon: noteKeys,
      key: "notes",
      label: "notes",
      options: [
        { label: "Notes made in code", value: "code" },
        { label: "MIDI devices", value: "midi" },
      ],
    },
    {
      description:
        "How much earlier a take of sound is placed than its input's latency says, for what the input does not tell; later below 0. The agent's offset moves it.",
      icon: latency,
      key: "offset",
      label: "latency offset",
      options: RECORD_OFFSETS.map((ms) => ({
        label: `${ms} ms`,
        value: String(ms),
      })),
      slider: true,
    },
    {
      description:
        "How many bars a recording counts in, the count-in on: a choice here switches it on, and the agent's length moves it.",
      icon: countIn,
      key: "count",
      label: "count-in",
      options: COUNT_IN_BARS.map((bars) => ({
        label: bars === 1 ? "1 bar" : `${bars} bars`,
        value: String(bars),
      })),
    },
    {
      description:
        "What the keys' notes play through: an instrument of the registry, at its defaults, a voice for each note.",
      icon: keyboard,
      key: "instrument",
      label: "instrument",
      options: KEYS_INSTRUMENT_CHOICES.map((id) => ({
        label: KEYS_INSTRUMENTS[id].name,
        value: id,
      })),
    },
    ...clipSettings.controls,
  ],
  examples: [
    {
      description: "The groove a bar earlier, on the drums' track.",
      label: "Move a clip",
      settings: working,
      steps: [
        {
          action: "move",
          args: ["groove", { at: "2.1", lane: "Drums" }],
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
        { action: "mute", args: ["Drums", true], ref: "Tracks" },
        { action: "seek", args: ["3.1"], ref: "Transport" },
        { action: "play", ref: "Transport" },
      ],
    },
    {
      description:
        "A copy of the drums under them, with its clips, soloed alone.",
      label: "Duplicate a track",
      settings: working,
      steps: [
        { action: "duplicate", args: ["Drums"], ref: "Tracks" },
        { action: "solo", args: ["Drums 2", true], ref: "Tracks" },
      ],
    },
    {
      description:
        "The keys' three takes of their chords, under the track: the second is the one it plays.",
      label: "Show the takes",
      settings: working,
      steps: [{ action: "show", args: ["Keys"], ref: "Takes" }],
    },
    {
      description:
        "Bar 6 of the first take into the keys, over what was there, then the next take in its place.",
      label: "Comp a take",
      settings: working,
      steps: [
        { action: "show", args: ["Keys"], ref: "Takes" },
        { action: "comp", args: ["Keys, Take 1", "6.1", "7.1"], ref: "Takes" },
        {
          action: "select",
          args: ["6.1", "7.1", "Keys, Take 1"],
          ref: "Selection",
        },
        { action: "next", ref: "Takes" },
      ],
    },
    {
      description:
        "The bass's volume under it, then its pan from left to right through the verse, put in bars and in the parameter's own words, its line bent.",
      label: "Automate a track",
      settings: working,
      steps: [
        { action: "add", args: ["Volume", "Bass"], ref: "Automation" },
        { action: "add", args: ["Pan", "Bass"], ref: "Automation" },
        { action: "put", args: ["Bass, Pan", "3.1", -30], ref: "Automation" },
        { action: "put", args: ["Bass, Pan", "5.1", 30], ref: "Automation" },
        {
          action: "bend",
          args: [{ at: "3.1", lane: "Bass, Pan" }, 0.5],
          ref: "Automation",
        },
      ],
    },
    {
      description:
        "Copies the cutoff's rise through bar 5 and pastes it at bar 7, on its lane alone: the line kept on either side.",
      label: "Copy a stretch of automation",
      settings: working,
      steps: [
        {
          action: "select",
          args: ["5.1", "6.1", ["Keys, Cutoff"]],
          ref: "Selection",
        },
        { action: "copy", ref: "Automation" },
        { action: "place", args: ["7.1", "Keys, Cutoff"], ref: "Selection" },
        { action: "paste", ref: "Automation" },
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
      description:
        "Opens the clip view on the chords and adds a high C to their first bar: the clip gets its own copy of the notes, one step.",
      label: "Edit a clip's notes",
      settings: working,
      steps: [
        { action: "open", args: ["Chords"], ref: "Clip view" },
        {
          action: "add",
          args: [[{ at: "1.1", lane: "C6", length: "1/4" }]],
          ref: "Clip notes",
        },
      ],
    },
    {
      description:
        "Opens the clip view on the beat and has it start at bar 2 of its sound: the clip begins a bar later, its sound where it was, one step.",
      label: "Trim a clip in its sound",
      settings: working,
      steps: [
        { action: "open", args: ["Beat"], ref: "Clip view" },
        { action: "trim", args: ["2.1", null], ref: "Clip view" },
      ],
    },
    {
      description:
        "Opens the clip view on the beat, selects its second bar, in seconds of its sound, and fades it in over a second: audio.js's engine makes the fade in the clip's own copy of its sound, one step.",
      label: "Fade in a clip's sound",
      settings: working,
      steps: [
        { action: "open", args: ["Beat"], ref: "Clip view" },
        { action: "setSelection", args: [[2, 4]], ref: "Beat's sound" },
        { action: "fade", args: ["in", 1], ref: "Beat's sound" },
      ],
    },
    {
      description:
        "Arms the drums and records two bars from bar 9: a take of the input in a take lane of the drums, comped onto their lane, one step.",
      label: "Record a take",
      settings: working,
      steps: [
        { action: "arm", args: ["Drums", true], ref: "Tracks" },
        { action: "seek", args: ["9.1"], ref: "Transport" },
        { action: "record", ref: "Recording" },
      ],
    },
    {
      description:
        "Arms the keys and records the notes played into them from bar 9, as the notes setting says: an arpeggio made in code, a note a beat.",
      label: "Record notes",
      settings: working,
      steps: [
        { action: "arm", args: ["Keys", true], ref: "Tracks" },
        { action: "seek", args: ["9.1"], ref: "Transport" },
        { action: "record", ref: "Recording" },
      ],
    },
    {
      description:
        "Two bars of count-in, then the drums armed and recorded from bar 9: the transport waits, its position counting the beats left, and plays and records when the count ends.",
      label: "Record after a count-in",
      settings: working,
      steps: [
        { action: "countIn", args: [2], ref: "Transport" },
        { action: "arm", args: ["Drums", true], ref: "Tracks" },
        { action: "seek", args: ["9.1"], ref: "Transport" },
        { action: "record", ref: "Recording" },
      ],
    },
    {
      description:
        "Takes placed 10 ms earlier than the input's latency says, then the drums recorded from bar 9: the agent reads the input's latency and the offset.",
      label: "Offset the latency",
      settings: working,
      steps: [
        { action: "offset", args: [10], ref: "Recording" },
        { action: "arm", args: ["Drums", true], ref: "Tracks" },
        { action: "seek", args: ["9.1"], ref: "Transport" },
        { action: "record", ref: "Recording" },
      ],
    },
    {
      description:
        "The keys' cutoff played by hand at 1 kHz in place of its line, read as held, then its line given back.",
      label: "Play a lane by hand",
      settings: working,
      steps: [
        { action: "show", args: ["Keys"], ref: "Automation" },
        { action: "touch", args: ["Keys, Cutoff", "1 kHz"], ref: "Automation" },
        { action: "release", args: ["Keys, Cutoff"], ref: "Automation" },
        { action: "reenable", args: ["Keys, Cutoff"], ref: "Automation" },
      ],
    },
    {
      description:
        "The automation arm on and the drums recorded from bar 3 with the drums' volume held at -12 dB: its line written where the transport goes until the recording stops, then played by hand until its line is given back.",
      label: "Write automation",
      settings: working,
      steps: [
        { action: "automationArm", args: [true], ref: "Transport" },
        { action: "arm", args: ["Drums", true], ref: "Tracks" },
        { action: "seek", args: ["3.1"], ref: "Transport" },
        { action: "record", ref: "Recording" },
        {
          action: "touch",
          args: ["Drums, Volume", "-12 dB"],
          ref: "Automation",
        },
      ],
    },
    {
      description:
        "The chords two bars earlier: the keys' cutoff over their length goes with them, the line kept at the edges of where they were, one step of undo with the move.",
      label: "Move a clip with its automation",
      settings: working,
      steps: [
        {
          action: "move",
          args: ["chords", { at: "3.1" }],
          ref: "Arrangement",
        },
      ],
    },
    {
      description:
        "The automation locked, then the chords two bars earlier: the cutoff stays where it is.",
      label: "Lock the automation",
      settings: working,
      steps: [
        { action: "lock", args: [true], ref: "Automation" },
        {
          action: "move",
          args: ["chords", { at: "3.1" }],
          ref: "Arrangement",
        },
      ],
    },
    {
      description:
        "Stops recording: the take so far is written, the transport plays on.",
      label: "Stop recording",
      settings: working,
      steps: [{ action: "stop", ref: "Recording" }],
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
    "An arrangement view: a Timeline over a Sequence of clips (one lane a track), a Transport (the playhead, a click on the ruler, the loop on the ruler) and the Tracks, which hold each track's name, colour, height, fold, mute, solo and arm.",
    "The agent sees the Arrangement, the Transport, the Tracks and their Takes: it moves, trims, splits and adds clips in bars and track names, adds, duplicates, renames, moves, colours and deletes tracks, shows and comps their take lanes, loops, plays and mutes, with or without the view.",
    "A track's header: a press selects its track, Shift every track to it and Cmd or Ctrl that one too, and takes the keys (F2 renames, 0 mutes, S solos, C arms, U folds, Mod+D duplicates, Delete deletes, Up and Down go to the track beside, Left and Right fold and unfold); a double-click on its name renames it, and a right-click opens its menu. Solo and arm keep a track alone, Cmd or Ctrl adding one; Alt with a fold folds or unfolds them all, Alt+U unfolds them.",
    "A track's height: its lower edge dragged, the tracks selected with it, every track with Alt; Alt with plus and minus for the tracks selected; H fits them all in the height there is, and again gives their heights back. A track with no height of its own shares the room.",
    "A track's place: its header dragged by anywhere but its buttons, the tracks selected with it, Escape to put them back; Mod+Up and Mod+Down over a header, or its menu, for one place. A clip dropped under the last track makes one, and several clips as many as they need, one step with the clips.",
    "A clip with no colour of its own wears its track's, and the clips of a track that is not heard are dim. Under the last track the grid goes on: a press there is on that track, and a right-click beside it, in the headers' column, inserts an audio or a MIDI track at the end; so does Add track, the corner under the headers. A clip held passes over the tracks of the other kind, and let go under the last track it makes one of its kind.",
    "Take lanes: the keys have three takes of their chords, which the button by its name, Mod+Alt+U or its menu shows, and Shift+Alt+T inserts one. A time selection or clips on a take and Enter put them into the track over what is there, Mod with Up and Down the take before or after; what the track plays from each is drawn in its colour. In the draw mode (B), a drag on a take lane comps it into the track on release, and a press on one of its clips comps that clip whole. The headphones of a take lane, or T on it, audition it: the track plays that take alone in place of its lane, whose clips go dim, until pressed again. On a take lane's name: F2, Delete, Mod+D, Mod with Up and Down, Left back to the track, and a menu on a right-click.",
    "Automation: a lane per parameter under its track, Volume and Pan on every track, the keys' Cutoff and the drums' Room switch their own. The agent shows and hides them, adds a lane, gives it another parameter, and puts, moves, bends and takes off points in bars and in each parameter's unit (\"2 kHz\", \"-6 dB\", -30 for a pan to the left, \"on\"); it reads each lane's points and its value at the position, and the lane and the point the keys are on (`editing`), which `edit` names. The value in a lane's header is a control: dragged up and down, or moved with the arrows, it plays its value by hand in place of the line, which goes grey until the button beside it, or the lane's menu, gives it back; while the transport records with the automation arm on (its button beside the metronome, Shift+A), it writes the line where the transport goes while held, and the line is what it was after it. The agent has touch, release and reenable, and reads what is held. A clip moved takes its track's points over its length with it, to the same parameter's lane on another track, one step with the move; the padlock beside the grid, Mod+Shift+L or the agent's lock keeps them where they are.",
    "The clip view, under the arrangement: a press on a clip, not a drag, opens it on that clip; a double-click on the clip's body, or Enter on it, gives it the keys too; its bar opens and closes it, and while open it shows the clip selected. A MIDI clip's notes are edited there in a piano roll, drawn on the clip while a drag goes on, and written to the clip's own copy of its source, one step. An audio clip's sound is edited there as the transport's is, with every tool but the markers and the take: selection, cuts and pastes, silence, fades, gain and the gain line, cues, zoom, the wave, spectrogram and notes views, and the marks of an agent's edit. audio.js's engine makes each edit over the sound as it was first, with every edit so far, written to the clip's own copy of its source with its edges on the same moments of the sound, one step; an edit is heard while it is made and a press scrubs. The transport's playhead is in it (a press there seeks), and the stretch the clip plays, whose edges, dragged or moved with the arrows a sixteenth and Page Up and Down a bar, trim the clip with its sound in place, one step. Escape with no note selected gives the keys back to the clip. The agent opens, closes and trims it in bars of the source (Clip view), edits the notes (Clip notes), and edits the sound through its waveform (Beat's sound, for the beat), as the transport's.",
    "Recording: the record button in the transport bar, or F9 anywhere but in a field, records the input (a sound made in code or the microphone, the input setting) into the armed audio tracks and the notes played (an arpeggio made in code or the MIDI devices, the notes setting) into the armed MIDI tracks, from the position, or from the loop's start with punch in, to the loop's end with punch out. The take is drawn over each armed lane as it comes, its sound or its notes; each pass, its end or a turn of the loop, is a take in a take lane of each track, comped onto its lane, one step of undo. An armed MIDI track plays the notes coming in on its instrument, recording or not. The agent records and stops, and reads what is armed, the take and the notes (Recording).",
    "Heard as the transport plays, the same in every framework: the drums and the bass through the clip player, their fades, reversed clips and joined clips as drawn, the keys' notes on an instrument of the registry (the instrument setting), each track through its volume, pan, mute and solo, the keys' cutoff and the drums' room as automated, all at the main volume (beside the tempo); the metronome switch clicks each beat, the first of a bar higher. The page's audio starts on the first play.",
    "A clip's drag is one gesture: dragged on its title bar, trimmed by its handles, faded by its fade handles, dropped on another track's lane, or copied with Alt held; one commit, one step of undo.",
    "The transport's keys answer anywhere in the page, the same in every framework: Space plays and pauses, Home goes to the start and End to the arrangement's end, F9 records, L switches the loop, N the metronome, Shift+N the count-in and Shift+A the automation arm; the bar's hints say them. A field keeps its keys, a slider its Home and End, and a button its Space when the keys brought the focus there, not when the pointer pressed it. The agent plays, stops, seeks, loops and switches the metronome (Transport).",
    "The markers are places to go: a press on one, or Space, Alt or Ctrl with an arrow for the previous and the next, M to put one where the position is; the agent has goTo, next and previous.",
    "Insert silence (Mod+I), and cut, copy, paste, duplicate and delete time (Mod+Shift+X, C, V, D, Delete), through every track: what follows moves with the time, the markers, the meter's changes and the loop too, and the arrangement grows or shrinks. Mod+X, C and V cut, copy and paste clips. One Clipboard, which the agent reads; the agent has Time.",
    "Undo, Redo and Revert the agent cover the clips, the markers, the meter, the loop and the tracks, their heights too; a time command, or a track deleted with its clips, is one step.",
  ],
};
