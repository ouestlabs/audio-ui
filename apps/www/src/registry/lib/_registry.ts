import type { RegistryItem } from "shadcn/schema";
import { libItem, libModuleItems, movedItem, UI_SDK } from "../bases/items";

const items: RegistryItem[] = [
  libItem("web-audio", {
    categories: ["lib", "audio", "web-audio"],
    description: "Web Audio Lib",
  }),
  libItem("master-bus", {
    categories: ["lib", "audio", "web-audio"],
    dependencies: [],
    description:
      "A master output bus on a context: a gain for the volume, then a safety limiter, then the destination. Every source connects to its input, so one control governs the level and a loud mix cannot clip the output.",
  }),
  movedItem("device-engine", "device"),
  movedItem("audio-worklet", "worklet"),
  movedItem("audio-decode", "files"),
  movedItem("audio-encode", "files"),
  movedItem("loudness", "analysis"),
  libItem("audio-export", {
    categories: ["lib", "audio"],
    dependencies: [],
    description:
      "Exporting rendered sound to a file: the settings an export picks (format, bit depth or bitrate, a level left as it is, brought to its peak or to a loudness target) and exportSound, which measures, normalizes and encodes, saying how far it is",
    registryDependencies: [],
  }),
  movedItem("device-measure", "device"),
  libItem("manifest-worklet", {
    categories: ["lib", "audio", "device", "web-audio"],
    description:
      "The source of an AudioWorklet processor that plays one of several audio.js manifests (the audio.js of an @audio/* package): the model sent by message, a parameter it reads as it plays changed at once, a model made again for one it is made with, warmed on the last 100 ms and faded in, its state brought back to rest on silence, and a meter of the gain it takes off.",
  }),
  libItem("oversampling", {
    categories: ["lib", "audio", "device", "web-audio"],
    description:
      "What a waveshaper that oversamples costs in time, and a delay that holds a dry path back by it, so a distortion mixed with its dry sound does not comb. Measured in Chrome.",
  }),
  libItem("synced-rate", {
    categories: ["lib", "audio", "device"],
    dependencies: [],
    description:
      "The rate of an oscillator that is either free, in hertz, or synced: one cycle per note value of the host's tempo. The two parameters a device adds for it, and the function that reads the rate.",
  }),
  libItem("demo-sound", {
    categories: ["lib", "audio", "device", "web-audio"],
    dependencies: [],
    description:
      "The sounds the previews play, by name: Boom bap and Drone, with the kick that goes with the first. Drawn once in code and looped as a buffer, no samples.",
    registryDependencies: ["@audio-ui/drum-synthesis"],
  }),
  libItem("drum-kit", {
    categories: ["lib", "audio"],
    description:
      "A drum kit to start a drum rack from: a pad per drum on the General MIDI notes, each a Drum Synth at the head of its chain, the snare and the clap in a small room, the hats in one choke group.",
    registryDependencies: [
      "@audio-ui/drum-synth-device",
      "@audio-ui/reverb-device",
    ],
  }),
  libItem("drum-machine", {
    categories: ["lib", "audio", "pad", "sequencer"],
    description:
      "A drum machine as a screen plays and sets it: its rows, the chains of a drum rack on a track of its own, nine to start, struck as pads, the velocity of the computer's keys, patterns of one to sixty-four steps, one shown and played at a time, with their swing, each row looping at a length of its own when it has one, the row chosen and its controls, the kits and the beats to start from, a transport looping the pattern and a recording of the pads into it, each change a step of its undo",
    registryDependencies: [
      "@audio-ui/drum-kit",
      "@audio-ui/drum-synth-device",
      "@audio-ui/reverb-device",
    ],
  }),
  libItem("drum-machine-sound", {
    categories: ["lib", "audio", "pad", "sequencer"],
    description:
      "What a drum machine's kit is heard through: a drum rack's engine over a master bus, each pad's chain built as it is first played, the hats choking each other, each pad's sound following its controls, the pattern played on the audio clock as the transport goes, and the pad chosen metered",
    registryDependencies: [
      "@audio-ui/drum-machine",
      "@audio-ui/drum-rack",
      "@audio-ui/drum-synth-device",
      "@audio-ui/drum-synth-engine",
      "@audio-ui/master-bus",
      "@audio-ui/rack",
      "@audio-ui/reverb-device",
      "@audio-ui/reverb-engine",
    ],
  }),
  libItem("audio-editor", {
    categories: ["lib", "audio", "audio-editor", "waveform"],
    description:
      "An audio editor's model, with no sound: each edit a waveform asks as its step of audio.js's script (gain, fades, cuts, moves into another track, lengths, pitch, warps, spectral edits, pastes and takes), named by what it did; the markers as its mark() steps, each told by its step where audio.js placed it, and the cues put by hand, a model the script's history tracks beside it; the marks over the sound of what an edit or a step does, the steps read back (their stretch, the gain line they draw, the cues a warp moved, the channels they flip), the loop, and its settings as parameters; and audio.js's list of edits, by kind with the values each is pressed with and where a drag puts them along their range, its recipes, and the model an agent makes them through",
  }),
  libItem("audio-editor-sound", {
    categories: ["lib", "audio", "audio-editor", "waveform"],
    description:
      "What an audio editor is heard through: its script, a document each edit asked, each marker put and each sound opened is written into as one step of its history, made by audio.js and played on the page's context as it changes, one sound or several, a const each, a row each (a stretch carried into another or a new one, an edit through several written into each), every file opened, recorded or pasted kept by name for the session, takes of one place side by side, the last heard; a held caret heard by a scrub voice, an edit heard as it is made, takes from the microphone, the sound before its edits at their loudness, the cues, pauses and notes found in what it made, and how it reads, at once from what audio.js measured as it made it; several sounds, a tab each, as a code editor holds files, kept between visits, a stretch copied in one pasted into another, closed tabs opened again",
    files: [
      "lib/editing/audio-editor-sound.ts",
      "lib/editing/audio-editor-tabs.ts",
    ],
    registryDependencies: [
      "@audio-ui/audio-editor",
      "@audio-ui/script-document",
    ],
  }),
  libItem("script-document", {
    categories: ["lib", "audio", "audio-editor"],
    description:
      "A script of audio.js as an editor's document: its text is all there is of a sound's edits. It reads the text with the engine's reader, which runs nothing, and every change rewrites it: a call added at the end of the chain edited, an argument set in place, a step taken away, turned off and on (its call commented out where it stands), moved or grouped under a name. Each is a step of its history, named by what it did, with what was selected on the page around it; typing until it pauses is one step, a gesture's changes one step, and an agent makes each change by its action",
  }),
  libItem("script-editor", {
    categories: ["lib", "audio", "audio-editor", "code"],
    dependencies: [
      "@codemirror/autocomplete",
      "@codemirror/commands",
      "@codemirror/lang-javascript",
      "@codemirror/language",
      "@codemirror/lint",
      "@codemirror/state",
      "@codemirror/view",
      "@lezer/highlight",
    ],
    description:
      "A script's code to type in, CodeMirror's, its text a script document's: each key typed is the document's, one step until typing pauses, and a change made elsewhere writes the text again in place, the caret kept where its line is untouched. Undo and redo step through the document's history, Escape gives the keys back; a dot offers the calls by section, each put in with its parentheses, and audio('…') the files the editor holds; what is wrong is marked where it stands. Drawn with the classes of TanStack Highlight's text, with no font, padding or frame of its own, it takes that text's place without anything moving",
    registryDependencies: ["@audio-ui/script-document"],
  }),
  libItem("clip-editor", {
    categories: ["lib", "audio", "audio-editor", "waveform", "timeline"],
    description:
      "What edits the sound of an audio clip shown in an arrangement's clip view, as an audio editor edits its sound: each edit a waveform asks made by audio.js over the clip's first sound with every edit so far, and written to the clip's own copy of its source with its edges on the same moments, one step of the arrangement's undo; the cues put by hand, the marks of an edit, the stretch heard while one is made and the moment held, and the props a waveform takes from it",
    registryDependencies: [
      "@audio-ui/audio-editor",
      "@audio-ui/audio-editor-sound",
    ],
  }),
  libItem("demo-arrangement", {
    categories: ["lib", "audio"],
    dependencies: [],
    description:
      "What an arrangement's demo clips play, eight bars at 120 BPM made in code with no file to fetch: a drum beat and a bass groove as sounds, and three passes at four chords as notes, the third begun a bar late. What the timeline's demo opens.",
  }),
  libItem("demo-samples", {
    categories: ["lib", "audio"],
    dependencies: [],
    description:
      "audio.js's own samples, a chime and a handpan, synthesized as its editor makes them: a few seconds of sparse strikes in a hall, stereo at 44.1 kHz, with no file to fetch. What the audio editor's demo opens.",
  }),
  libItem("undo-history", {
    categories: ["lib", "audio", "timeline"],
    description:
      "Undo and redo as a value: a pure history of any document, with bursts (a drag is one entry), redo that drops on a new change, and a depth limit",
  }),
  movedItem("midi-file", "files"),
  movedItem("musicxml-file", "files"),
  libItem("rack", {
    categories: ["lib", "audio"],
    dependencies: [],
    description:
      "Racks: devices in parallel chains, each with its volume, pan, switch and solo, lined up on the slowest and summed, and eight macros that turn parameters of the devices inside over a stretch of their travel; the engine that plays one on a track's chain.",
  }),
  libItem("device-signal", {
    categories: ["lib", "audio", "device", "web-audio"],
    dependencies: [],
    description:
      "The live signal of a device, from its engine, as its face shows it: what goes in and comes out (levels, activity, a scope, a spectrum, a history, the stereo samples) and what the device declares in signals (its gain reduction, its modulator and wet taps). Analysers go on a point only while something watches it, one frame loop reads every signal on the page, and a signal follows the engine a host makes again.",
  }),
  libItem("drum-rack", {
    categories: ["lib", "audio"],
    dependencies: [],
    description:
      "Drum racks: an instrument whose chains are pads, each answering a note with the instrument at its head, such as a Drum Synth, or else a voice of the drum synthesis or a recording, into its own devices, a pad of a choke group cutting the others short; the engine that plays one on a MIDI track, each pad's chain built as it is first played.",
    registryDependencies: [
      "@audio-ui/drum-synthesis",
      "@audio-ui/instrument-rack",
      "@audio-ui/rack",
      "@audio-ui/voice-pool",
    ],
  }),
  libItem("polyphony", {
    categories: ["lib", "audio", "synth"],
    dependencies: [],
    description:
      "Chords on an instrument whose engine plays one voice: a note takes the voice that holds it, else a free one, else the one held longest, whose note is let go first. No sound and no engine of its own: it plays the engines it is given.",
  }),
  libItem("voice-pool", {
    categories: ["lib", "audio"],
    dependencies: [],
    description:
      "Note players: what a MIDI track plays through, all taking notes the same way, and the voice pool that plays an instrument of the library with a voice for each note it holds, the oldest given up first.",
    registryDependencies: ["@audio-ui/polyphony", "@audio-ui/rack"],
  }),
  libItem("instrument-rack", {
    categories: ["lib", "audio"],
    dependencies: [],
    description:
      "Instrument racks: an instrument whose chains each start with an instrument of the library, then effects, all played by every note in layers and summed as a rack with its macros; the engine that plays one on a MIDI track.",
    registryDependencies: ["@audio-ui/rack", "@audio-ui/voice-pool"],
  }),
  libItem("recording", {
    categories: ["lib", "audio", "timeline"],
    dependencies: [],
    description:
      "An input recorder on an AudioWorklet that keeps each block of what comes in with its frame on the audio clock: what a take is cut from, the latency taken off.",
    files: ["lib/input/input-recorder.ts"],
  }),
  libItem("clip-player", {
    categories: ["lib", "audio", "timeline"],
    dependencies: [],
    description:
      "A track's player of audio clips on an AudioWorklet: its recordings to the frame on the audio clock, with gain, fades, loops, reverse and warp, in a running or an offline context",
    registryDependencies: [],
  }),
  libItem("arrangement-player", {
    categories: ["lib", "audio", "timeline"],
    description:
      "Plays an arrangement's models as the transport goes: each audio track's clips through the clip player, each MIDI track's notes on the instrument at the head of its chain (a drum rack, an instrument rack, an instrument of the library) or else an instrument of the registry, every track through its devices and racks, low-pass, gain, pan and room as its automation, mute and solo say, its sends into the return tracks and a group's tracks into the group, the metronome and the count-in, into one output with a limiter; keys and an input played live on the tracks; each track's levels measured on request",
    registryDependencies: [
      "@audio-ui/clip-player",
      "@audio-ui/device-library",
      "@audio-ui/drum-rack",
      "@audio-ui/drum-synth-device",
      "@audio-ui/drum-synthesis",
      "@audio-ui/instrument-rack",
      "@audio-ui/keys-instrument",
      "@audio-ui/master-bus",
      "@audio-ui/rack",
      "@audio-ui/voice-pool",
    ],
  }),
  libItem("arrangement-session", {
    categories: ["lib", "audio", "timeline"],
    description:
      "An arrangement's models made together from its data: the clips and what they play, the tracks with their takes and automation, the markers, the meter, the transport and its loop, the selection, the view, the clip view with what edits its sound, and the recording, every edit of them one step of one history; the data read back as it stands, and what the session does while it is shown, the page's agent reaching every model",
    registryDependencies: ["@audio-ui/clip-editor"],
  }),
  libItem("keys-instrument", {
    categories: ["lib", "audio", "device", "piano"],
    description:
      "Plays notes on an instrument of the registry that holds chords (electric piano, organ, poly synth, string machine, tape keys), a voice each, at times of the audio clock",
    registryDependencies: [
      "@audio-ui/electric-piano-device",
      "@audio-ui/electric-piano-engine",
      "@audio-ui/organ-device",
      "@audio-ui/organ-engine",
      "@audio-ui/poly-synth-device",
      "@audio-ui/poly-synth-engine",
      "@audio-ui/string-machine-device",
      "@audio-ui/string-machine-engine",
      "@audio-ui/tape-keys-device",
      "@audio-ui/tape-keys-engine",
      "@audio-ui/polyphony",
    ],
  }),
  libItem("instrument-controls", {
    categories: ["lib", "audio", "device", "piano"],
    dependencies: ["@audio-ui/icons"],
    description:
      "One of the five instruments that hold chords, as a screen plays and sets it: the one chosen, its keys, the octave, the velocity and Hold, its controls and presets with their undo, the sections of its panel drawn from its description, and its filter's response",
    registryDependencies: [
      "@audio-ui/electric-piano-device",
      "@audio-ui/organ-device",
      "@audio-ui/poly-synth-device",
      "@audio-ui/string-machine-device",
      "@audio-ui/tape-keys-device",
      "@audio-ui/keys-instrument",
    ],
  }),
  libItem("instrument-sound", {
    categories: ["lib", "audio", "device", "piano"],
    description:
      "What an instrument chosen among the five is heard through: its engine over a master bus, its controls heard as they move, the notes sounding going on to the next one chosen, and its output measured for a meter",
    registryDependencies: ["@audio-ui/keys-instrument", "@audio-ui/master-bus"],
  }),
  libItem("record-input", {
    categories: ["lib", "audio", "recording"],
    description:
      "Where a recording takes its sound from: the page's microphone on the page's context, its blocks handed on a frame at a time with its latency, or a note on each beat made in code that comes as late as a microphone would; the same microphone heard live on the armed audio tracks, when it is asked for",
    registryDependencies: ["@audio-ui/recording"],
  }),
  libItem("note-input", {
    categories: ["lib", "audio", "midi"],
    description:
      "Where a recording takes its notes from: the page's MIDI devices or notes made in code, and the armed MIDI tracks hearing them as they come",
  }),
  libItem("device-library", {
    categories: ["lib", "audio", "device"],
    dependencies: [],
    description:
      "Every device of the registry with its engine, by shelf: what a host needs to build a track's chain from the ids a project stores, and what a device browser lists",
    registryDependencies: [
      "@audio-ui/rack",
      "@audio-ui/auto-pan-device",
      "@audio-ui/auto-pan-engine",
      "@audio-ui/channel-eq-device",
      "@audio-ui/channel-eq-engine",
      "@audio-ui/chorus-device",
      "@audio-ui/chorus-engine",
      "@audio-ui/compressor-device",
      "@audio-ui/compressor-engine",
      "@audio-ui/deesser-device",
      "@audio-ui/deesser-engine",
      "@audio-ui/delay-device",
      "@audio-ui/delay-engine",
      "@audio-ui/distortion-device",
      "@audio-ui/distortion-engine",
      "@audio-ui/equalizer-device",
      "@audio-ui/equalizer-engine",
      "@audio-ui/filter-device",
      "@audio-ui/filter-engine",
      "@audio-ui/gate-device",
      "@audio-ui/gate-engine",
      "@audio-ui/limiter-device",
      "@audio-ui/limiter-engine",
      "@audio-ui/mid-side-device",
      "@audio-ui/mid-side-engine",
      "@audio-ui/multiband-device",
      "@audio-ui/multiband-engine",
      "@audio-ui/overdrive-device",
      "@audio-ui/overdrive-engine",
      "@audio-ui/phaser-device",
      "@audio-ui/phaser-engine",
      "@audio-ui/vibe-device",
      "@audio-ui/vibe-engine",
      "@audio-ui/pocket-synth-device",
      "@audio-ui/pocket-synth-engine",
      "@audio-ui/poly-synth-device",
      "@audio-ui/poly-synth-engine",
      "@audio-ui/fm-synth-device",
      "@audio-ui/fm-synth-engine",
      "@audio-ui/mono-synth-device",
      "@audio-ui/mono-synth-engine",
      "@audio-ui/organ-device",
      "@audio-ui/organ-engine",
      "@audio-ui/string-machine-device",
      "@audio-ui/string-machine-engine",
      "@audio-ui/tape-keys-device",
      "@audio-ui/tape-keys-engine",
      "@audio-ui/guitar-device",
      "@audio-ui/guitar-engine",
      "@audio-ui/drum-synth-device",
      "@audio-ui/drum-synth-engine",
      "@audio-ui/sampler-device",
      "@audio-ui/sampler-engine",
      "@audio-ui/electric-piano-device",
      "@audio-ui/electric-piano-engine",
      "@audio-ui/redux-device",
      "@audio-ui/redux-engine",
      "@audio-ui/lofi-device",
      "@audio-ui/lofi-engine",
      "@audio-ui/unlimiter-device",
      "@audio-ui/unlimiter-engine",
      "@audio-ui/compander-device",
      "@audio-ui/compander-engine",
      "@audio-ui/ducker-device",
      "@audio-ui/ducker-engine",
      "@audio-ui/expander-device",
      "@audio-ui/expander-engine",
      "@audio-ui/binaural-panner-device",
      "@audio-ui/binaural-panner-engine",
      "@audio-ui/stutter-device",
      "@audio-ui/stutter-engine",
      "@audio-ui/rotary-device",
      "@audio-ui/rotary-engine",
      "@audio-ui/bass-enhancer-device",
      "@audio-ui/bass-enhancer-engine",
      "@audio-ui/exciter-device",
      "@audio-ui/exciter-engine",
      "@audio-ui/frequency-shifter-device",
      "@audio-ui/frequency-shifter-engine",
      "@audio-ui/wah-device",
      "@audio-ui/wah-engine",
      "@audio-ui/graphic-eq-device",
      "@audio-ui/graphic-eq-engine",
      "@audio-ui/tilt-eq-device",
      "@audio-ui/tilt-eq-engine",
      "@audio-ui/reverb-device",
      "@audio-ui/reverb-engine",
      "@audio-ui/saturator-device",
      "@audio-ui/saturator-engine",
      "@audio-ui/transient-device",
      "@audio-ui/transient-engine",
      "@audio-ui/utility-device",
      "@audio-ui/utility-engine",
      "@audio-ui/wave-shaper-device",
      "@audio-ui/wave-shaper-engine",
    ],
  }),
  libItem("simulated-levels", {
    categories: ["lib", "audio", "meter"],
    description:
      "Levels that move on their own, with a peak that holds and falls, in the shape a Meter paints from, as a live source for any framework",
  }),
  libItem("step-player", {
    categories: ["lib", "audio", "sequencer"],
    description:
      "A clock that counts the steps of a pattern at a tempo and tells a Sequencer which one is playing, for a preview in any framework",
  }),
  libItem("drum-synthesis", {
    categories: ["lib", "audio", "synth", "sequencer"],
    description:
      "One-shot percussion on audio.js's generators (kick, snare, hihat, a metronome's click): its membrane and noise, rendered once and kept, then shaped and placed on the audio clock, each with its own tune and decay",
  }),
  {
    dependencies: [],
    description:
      "Moved: the peaks are in @/engine/analysis and the decoding in @/engine/files, as this lib gave both: installs them.",
    files: [],
    name: "waveform-peaks",
    registryDependencies: [
      "@audio-ui/engine-analysis",
      "@audio-ui/engine-files",
    ],
    type: "registry:lib",
  },
  libItem("sortable-drag", {
    categories: ["lib", "audio"],
    dependencies: [`@ui-sdk/core@${UI_SDK}`],
    description:
      "The gesture of reordering a row by dragging one of its items: the others slide aside, the item shows dimmed where it would land, what follows the pointer settles there, the view scrolls at its edges and Escape puts it back, with ui-sdk following the pointer. No render while it moves.",
  }),
];

/**
 * Names that were renamed. Each installs its new name, so a command copied
 * from an older page or answer still works; remove them once they are old
 * enough. They carry no file of their own.
 */
const renamed: [from: string, to: string][] = [
  ["web", "web-audio"],
  ["waveform-dsp", "waveform-peaks"],
  ["history", "undo-history"],
];

/** Libs that moved into the engine: its module installs in their place. */
const movedToEngine: [name: string, entry: string][] = [
  ["midi", "midi"],
  ["midi-input", "midi"],
  ["pitch-detection", "pitch"],
  ["musical-time", "time"],
  ["lookahead-scheduler", "time"],
  ["spectrum", "analysis"],
  ["filter-response", "analysis"],
];

export const lib: RegistryItem[] = [
  ...items,
  ...libModuleItems(),
  ...movedToEngine.map(
    ([name, entry]): RegistryItem => ({
      dependencies: [],
      description: `Moved to the engine, @/lib/engine/${entry}: installs it.`,
      files: [],
      name,
      registryDependencies: [`@audio-ui/engine-${entry}`],
      type: "registry:lib",
    })
  ),
  ...renamed.map(
    ([from, to]): RegistryItem => ({
      description: `Renamed to ${to}: installs it.`,
      files: [],
      name: from,
      registryDependencies: [`@audio-ui/${to}`],
      type: "registry:lib",
    })
  ),
];
