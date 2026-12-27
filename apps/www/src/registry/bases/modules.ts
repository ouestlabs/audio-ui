/**
 * The engine and the GPU drawing as the registry ships them: one item per
 * module, `<set>-<module>` (`engine-time`, `webgl-waveform`), from
 * `registry/lib/<set>/<module>/`, installed to `lib/<set>/<module>/`. A file of the
 * registry imports a module as `@/<set>/<module>` (a tsconfig path), which the
 * build rewrites to `@/lib/<set>/<module>`, and the item that imports it gets
 * the module's item. `test/lib-modules.test.ts` keeps the lists below in step
 * with the folders.
 */

// A module, or a file of a model's module: `@/engine/time`, `@/models/arrangement/note-bar`.
const MODULE_IMPORT =
  /(["'])@\/(engine|webgl|models)\/([a-z-]+)((?:\/[a-z-]+)*)\1/g;
const INSTALLED_MODULE_IMPORT =
  /["']@\/lib\/(engine|webgl|models)\/([a-z-]+)((?:\/[a-z-]+)*)["']/g;

/** A file of the registry imports a module where it installs: `@/engine/time` becomes `@/lib/engine/time`, `@/models/arrangement/note-bar` becomes `@/lib/models/arrangement/note-bar`. */
export function rewriteModuleImports(content: string) {
  return content.replace(
    MODULE_IMPORT,
    (_match, quote: string, set: string, name: string, file: string) =>
      `${quote}@/lib/${set}/${name}${file}${quote}`
  );
}

/** The items of the modules a built file imports: `engine-time` for `@/lib/engine/time`, `engine-kernels-limiter` for a piece, `@/lib/engine/kernels/limiter`. */
export function moduleDependencies(content: string) {
  return new Set(
    [...content.matchAll(INSTALLED_MODULE_IMPORT)].map(
      ([, set = "", name = "", file = ""]) => {
        const [, piece] = file.split("/");
        const spec = MODULE_SETS[set as keyof typeof MODULE_SETS]?.[name];
        return piece && spec?.pieces
          ? `${set}-${name}-${piece}`
          : `${set}-${name}`;
      }
    )
  );
}

export interface LibModule {
  /** The npm packages its files import, and its `peers`. */
  dependencies: string[];
  description: string;
  /** What shadcn's CLI says once it is installed, with whatever needs it. */
  docs?: string;
  /** Its files, by path from `registry/lib/<set>/<module>/`. */
  files: string[];
  /** The other modules its files import, a piece of one by its file: `time`, `analysis-level`. */
  modules: string[];
  /** Those of its packages none of its files import: one that they do asks the project for them, and a bundler fails to resolve one left out. */
  peers?: string[];
  /**
   * Each of its files but `index.ts` installs on its own, as the item
   * `<set>-<module>-<file>`, and its `index.ts` installs them all: a device
   * takes the kernels it runs, not every device's. What a file imports is
   * said here by its name; one that imports nothing is left out.
   */
  pieces?: Readonly<
    Record<string, Partial<Pick<LibModule, "dependencies" | "modules">>>
  >;
}

export const ENGINE_MODULES: Record<string, LibModule> = {
  analysis: {
    dependencies: [
      "@audio/beat-detect",
      "@audio/biquad",
      "@audio/eq-crossover",
      "@audio/loudness-lufs",
      "@audio/loudness-truepeak",
      "@audio/mir-chroma",
      "@audio/pitch-pyin",
      "@audio/pitch-yin",
      "@audio/stft",
      "@audio/weighting-a",
      "@audio/weighting-k",
    ],
    description:
      "Reading a signal: levels in dB, a spectrum on a log axis and its held peaks, the curves of a filter, an equalizer and a compressor, waveform peaks, what each stretch holds in frequency and the levels weighted as heard, transients, pauses and auto-warp. Plain functions, for the main thread, a worker or a worklet.",
    files: [
      "beat.ts",
      "compressor.ts",
      "filter.ts",
      "index.ts",
      "level.ts",
      "loudness.ts",
      "notes.ts",
      "peaks.ts",
      "pitch.ts",
      "recording.ts",
      "report.ts",
      "silence.ts",
      "spectra.ts",
      "spectrum.ts",
      "stereo.ts",
      "tint.ts",
      "turn.ts",
      "weighting.ts",
    ],
    modules: ["pitch", "time", "worklet"],
    pieces: {
      beat: {
        modules: ["analysis-turn", "time"],
      },
      loudness: {
        dependencies: [
          "@audio/loudness-lufs",
          "@audio/loudness-truepeak",
          "@audio/weighting-k",
        ],
        modules: ["analysis-level", "analysis-turn", "worklet"],
      },
      notes: {
        dependencies: ["@audio/pitch-pyin"],
      },
      pitch: {
        dependencies: ["@audio/pitch-yin"],
      },
      recording: {
        dependencies: [
          "@audio/beat-detect",
          "@audio/mir-chroma",
          "@audio/stft",
        ],
        modules: ["analysis-beat"],
      },
      report: {
        modules: [
          "analysis-level",
          "analysis-loudness",
          "analysis-recording",
          "analysis-silence",
          "pitch",
        ],
      },
      silence: {
        modules: ["analysis-level"],
      },
      spectra: {
        dependencies: ["@audio/stft"],
      },
      tint: {
        dependencies: ["@audio/biquad", "@audio/eq-crossover", "@audio/stft"],
      },
      weighting: {
        dependencies: ["@audio/weighting-a", "@audio/weighting-k"],
      },
    },
  },
  device: {
    dependencies: [
      "@audio-ui/icons",
      "@audio/measure-latency",
      "@audio/measure-response",
      "@audio/synth-noise",
      "@ui-sdk/core",
    ],
    description:
      "A device as a description: defineDevice and its parameters, the rules a parameter follows (the value it is brought to, its place along a control's travel, the text it prints and reads), a state and apply with what each change did, the bindings an engine implements, and the tools an agent drives it with.",
    files: [
      "contract.ts",
      "define.ts",
      "engine.ts",
      "index.ts",
      "instrument.ts",
      "measure.ts",
      "parameter.ts",
      "scale.ts",
      "tools.ts",
      "voices.ts",
    ],
    modules: ["time", "worklet"],
  },
  dsp: {
    dependencies: [
      "@audio/biquad",
      "@audio/dynamics-compand",
      "@audio/dynamics-compressor",
      "@audio/dynamics-deesser",
      "@audio/dynamics-expander",
      "@audio/dynamics-fet",
      "@audio/dynamics-limiter",
      "@audio/dynamics-opto",
      "@audio/dynamics-unlimit",
      "@audio/dynamics-varimu",
      "@audio/dynamics-vca",
      "@audio/effect-distortion",
      "@audio/filter-diode-ladder",
      "@audio/filter-korg35",
      "@audio/filter-moog-ladder",
      "@audio/filter-oberheim",
      "@audio/reverb-dattorro",
      "@audio/reverb-fdn",
      "@audio/reverb-freeverb",
      "@audio/reverb-schroeder",
      "@audio/reverb-spring",
    ],
    description:
      "The audio.js processors the registry's devices are built on: compressor and expander models, the gain curves of dynamics, filter circuits, reverbs and biquad shelves, a file for each family.",
    files: [
      "biquad.ts",
      "compander.ts",
      "compressor-models.ts",
      "compressor.ts",
      "deesser.ts",
      "distortion.ts",
      "expander.ts",
      "filters.ts",
      "index.ts",
      "limiter.ts",
      "reverbs.ts",
      "unlimiter.ts",
    ],
    modules: [],
    pieces: {
      biquad: { dependencies: ["@audio/biquad"] },
      compander: { dependencies: ["@audio/dynamics-compand"] },
      compressor: { dependencies: ["@audio/dynamics-compressor"] },
      "compressor-models": {
        dependencies: [
          "@audio/dynamics-fet",
          "@audio/dynamics-opto",
          "@audio/dynamics-varimu",
          "@audio/dynamics-vca",
        ],
      },
      deesser: { dependencies: ["@audio/dynamics-deesser"] },
      distortion: { dependencies: ["@audio/effect-distortion"] },
      expander: { dependencies: ["@audio/dynamics-expander"] },
      filters: {
        dependencies: [
          "@audio/filter-diode-ladder",
          "@audio/filter-korg35",
          "@audio/filter-moog-ladder",
          "@audio/filter-oberheim",
        ],
      },
      limiter: { dependencies: ["@audio/dynamics-limiter"] },
      reverbs: {
        dependencies: [
          "@audio/reverb-dattorro",
          "@audio/reverb-fdn",
          "@audio/reverb-freeverb",
          "@audio/reverb-schroeder",
          "@audio/reverb-spring",
        ],
      },
      unlimiter: { dependencies: ["@audio/dynamics-unlimit"] },
    },
  },
  files: {
    dependencies: [
      "@audio/biquad",
      "@audio/decode-aiff",
      "@audio/decode-caf",
      "@audio/decode-mp4",
      "@audio/effect-noiseshaper",
      "@audio/encode",
      "@audio/midi-parse",
      "@audio/midi-write",
      "@audio/musicxml",
      "@audio/resample-sinc",
      "@audio/shift",
      "@audio/stretch",
      "fflate",
    ],
    description:
      "Files: an audio file decoded into samples at a context's rate, sound written to WAV, FLAC, MP3, OGG or AIFF, notes read from and written to a MIDI file, and a score read from and written to MusicXML.",
    files: [
      "audio-decode.ts",
      "audio-encode.ts",
      "channels.ts",
      "index.ts",
      "midi-file.ts",
      "musicxml-file.ts",
      "process.ts",
      "time-pitch.ts",
    ],
    modules: ["analysis-loudness", "playback"],
  },
  format: {
    dependencies: [],
    description:
      "Audio quantities as text, the way the standards and the tools write them: levels in dBFS, dBTP and LUFS, frequencies and sample rates, times, notes, pans, ratios, tempos, channel layouts, each a function of the value and options, and createFormatter to bind a locale, a true minus or a spacing once.",
    files: ["index.ts"],
    modules: [],
  },
  kernels: {
    dependencies: [],
    description:
      "The audio.js kernels each device of the registry runs in an AudioWorklet: every module as published, in a string, since a worklet cannot import. A device installs its own, `engine-kernels-<device>`; this item installs them all.",
    files: [
      "bass-enhancer.ts",
      "binaural-panner.ts",
      "chorus.ts",
      "compander.ts",
      "compressor.ts",
      "deesser.ts",
      "delay.ts",
      "ducker.ts",
      "exciter.ts",
      "expander.ts",
      "filter.ts",
      "frequency-shifter.ts",
      "gate.ts",
      "index.ts",
      "limiter.ts",
      "lofi.ts",
      "mid-side.ts",
      "phaser.ts",
      "redux.ts",
      "rotary.ts",
      "stutter.ts",
      "tilt-eq.ts",
      "transient.ts",
      "unlimiter.ts",
      "wah.ts",
    ],
    modules: [],
    pieces: {},
  },
  midi: {
    dependencies: [],
    description:
      "MIDI input: every connected keyboard and controller as one source through the Web MIDI API, raw messages read into notes, controllers and pitch bend, and pitch bend in semitones.",
    files: ["index.ts", "input.ts", "message.ts"],
    modules: [],
  },
  pitch: {
    dependencies: ["@audio/mir-key", "@audio/note"],
    description:
      "Named scales: the steps of each scale, the pitch classes a scale on a root keeps, whether a pitch is in it and the nearest one that is, and the scale as a piano roll reads it.",
    files: ["index.ts", "key.ts", "scale.ts"],
    modules: [],
  },
  playback: {
    dependencies: [],
    description:
      "What plays when: audio clips placed in frames, the transport's state on the audio clock, the clip player's processor and its renderer, recordings streamed in pages, and the mixer's pan law, solo and delay compensation.",
    files: [
      "clip.ts",
      "index.ts",
      "loader-worker-source.ts",
      "loader-worker.ts",
      "loader.ts",
      "mixer.ts",
      "note.ts",
      "plan.ts",
      "protocol.ts",
      "render.ts",
      "stream.ts",
      "transport.ts",
      "worklet-source.ts",
      "worklet.ts",
    ],
    modules: ["analysis-level", "time"],
  },
  repair: {
    dependencies: ["@audio/denoise"],
    description:
      "Defects taken out of a recording, each by the method made for it: clicks, crackle, mains hum, steady and changing noise, clipping, wind, plosives, breaths and reverb, or one that finds the defect itself, on audio.js's denoise family.",
    files: ["index.ts"],
    modules: [],
  },
  scrub: {
    dependencies: ["@audio/scrub"],
    description:
      "Hearing a moment: what the sound under a held or dragged caret plays, eight ways from tape to vocoder and noise, in a band of it alone, by a voice of @audio/scrub in a worklet on the page's context.",
    files: ["index.ts", "protocol.ts", "worklet-source.ts", "worklet.ts"],
    modules: ["worklet"],
  },
  sound: {
    dependencies: [
      "@audio/amp",
      "@audio/chain",
      "@audio/defeedback",
      "@audio/denoise",
      "@audio/dynamics",
      "@audio/effect",
      "@audio/eq",
      "@audio/filter",
      "@audio/loudness",
      "@audio/mir",
      "@audio/reverb",
      "@audio/saturate",
      "@audio/shift",
      "@audio/spatial",
      "@audio/spectral",
      "@audio/stretch",
      "@audio/synth",
      "@audio/synth-chirp",
      "@audio/synth-drum",
      "@audio/synth-modal",
      "@audio/synth-noise",
      "@audio/synth-osc",
      "@audio/synth-pluck",
      "@audio/synth-rhythm",
      "@audio/synth-sfx",
      "@audio/tune",
      "@audio/vocals",
      "@audio/weighting",
      "audio",
      "audio-buffer",
    ],
    description:
      "A sound as a script of audio.js makes it: the script read into calls with nothing run, each call made by audio.js (gain, fades, cuts and moves, stretch, pitch, warp, spectral edits and repairs, and its generators: a tone, noise, a sweep, a pluck, a bell, a kick, a game sound and a click track), several sounds heard together, played on the page's context where it is as the script changes, and its samples for a picture, with how it reads. What each step made is kept, so a change renders from the first step it changes, a block at a time, a step that reads the whole sound in a Worker.",
    docs: "audio.js makes the sounds. In a Next.js project it takes a line of next.config.ts: https://www.audio-ui.dev/docs/engine/sound#nextjs",
    files: [
      "engine.ts",
      "index.ts",
      "jobs-worker-source.ts",
      "kept.ts",
      "script.ts",
      "sound.ts",
      "stage-maker.ts",
      "stage-worker.ts",
      "threads.ts",
    ],
    modules: [],
    // pcm-convert's, which audio.js reads and writes files with.
    peers: ["audio-buffer"],
  },
  synth: {
    dependencies: [
      "@audio/synth-drum",
      "@audio/synth-pluck",
      "@audio/synth-rhythm",
    ],
    description:
      "audio.js's generators as sounds a context plays: a drum's membrane, noise and metal, a metronome's click and a plucked string, each rendered once for a sample rate and its settings, then kept.",
    files: ["index.ts"],
    modules: [],
  },
  time: {
    dependencies: [],
    description:
      "Musical time: tempos and signatures, bars and beats, grid divisions and their labels, tempo-synced note values, warp markers, the metronome, and the look-ahead scheduler a transport clock runs on.",
    files: [
      "grid.ts",
      "index.ts",
      "meter.ts",
      "scheduler.ts",
      "tempo.ts",
      "warp.ts",
    ],
    modules: [],
  },
  worklet: {
    dependencies: [],
    description:
      "Loading an AudioWorklet processor: its source into a context from a blob, once per context, false where worklets cannot run.",
    files: ["index.ts", "load.ts"],
    modules: [],
  },
};

export const WEBGL_MODULES: Record<string, LibModule> = {
  editor: {
    dependencies: ["gl-spectrogram", "gl-waveform"],
    description:
      "The waveform's pictures on the GPU, its paint: the wave drawn by gl-waveform, exact peaks and the RMS inside, a line through the samples zoomed in, coloured by what each stretch holds in frequency and weighted as it is heard, and the spectrogram computed by gl-spectrogram on one of four frequency axes, a row a channel or a track.",
    files: [
      "colormaps.ts",
      "fills.ts",
      "frequencies.ts",
      "index.ts",
      "look.ts",
      "oklab.ts",
      "page-color.ts",
      "shared.ts",
      "spectral-color.ts",
      "spectrogram.ts",
      "wave.ts",
    ],
    modules: [],
  },
};

/**
 * The models, as the registry ships them: what a person, a host and an agent
 * act on, with no view, bound to the primitives by the bindings of each
 * framework (`react`, `vue`, `svelte`, `web`).
 */
export const MODELS_MODULES: Record<string, LibModule> = {
  agent: {
    dependencies: ["@ui-sdk/core"],
    description:
      "One agent for the models and the page: `createModelAgent` reaches every model registered, shown or not, through the actions its agent face declares, and `registerModelTools` offers them as WebMCP tools.",
    files: ["index.ts"],
    modules: ["model"],
  },
  arrangement: {
    dependencies: ["@audio-ui/icons", "@ui-sdk/core"],
    description:
      "The arrangement's gestures and lanes over the models: clips, takes and selections dragged on the timeline, automation lanes and their controls, a clip's content drawn on one shared GPU canvas, the clip panel, the locators, the meter lane, and the keys of the view.",
    files: [
      "automation-control.ts",
      "automation-gestures.ts",
      "automation-lane.ts",
      "clip-content.ts",
      "clip-gestures.ts",
      "clip-look.ts",
      "clip-panel.ts",
      "clip-steps.ts",
      "gestures.ts",
      "group-content.ts",
      "index.ts",
      "locators.ts",
      "meter-lane.ts",
      "picture.ts",
      "recording-take.ts",
      "selection-gestures.ts",
      "shortcuts.ts",
      "take-gestures.ts",
      "track-gestures.ts",
      "track-order.ts",
      "view-keys.ts",
    ],
    modules: [
      "automation",
      "chain",
      "clip-view",
      "clips",
      "gesture",
      "markers",
      "menus",
      "meter",
      "model",
      "parameter",
      "player",
      "recording",
      "selection",
      "sequence",
      "sources",
      "takes",
      "time-commands",
      "tracks",
      "transport",
      "view",
    ],
  },
  automation: {
    dependencies: [],
    description:
      "A parameter's automation: its points over time and the line through them, read at a beat, drawn, thinned, cut, copied and pasted, and carried with the clips they belong to.",
    files: ["index.ts", "line.ts", "played.ts", "shift.ts"],
    modules: [
      "clipboard",
      "model",
      "parameter",
      "selection",
      "sequence",
      "time",
      "tracks",
      "transport",
    ],
  },
  axis: {
    dependencies: [],
    description:
      "A time axis: the stretch of beats a view shows, zoomed and scrolled, and the marks of its ruler at any zoom.",
    files: ["index.ts"],
    modules: ["time"],
  },
  "clip-view": {
    dependencies: [],
    description:
      "The clip view: whether it is shown, the clip it shows, and a beat of the clip's source against the arrangement's, trimmed to the clip.",
    files: ["index.ts"],
    modules: [
      "gesture",
      "model",
      "note-editor",
      "parameter",
      "recording",
      "sequence",
      "sources",
      "time",
    ],
  },
  chain: {
    dependencies: [],
    description:
      "A track's device chain: the devices its sound goes through, an instrument first on a MIDI track, racks of parallel chains with their macros, an instrument rack's zones and a drum rack's pads, each change one step, read and changed by an agent.",
    files: ["index.ts", "parameters.ts", "rack.ts"],
    modules: ["model", "parameter", "sources", "tracks"],
  },
  clipboard: {
    dependencies: [],
    description:
      "What was copied, clips or a stretch of time with what it holds, and the tracks it is pasted on.",
    files: ["index.ts"],
    modules: ["model", "parameter", "sequence", "time"],
  },
  clips: {
    dependencies: [],
    description:
      "The clips of an arrangement as one model: moved, trimmed, split, faded and duplicated, each change said to an engine or a log.",
    files: ["clip-drag.ts", "fades.ts", "index.ts"],
    modules: [
      "clipboard",
      "gesture",
      "model",
      "parameter",
      "selection",
      "sequence",
      "sources",
      "time",
      "tracks",
    ],
  },
  device: {
    dependencies: ["@ui-sdk/core"],
    description:
      "A device as models: a parameter for each of its controls, grouped as its panel draws them, its envelope, and its presets, read from the device's description.",
    files: ["envelope.ts", "index.ts", "presets.ts"],
    modules: ["gesture", "history", "model", "parameter"],
  },
  gesture: {
    dependencies: [],
    description:
      "A model whose changes a gesture holds as one: the steps a drag and a view take, a control's turn as one gesture when nothing says it is let go, and a gesture carried from one model to another.",
    files: ["index.ts"],
    modules: ["model"],
  },
  grid: {
    dependencies: [],
    description:
      "The grid as a model: its division, fixed or adaptive to the zoom, its triplets, and whether it snaps.",
    files: ["index.ts"],
    modules: ["axis", "model", "parameter"],
  },
  history: {
    dependencies: ["@ui-sdk/core"],
    description:
      "Undo and redo over models: each committed change kept once, a gesture as one step.",
    files: ["index.ts"],
    modules: ["model"],
  },
  markers: {
    dependencies: [],
    description:
      "Named places in the song, where a section begins: added, moved, renamed and removed.",
    files: ["index.ts"],
    modules: ["model", "parameter", "time", "transport"],
  },
  menus: {
    dependencies: ["@audio-ui/icons", "@ui-sdk/core", "@ui-sdk/web"],
    description:
      "The menus and the bars a view draws itself, ui-sdk's elements, the same in every framework: the grid's menu, the note tools and their commands, and the parts a menu of your own is made of.",
    files: ["grid-menu.ts", "index.ts", "note-bar.ts", "note-menu.ts"],
    modules: [
      "automation",
      "axis",
      "grid",
      "note-editor",
      "parameter",
      "sequence",
      "transport",
    ],
  },
  meter: {
    dependencies: [],
    description:
      "The arrangement's meter: its time signatures, its tempo changes and its length in beats, and the seconds at a beat and back.",
    files: ["index.ts"],
    modules: ["model", "parameter", "time"],
  },
  model: {
    dependencies: ["@ui-sdk/core"],
    description:
      "What every model is: its id and label, its changes and commits as a `ModelChange`, who made them, and the face it shows an agent.",
    files: ["index.ts"],
    modules: [],
  },
  "note-editor": {
    dependencies: [],
    description:
      "The note editor of a clip: its tools, its commands (quantize, legato, transpose, fit to a scale), its rows and its scale, and the notes being recorded.",
    files: [
      "commands.ts",
      "index.ts",
      "recording-notes.ts",
      "rows.ts",
      "tools.ts",
    ],
    modules: [
      "axis",
      "grid",
      "model",
      "parameter",
      "plane",
      "recording",
      "sequence",
      "time",
      "view",
    ],
  },
  parameter: {
    dependencies: ["@ui-sdk/core"],
    description:
      "A parameter as a model: its value set by a person, a host or an agent, refused or brought into range with the reason said, a gesture committed once, and a choice followed.",
    files: ["index.ts"],
    modules: ["model"],
  },
  plane: {
    dependencies: [],
    description:
      "A plane of two axes, a pitch axis and a value axis, zoomed and scrolled together, with the grid drawn behind them.",
    files: ["index.ts"],
    modules: ["axis"],
  },
  player: {
    dependencies: [],
    description:
      "What a transport plays: a subset of the media element that any player fits (an `<audio>`, an engine of your own), a silent one, and one that plays steps.",
    files: ["index.ts", "playback.ts", "steps.ts"],
    modules: [
      "automation",
      "sequence",
      "sources",
      "time",
      "tracks",
      "transport",
    ],
  },
  react: {
    dependencies: ["react"],
    description:
      "The React bindings: a hook for each model (`useParameter`, `useTrigger`, `useTransport`, `useSequence`...) that gives its value and the props that bind a primitive to it.",
    files: ["index.ts"],
    modules: [
      "axis",
      "clips",
      "device",
      "gesture",
      "history",
      "parameter",
      "plane",
      "sequence",
      "sources",
      "tracks",
      "transport",
      "trigger",
      "view",
    ],
  },
  recording: {
    dependencies: [],
    description:
      "Recording: the tracks armed, the count-in and the punch, the samples or notes coming in, the take or the notes they leave when it stops, and the options of a transport's bar over the models.",
    files: [
      "index.ts",
      "note-passes.ts",
      "passes.ts",
      "recording-steps.ts",
      "sound-passes.ts",
      "transport-options.ts",
    ],
    modules: [
      "meter",
      "model",
      "parameter",
      "sequence",
      "sources",
      "takes",
      "tracks",
      "transport",
    ],
  },
  selection: {
    dependencies: [],
    description:
      "The selection of an arrangement: places on tracks in beats, a range of time over tracks, and the clips picked, extended by key and by pointer.",
    files: ["index.ts"],
    modules: [
      "clipboard",
      "model",
      "parameter",
      "sequence",
      "time",
      "transport",
    ],
  },
  sequence: {
    dependencies: [],
    description:
      "A sequence: the items of its lanes in beats (clips, notes, steps, points), edited, crossfaded where they overlap, and bound to a step grid, a piano roll or a timeline.",
    files: ["crossfades.ts", "index.ts"],
    modules: ["gesture", "model", "parameter", "time"],
  },
  signal: {
    dependencies: [],
    description:
      "A value that changes on its own, as an engine publishes it, read outside any render: levels, a pitch and a spectrum from an analyser.",
    files: ["index.ts", "levels.ts"],
    modules: ["model"],
  },
  sources: {
    dependencies: [],
    description:
      "What clips play, a sound or notes: their length in beats and in seconds at the tempo, where a looped clip turns, the notes a clip plays, and a sequencer track's patterns of steps, each row of its own length.",
    files: ["index.ts", "pattern.ts", "played.ts"],
    modules: ["model", "parameter", "sequence", "time"],
  },
  svelte: {
    dependencies: ["svelte"],
    description:
      "The Svelte bindings, on runes: a function for each model (`useParameter`, `useTrigger`, `useSequence`...) that gives its value and the props that bind a primitive to it.",
    files: ["index.ts"],
    modules: [
      "device",
      "gesture",
      "history",
      "parameter",
      "sequence",
      "trigger",
    ],
  },
  takes: {
    dependencies: [],
    description:
      "Take lanes: the takes recorded on a track, the comp that plays a stretch of each, and its edges moved.",
    files: ["comp.ts", "index.ts"],
    modules: ["model", "parameter", "selection", "sequence", "time", "tracks"],
  },
  time: {
    dependencies: [],
    description:
      "Time in beats: the bars of a meter, the beats at a position, a length in bars, beats and sixteenths, the places a ruler reads, and where a swung step plays.",
    files: ["index.ts"],
    modules: [],
  },
  "time-commands": {
    dependencies: [],
    description:
      "Commands over time on every track: insert, delete, cut, copy and paste a stretch of time, with the clips, the meter, the markers and the loop in it.",
    files: ["index.ts", "shift.ts"],
    modules: [
      "automation",
      "clipboard",
      "markers",
      "meter",
      "model",
      "parameter",
      "selection",
      "sequence",
      "time",
      "transport",
    ],
  },
  tracks: {
    dependencies: [],
    description:
      "The tracks: their groups, their lanes, takes and automation lanes, their heights, names and colours, mute, solo and arm, and where each parameter stands with no automation line, as a mixer sets it.",
    files: ["groups.ts", "index.ts"],
    modules: [
      "automation",
      "chain",
      "model",
      "parameter",
      "selection",
      "sequence",
      "sources",
    ],
  },
  transport: {
    dependencies: ["@ui-sdk/core"],
    description:
      "The transport as a model: play and stop, the position, the loop, the metronome and the count-in, what runs on play and at the end, the player it drives, and its keys over the page.",
    files: ["index.ts", "keys.ts"],
    modules: ["meter", "model", "parameter", "time"],
  },
  trigger: {
    dependencies: ["@ui-sdk/core"],
    description:
      "A trigger of notes: pitches pressed and released by the pointer, the computer's keys, MIDI keys or a sustain pedal, and said to an agent.",
    files: [
      "computer-keys.ts",
      "index.ts",
      "midi-keys.ts",
      "said.ts",
      "sustain.ts",
    ],
    modules: ["model", "parameter"],
  },
  view: {
    dependencies: [],
    description:
      "The arrangement's view: the stretch of time and the tracks shown, the zoom, the tracks folded, the clip it follows, and whether it follows the playhead.",
    files: ["fold.ts", "follow.ts", "index.ts"],
    modules: ["model", "parameter", "sequence", "time"],
  },
  vue: {
    dependencies: ["vue"],
    description:
      "The Vue bindings: a composable for each model (`useParameter`, `useTrigger`, `useSequence`...) that gives its value and the props that bind a primitive to it.",
    files: ["index.ts"],
    modules: [
      "device",
      "gesture",
      "history",
      "parameter",
      "sequence",
      "trigger",
    ],
  },
  web: {
    dependencies: ["@ui-sdk/core"],
    description:
      "The custom element bindings: `bindParameter`, `bindTrigger`, `bindSequence` and the rest bind an element of Audio UI or ui-sdk to a model, with no framework.",
    files: ["index.ts"],
    modules: [
      "axis",
      "device",
      "gesture",
      "history",
      "parameter",
      "sequence",
      "trigger",
    ],
  },
};

/** Each set of modules, by the folder it is in and the prefix of its items. */
export const MODULE_SETS = {
  engine: ENGINE_MODULES,
  webgl: WEBGL_MODULES,
  models: MODELS_MODULES,
} as const;
