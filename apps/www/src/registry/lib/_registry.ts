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
  libItem("envelope-ramp", {
    categories: ["lib", "audio", "synth", "piano", "envelope"],
    description:
      "Envelope curves to gain automation: slicing an envelope at its sustain and scheduling its ramps on a GainNode's AudioParam, for synth voices",
  }),
  movedItem("audio-decode", "files"),
  movedItem("audio-encode", "files"),
  movedItem("loudness", "analysis"),
  libItem("clip-edits", {
    categories: ["lib", "audio", "timeline"],
    description:
      "The pure parts of editing one sound on a track of an arrangement: taking time out and the crossfade at its seam, the fades and level of a stretch of time, how far a pause is shrunk, and which keys are a field's own",
    registryDependencies: [
      "@audio-ui/selection-frame",
      "@audio-ui/arrangement",
      "@audio-ui/use-arrangement",
    ],
  }),
  libItem("sound-operations", {
    categories: ["lib", "audio"],
    dependencies: [],
    description:
      "The operations that change a sound's samples, as data: Reverse, Repeat, Add silence, Normalize, Pan, Dither, Filter, Stretch, Pitch, Speed and Repair, with an audio editor's Delete, Crop, Paste and Gain; applySoundOperation runs one on plain channels, on all of them or a stretch spliced back with crossfaded seams, soundOperationName names it as a step of the history",
    registryDependencies: [],
  }),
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
      "@audio-ui/arrangement",
      "@audio-ui/drum-synth-device",
      "@audio-ui/reverb-device",
    ],
  }),
  libItem("drum-machine", {
    categories: ["lib", "audio", "pad", "sequencer"],
    description:
      "A drum machine as a screen plays and sets it: the kit's nine pads, the velocity of the computer's keys, a pattern of sixteen or thirty-two steps with its swing, the pad chosen and each pad's sound, the kits and the beats to start from, a transport looping the pattern and a recording of the pads into it, each change a step of its undo",
    registryDependencies: [
      "@audio-ui/arrangement",
      "@audio-ui/drum-kit",
      "@audio-ui/drum-synth-device",
    ],
  }),
  libItem("drum-machine-sound", {
    categories: ["lib", "audio", "pad", "sequencer"],
    description:
      "What a drum machine's kit is heard through: a Drum Synth per pad with its pan and its room over a master bus, the hats choking each other, each pad's sound following its controls, the pattern played on the audio clock as the transport goes, and the pad chosen metered",
    registryDependencies: [
      "@audio-ui/drum-machine",
      "@audio-ui/arrangement",
      "@audio-ui/drum-synth-device",
      "@audio-ui/drum-synth-engine",
      "@audio-ui/reverb-device",
      "@audio-ui/reverb-engine",
      "@audio-ui/master-bus",
    ],
  }),
  libItem("drum-steps", {
    categories: ["lib", "audio"],
    dependencies: [],
    description:
      "A drum clip's notes as steps: a row per pad, a step per stretch of the grid, with each step's velocity, chance and shift, and the edits a step sequencer makes on the notes (switch a step, set its level, fill a row every n steps).",
  }),
  libItem("audio-editor", {
    categories: ["lib", "audio", "audio-editor", "waveform"],
    description:
      "An audio editor's model, with no sound: each edit a waveform asks written as a step of audio.js's script (gain, fades, cuts, moves into another track, lengths, pitch, warps, spectral edits, pastes and takes), the markers and cues it carries along, each a step of a history that takes back an agent's edits alone; the marks over the sound of what an edit did, the script's steps for a person and an agent to point at, the loop, and its settings as parameters; and audio.js's list of edits, by kind with the values each is pressed with and where a drag puts them along their range, its recipes, and the model an agent makes them through",
    registryDependencies: ["@audio-ui/waveform-react"],
  }),
  libItem("audio-editor-sound", {
    categories: ["lib", "audio", "audio-editor", "waveform"],
    description:
      "What an audio editor is heard through: its sound, or a mix of tracks, made by audio.js from the script the edits write and played on the page's context where it is as they change; a held caret heard by a scrub voice, an edit heard as it is made, takes from the microphone, and the cues, pauses and notes found in what it made",
    registryDependencies: [
      "@audio-ui/audio-editor",
      "@audio-ui/waveform-react",
    ],
  }),
  libItem("clip-editor", {
    categories: ["lib", "audio", "audio-editor", "waveform", "timeline"],
    description:
      "What edits the sound of an audio clip shown in an arrangement's clip view, as an audio editor edits its sound: each edit a waveform asks made by audio.js over the clip's first sound with every edit so far, and written to the clip's own copy of its source with its edges on the same moments, one step of the arrangement's undo; the cues put by hand, the marks of an edit, the stretch heard while one is made and the moment held, and the props a waveform takes from it",
    registryDependencies: [
      "@audio-ui/audio-editor",
      "@audio-ui/audio-editor-sound",
      "@audio-ui/waveform-react",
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
  libItem("demo-song", {
    categories: ["lib", "audio"],
    dependencies: [],
    description:
      "A chill song at 80 BPM on one two-bar loop, E minor seven, G and A, all of it notes for MIDI tracks: its drums on a drum kit's pads, one part each with a fill, and an organ, a pad, a bass and a lead hook. What the arrangement's demo plays.",
    registryDependencies: ["@audio-ui/drum-kit"],
  }),
  libItem("arrangement", {
    categories: ["lib", "audio", "timeline"],
    dependencies: [],
    description:
      "The document of an arrangement of clips on tracks: its clips, tracks and mixes, how far a clip reaches, where a MIDI clip's notes play, and what a track's volume and pan automation gives at a point of the song",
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
    registryDependencies: ["@audio-ui/arrangement", "@audio-ui/device-library"],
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
      "Drum racks: an instrument whose chains are pads, each answering a note with the instrument at its head, such as a Drum Synth, or else a voice of the drum synthesis or a recording, into its own devices, a pad of a choke group cutting the others short; the engine that plays one on a MIDI track.",
    registryDependencies: [
      "@audio-ui/arrangement",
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
    registryDependencies: ["@audio-ui/device-library", "@audio-ui/polyphony"],
  }),
  libItem("instrument-rack", {
    categories: ["lib", "audio"],
    dependencies: [],
    description:
      "Instrument racks: an instrument whose chains each start with an instrument of the library, then effects, all played by every note in layers and summed as a rack with its macros; the engine that plays one on a MIDI track.",
    registryDependencies: [
      "@audio-ui/arrangement",
      "@audio-ui/device-library",
      "@audio-ui/rack",
      "@audio-ui/voice-pool",
    ],
  }),
  libItem("dawproject", {
    categories: ["lib", "audio"],
    dependencies: ["fflate"],
    description:
      "An arrangement to and from DAWproject, the open exchange format other DAWs read and write: tracks, returns and the main track with their mix and sends, audio clips with fades, loop and warp, MIDI clips, volume and pan automation, locators, tempo and time signatures, and the equalizer, compressor, gate and limiter; a report says what was left out. With the zip archives it is packed in.",
    files: ["lib/arrangement/dawproject.ts", "lib/zip.ts"],
    registryDependencies: [
      "@audio-ui/arrangement",
      "@audio-ui/use-arrangement",
      "@audio-ui/compressor-device",
      "@audio-ui/equalizer-device",
      "@audio-ui/gate-device",
      "@audio-ui/limiter-device",
    ],
  }),
  libItem("recording", {
    categories: ["lib", "audio", "timeline"],
    dependencies: [],
    description:
      "Recording into an arrangement: an input recorder on an AudioWorklet that keeps each block with its frame on the audio clock, the frames of a take with the latency taken off, and the audio or MIDI clip a take becomes, with record quantization and overdub",
    files: ["lib/input/recording.ts", "lib/input/input-recorder.ts"],
    registryDependencies: ["@audio-ui/arrangement"],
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
      "Plays an arrangement's models as the transport goes: each audio track's clips through the clip player, each MIDI track's notes on an instrument of the registry, every track through its low-pass, gain, pan and room as its automation, mute and solo say, the metronome and the count-in, into one output with a limiter",
    registryDependencies: [
      "@audio-ui/clip-player",
      "@audio-ui/drum-synthesis",
      "@audio-ui/keys-instrument",
      "@audio-ui/master-bus",
    ],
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
      "Where a recording takes its sound from: the page's microphone on the page's context, its blocks handed on a frame at a time with its latency, or a note on each beat made in code that comes as late as a microphone would",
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
  libItem("mixer-engine", {
    categories: ["lib", "audio", "mixer"],
    dependencies: [],
    description:
      "A mixer on the Web Audio API: a channel per track and return, with its chain, volume, constant-power pan, switch, solo, pre or post-fader sends, delay compensation and meters, into a main track",
  }),
  {
    categories: ["lib", "audio", "timeline", "mixer"],
    dependencies: [],
    description:
      "Plays an arrangement on the audio clock: its audio clips, its notes through each track's instrument, its device chains, sends and returns, and an offline render to a buffer, with a hook for the transport, the playhead and the meters",
    files: [
      {
        path: "lib/arrangement/arrangement-engine.ts",
        type: "registry:lib",
      },
      {
        path: "hooks/arrangement/use-arrangement-engine.ts",
        type: "registry:hook",
      },
    ],
    name: "arrangement-engine",
    registryDependencies: [
      "@audio-ui/drum-synthesis",
      "@audio-ui/arrangement",
      "@audio-ui/use-arrangement",
      "@audio-ui/clip-player",
      "@audio-ui/device-library",
      "@audio-ui/device-signal",
      "@audio-ui/mixer-engine",
      "@audio-ui/rack",
      "@audio-ui/drum-rack",
      "@audio-ui/instrument-rack",
      "@audio-ui/voice-pool",
      "@audio-ui/web-audio",
    ],
    type: "registry:lib",
  },
  libItem("piano-roll-tools", {
    categories: ["lib", "audio", "piano", "ai"],
    dependencies: ["zod"],
    description:
      "AI-native tool surface for a piano roll, createPianoRollTools builds typed, agent-agnostic tools (setNotes/addNotes/removeNotes/transpose/clear/setTempo) an LLM calls to compose melodies and basslines from natural language, parameterized by the roll's pitch range and grid",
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
      "One-shot percussion synthesis (kick, snare, hihat) built from oscillators and noise bursts, each with its own tune and decay",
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
  ["synth-voice", "envelope-ramp"],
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
