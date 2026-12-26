/**
 * Curated category list for the component catalog, the single hand-edited
 * source for category editorial content.
 *
 * `components.json`, `registry.json`, and `seo.json` are GENERATED from this
 * file and the `_registry.ts` modules by `bun run registry:build`, never
 * edit those JSONs by hand.
 *
 * A category listed here must have at least one catalog item carrying its
 * name (the build fails otherwise). Item tags that are not listed here
 * (e.g. `ui`, `grid`, `widget`, `sortable`) are free-form search tags, not
 * categories, they get no page, no count, no SEO.
 */

export interface CategorySeoOverrides {
  /** Defaults to `"${description} {{count}} components."` */
  description?: string;
  /** Defaults to `"Browse {{count}} ${label.toLowerCase()} components for Audio UI, built on top of shadcn/ui."` */
  intro?: string;
  /** Defaults to `label`. */
  title?: string;
}

export interface CategoryDef {
  description: string;
  /** The slug of the component's docs page, when it is not `name`. */
  docs?: string;
  label: string;
  name: string;
  seo?: CategorySeoOverrides;
}

export interface RootSeo {
  description: string;
  intro: string;
  keywords: string[];
  title: string;
}

export const rootSeo: RootSeo = {
  description:
    "Accessible, composable Audio UI components for React. {{count}} copy-ready blocks and demos covering players, faders, knobs, XY pads, and transport controls, built on top of shadcn/ui.",
  intro:
    "Browse {{count}} Audio UI components for React and Tailwind CSS. Built on shadcn/ui and @audio-ui/primitives' headless primitives, every block is copy-ready and fully compatible with your shadcn/ui setup.",
  keywords: [
    "audio ui components",
    "react audio components",
    "shadcn audio components",
    "web audio react",
    "audio player react",
    "knob component react",
    "fader component react",
    "xy pad react",
    "channel strip react",
    "shadcn/ui audio",
  ],
  title: "Audio UI Components",
};

/** Display order here is the display order everywhere. */
export const categories: CategoryDef[] = [
  {
    description:
      "Interactive envelope components for editing linear ramp breakpoints.",
    label: "Envelope",
    name: "envelope",
  },
  {
    description: "Fader components for level, gain, and mix controls.",
    label: "Fader",
    name: "fader",
  },
  {
    description:
      "Rotary knob components for continuous parameters like level, cutoff, and pan.",
    label: "Knob",
    name: "knob",
  },
  {
    description:
      "Hardware-panel pieces: LEDs, small screens, values as they read, and rocker switches.",
    docs: "lcd",
    label: "Hardware",
    name: "hardware",
  },
  {
    description:
      "Numeric fields for audio parameters: type a value, step it, or drag its label or unit to scrub it, with units and precision.",
    label: "Parameter field",
    name: "parameter-field",
  },
  {
    description:
      "Settings drawn as fields that are their sliders: a name and a value over a fill, dragged sideways or stepped with the arrows.",
    label: "Slider field",
    name: "slider-field",
  },
  {
    description:
      "Settings with a few values drawn as fields: a name and its values, the one chosen pressed in, by a press or the arrows.",
    label: "Choice field",
    name: "choice-field",
  },
  {
    description:
      "Settings on or off drawn as fields: a name and the style's switch, a press anywhere in the field toggling it.",
    label: "Switch field",
    name: "switch-field",
  },
  {
    description:
      "Settings with many values drawn as fields: a name and the value chosen, a press opening the style's menu of the values.",
    label: "Select field",
    name: "select-field",
  },
  {
    description:
      "Settings that span two values drawn as fields: a name and both ends over a fill, a press moving the nearer end.",
    label: "Range field",
    name: "range-field",
  },
  {
    description:
      "Settings that are text drawn as fields: a name and the text edited in place, or lines of text that grow.",
    label: "Text field",
    name: "text-field",
  },
  {
    description:
      "Settings that are colors drawn as fields: a name, the color as text and its swatch, a press opening a picker.",
    label: "Color field",
    name: "color-field",
  },
  {
    description:
      "Settings that are something to do drawn as fields: the field as one button, or a name and its buttons.",
    label: "Action field",
    name: "action-field",
  },
  {
    description:
      "Settings that are two to four numbers drawn as fields: a name and an axis a number, each letter scrubbed, with a link that keeps their proportions.",
    label: "Vector field",
    name: "vector-field",
  },
  {
    description:
      "Settings that are a point on two axes drawn as fields: a name and the point over a pad, edge to edge.",
    label: "XY field",
    name: "xy-field",
  },
  {
    description:
      "Settings that are an angle drawn as fields: a name, a dial that goes all the way round and the angle in degrees.",
    label: "Angle field",
    name: "angle-field",
  },
  {
    description:
      "A panel of settings drawn from their descriptions: a field per entry, folders and separators, values by key.",
    label: "Settings panel",
    name: "settings-panel",
  },
  {
    description:
      "Values that move drawn as fields, read only: a name and the latest reading over the last moments.",
    label: "Monitor field",
    name: "monitor-field",
  },
  {
    description:
      "Decibel meter components for monitoring stereo and multi-channel audio levels.",
    label: "Meter",
    name: "meter",
  },
  {
    description:
      "Mixing consoles: channel strips with pan, fader, meter, mute and solo, into a master.",
    label: "Mixer",
    name: "mixer",
  },
  {
    description:
      "Device chains: a track's effects in a row, reordered, folded, switched off and removed.",
    label: "Device chain",
    name: "device-chain",
  },
  {
    description:
      "Device browsers: a library of devices by shelf, with a search, to add one from or drag it onto a chain.",
    label: "Device browser",
    name: "device-browser",
  },
  {
    description:
      "Spectrum analyzers: the level of a sound across frequencies, live, with held peaks.",
    docs: "spectrum-analyzer",
    label: "Spectrum",
    name: "spectrum",
  },
  {
    description:
      "Dynamics devices: compressors, a limiter, a gate, a de-esser and a transient shaper, each a state, a panel, an engine and the tools an agent drives it with.",
    docs: "compressor",
    label: "Dynamics",
    name: "dynamics",
  },
  {
    description:
      "EQ and filter devices: an equalizer, a channel EQ and a filter, with a curve you drag.",
    docs: "equalizer",
    label: "EQ and filters",
    name: "eq",
  },
  {
    description:
      "Distortion devices: an overdrive, a saturator, a distortion and a bit crusher.",
    docs: "overdrive",
    label: "Distortion",
    name: "distortion",
  },
  {
    description:
      "Delay and reverb devices: echoes free or in time with the tempo, and a room.",
    docs: "delay",
    label: "Delay and reverb",
    name: "delay-reverb",
  },
  {
    description:
      "Modulation devices: a chorus, a phaser and flanger, and an auto pan.",
    docs: "chorus",
    label: "Modulation",
    name: "modulation",
  },
  {
    description: "Utility devices: gain, pan, width, mono and phase invert.",
    docs: "utility",
    label: "Utility",
    name: "utility",
  },
  {
    description:
      "Instrument devices: synths played from a pad, by pointer or by an agent.",
    docs: "pocket-synth",
    label: "Instruments",
    name: "instrument",
  },
  {
    description:
      "Tuners: the note and the pitch of a sound, live from the microphone.",
    label: "Tuner",
    name: "tuner",
  },
  {
    description:
      "Plots for drawing curves and dragging points on them: equalizers, filters and compressors.",
    label: "Plot",
    name: "plot",
  },
  {
    description:
      "Drum pad grids: strike them by pointer or keyboard, with velocity and choke groups.",
    label: "Pad",
    name: "pad",
  },
  {
    description:
      "Virtual piano keyboard components with MIDI note ranges and glissando.",
    label: "Piano",
    name: "piano",
  },
  {
    description:
      "Piano roll editors and their parts: a scale menu, note find and note edits, playback, undo and MIDI files.",
    label: "Piano roll",
    name: "piano-roll",
  },
  {
    description:
      "Synth control patterns combining knobs, XY pads, and toggles.",
    docs: "xypad",
    label: "Synth",
    name: "synth",
  },
  {
    description:
      "Step sequencer components: grids of steps to draw a pattern on, that you can hear.",
    label: "Sequencer",
    name: "sequencer",
  },
  {
    description: "Seek bars: play or pause, position and a bar to scrub on.",
    label: "Scrubber",
    name: "scrubber",
  },
  {
    description:
      "Transport controls over whatever plays: back to the start, play, record, loop, punch, the metronome and the count-in, with the position in bars and beats, the time and a seek.",
    label: "Transport",
    name: "transport",
  },
  {
    description:
      "An audio editor for one sound: transport, recording, a waveform that zooms to the samples and a device chain.",
    label: "Audio editor",
    name: "audio-editor",
  },
  {
    description:
      "Zoomable, snapping timeline components for arrangements, clip editors and piano rolls.",
    docs: "arrangement",
    label: "Timeline",
    name: "timeline",
  },
  {
    description:
      "Seekable waveform components for scrubbing and visualizing audio playback.",
    label: "Waveform",
    name: "waveform",
  },
  {
    description:
      "Two-dimensional XY pad components for filter and effect controls.",
    label: "XY Pad",
    name: "xypad",
  },
];

/**
 * How the catalog sidebar sections the categories, as the docs sidebar does.
 * Every category belongs to exactly one section, and a test fails otherwise.
 */
export const categoryGroups: { label: string; names: string[] }[] = [
  {
    label: "Elements",
    names: [
      "knob",
      "fader",
      "xypad",
      "envelope",
      "parameter-field",
      "slider-field",
      "choice-field",
      "switch-field",
      "select-field",
      "range-field",
      "text-field",
      "color-field",
      "action-field",
      "vector-field",
      "xy-field",
      "angle-field",
      "monitor-field",
      "settings-panel",
      "hardware",
      "piano",
      "pad",
      "meter",
      "waveform",
      "plot",
      "spectrum",
      "tuner",
    ],
  },
  {
    label: "Workstation",
    names: [
      "timeline",
      "audio-editor",
      "piano-roll",
      "sequencer",
      "transport",
      "scrubber",
      "mixer",
      "device-chain",
      "device-browser",
    ],
  },
  {
    label: "Devices",
    names: [
      "dynamics",
      "eq",
      "distortion",
      "delay-reverb",
      "modulation",
      "utility",
      "instrument",
      "synth",
    ],
  },
];
