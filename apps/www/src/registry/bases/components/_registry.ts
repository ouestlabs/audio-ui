import type { RegistryItem } from "shadcn/schema";
import { UI_SDK } from "../items";

export const components: RegistryItem[] = [
  {
    categories: ["synth", "hardware", "parameter-field"],
    description:
      "A small synth's panel with every audio control together: Power plays an arpeggio at the tempo through the oscillator's waveform, a low-pass filter (cutoff and resonance knobs), the gain and the transpose fields, into the master fader; the screen shows the value last touched, the LED lights on each beat",
    files: [
      {
        path: "components/synth/react/block-synth-panel.tsx",
        type: "registry:block",
      },
    ],
    name: "block-synth-panel",
    registryDependencies: [
      "@audio-ui/fader",
      "@audio-ui/knob",
      "@audio-ui/lcd",
      "@audio-ui/led",
      "@audio-ui/parameter-field",
      "@audio-ui/rocker-switch",
      "@audio-ui/value-display",
      "@audio-ui/waveform-select",
      "@audio-ui/use-master-bus",
      "@audio-ui/web-audio",
    ],
    type: "registry:block",
  },
  {
    categories: ["instrument", "synth", "piano"],
    dependencies: ["@audio-ui/icons"],
    description:
      "An instrument played and set: one of five chosen by its name, its panel drawn from its description over a keyboard the pointer, the computer's keys, a MIDI device and an agent play, its presets, Hold, the octave and the velocity in its bar, each change one step of its undo.",
    files: [
      {
        path: "components/synth/react/block-instrument.tsx",
        type: "registry:block",
      },
    ],
    name: "block-instrument",
    registryDependencies: [
      "@audio-ui/choice-menu",
      "@audio-ui/instrument-panel",
      "@audio-ui/midi-toggle",
      "@audio-ui/history-buttons",
      "@audio-ui/parameter-field",
      "@audio-ui/piano",
      "@audio-ui/instrument-controls",
      "@audio-ui/instrument-sound",
      "@audio-ui/web-audio",
      "@shadcn/button",
      "@shadcn/dropdown-menu",
      "@shadcn/popover",
      "@shadcn/toggle",
    ],
    type: "registry:block",
  },
  {
    categories: ["sequencer", "pad", "instrument"],
    description:
      "A step sequencer whose rows play anything, nine Drum Synths to start, an instrument or a recording dropped on a row: rows added, named, copied, moved by a drag, mixed and sounded, struck as pads by a pointer, the computer's keys, a MIDI device and an agent, the panel of the row chosen under them with its effects' own faces, and beside them its patterns of 1 to 64 steps, added, copied, cleared and named, one shown and played at a time, each row looping at a length of its own if it has one, played in a loop by the transport with its swing and recorded from the pads; a kit chosen by name putting its rows back, a beat its steps, each change one step of its undo.",
    files: [
      {
        path: "components/sequencer/react/block-step-sequencer.tsx",
        type: "registry:block",
      },
    ],
    name: "block-step-sequencer",
    registryDependencies: [
      "@audio-ui/choice-menu",
      "@audio-ui/history-buttons",
      "@audio-ui/midi-toggle",
      "@audio-ui/panel-controls",
      "@audio-ui/parameter-field",
      "@audio-ui/pad",
      "@audio-ui/sequencer",
      "@audio-ui/transport",
      "@audio-ui/transport-bar",
      "@audio-ui/drum-machine",
      "@audio-ui/drum-machine-sound",
      "@audio-ui/web-audio",
      "@audio-ui/knob",
      "@audio-ui/rack-panel",
      "@audio-ui/rack",
      "@audio-ui/poly-synth-device",
      "@audio-ui/poly-synth-engine",
      "@audio-ui/mono-synth-device",
      "@audio-ui/mono-synth-engine",
      "@audio-ui/electric-piano-device",
      "@audio-ui/electric-piano-engine",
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
      "@audio-ui/fm-synth-device",
      "@audio-ui/fm-synth-engine",
      "@audio-ui/sampler-device",
      "@audio-ui/sampler-engine",
      "@audio-ui/pocket-synth-device",
      "@audio-ui/pocket-synth-engine",
      "@audio-ui/wave-shaper-device",
      "@audio-ui/wave-shaper-engine",
      "@audio-ui/reverb-device",
      "@audio-ui/reverb-engine",
      "@audio-ui/reverb-panel",
      "@audio-ui/sortable-drag",
      "@shadcn/button",
      "@shadcn/dropdown-menu",
      "@shadcn/input",
      "@shadcn/toggle",
      "@shadcn/toggle-group",
    ],
    type: "registry:block",
  },
  {
    categories: ["instrument", "synth", "xypad"],
    dependencies: [],
    description:
      "A synth you can plug in: its state, a panel that draws and plays it and a Web Audio engine that makes the sound, each its own file. Press the pad: pitch goes across, the filter cutoff up",
    files: [
      {
        path: "components/device/react/block-pocket-synth.tsx",
        type: "registry:block",
      },
    ],
    name: "block-pocket-synth",
    registryDependencies: [
      "@audio-ui/pocket-synth-panel",
      "@audio-ui/pocket-synth-device",
      "@audio-ui/pocket-synth-engine",
      "@audio-ui/use-device-engines",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
    ],
    type: "registry:block",
  },
  {
    categories: ["instrument", "synth", "piano"],
    dependencies: [],
    description:
      "An eighties polyphonic synth you can plug in: its state, a panel that draws and plays it and a Web Audio engine that makes the sound, each its own file, eight voices for chords. Play the keyboard, or a MIDI keyboard",
    files: [
      {
        path: "components/device/react/block-poly-synth.tsx",
        type: "registry:block",
      },
    ],
    name: "block-poly-synth",
    registryDependencies: [
      "@audio-ui/poly-synth-panel",
      "@audio-ui/poly-synth-device",
      "@audio-ui/poly-synth-engine",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-midi-input",
      "@audio-ui/use-polyphony",
    ],
    type: "registry:block",
  },
  {
    categories: ["instrument", "synth", "piano"],
    dependencies: [],
    description:
      "A monophonic analog synth you can plug in: its state, a panel that draws and plays it and a Web Audio engine that makes the sound, each its own file, one note at a time that glides to the next. Play the keyboard, or a MIDI keyboard",
    files: [
      {
        path: "components/device/react/block-mono-synth.tsx",
        type: "registry:block",
      },
    ],
    name: "block-mono-synth",
    registryDependencies: [
      "@audio-ui/mono-synth-panel",
      "@audio-ui/mono-synth-device",
      "@audio-ui/mono-synth-engine",
      "@audio-ui/use-device-engines",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-midi-input",
    ],
    type: "registry:block",
  },
  {
    categories: ["instrument", "synth", "piano"],
    dependencies: [],
    description:
      "A tonewheel organ you can plug in: its state, a panel that draws and plays it and a Web Audio engine that makes the sound, each its own file, eight voices for chords. Play the keyboard, or a MIDI keyboard",
    files: [
      {
        path: "components/device/react/block-organ.tsx",
        type: "registry:block",
      },
    ],
    name: "block-organ",
    registryDependencies: [
      "@audio-ui/organ-panel",
      "@audio-ui/organ-device",
      "@audio-ui/organ-engine",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-midi-input",
      "@audio-ui/use-polyphony",
    ],
    type: "registry:block",
  },
  {
    categories: ["instrument", "synth", "piano"],
    dependencies: [],
    description:
      "A string machine you can plug in: its state, a panel that draws and plays it and a Web Audio engine that makes the sound, each its own file, eight voices for chords. Play the keyboard, or a MIDI keyboard",
    files: [
      {
        path: "components/device/react/block-string-machine.tsx",
        type: "registry:block",
      },
    ],
    name: "block-string-machine",
    registryDependencies: [
      "@audio-ui/string-machine-panel",
      "@audio-ui/string-machine-device",
      "@audio-ui/string-machine-engine",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-midi-input",
      "@audio-ui/use-polyphony",
    ],
    type: "registry:block",
  },
  {
    categories: ["instrument", "synth", "piano"],
    dependencies: [],
    description:
      "A tape-replay keyboard you can plug in: its state, a panel that draws and plays it and a Web Audio engine that makes the sound, each its own file, eight keys for chords. Play its 35 keys, or a MIDI keyboard from G2 to F5",
    files: [
      {
        path: "components/device/react/block-tape-keys.tsx",
        type: "registry:block",
      },
    ],
    name: "block-tape-keys",
    registryDependencies: [
      "@audio-ui/tape-keys-panel",
      "@audio-ui/tape-keys-device",
      "@audio-ui/tape-keys-engine",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-midi-input",
      "@audio-ui/use-polyphony",
    ],
    type: "registry:block",
  },
  {
    categories: ["instrument", "synth", "piano"],
    dependencies: [],
    description:
      "A plucked guitar: its panel and its engine, eight strings for chords, played from the keyboard or a MIDI keyboard.",
    files: [
      {
        path: "components/device/react/block-guitar.tsx",
        type: "registry:block",
      },
    ],
    name: "block-guitar",
    registryDependencies: [
      "@audio-ui/guitar-panel",
      "@audio-ui/guitar-device",
      "@audio-ui/guitar-engine",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-midi-input",
      "@audio-ui/use-polyphony",
    ],
    type: "registry:block",
  },
  {
    categories: ["instrument", "synth", "pad"],
    dependencies: [],
    description:
      "A synthesized drum: its panel and its engine, struck from its pad, a MIDI keyboard or a pad controller, as hard as you like.",
    files: [
      {
        path: "components/device/react/block-drum-synth.tsx",
        type: "registry:block",
      },
    ],
    name: "block-drum-synth",
    registryDependencies: [
      "@audio-ui/drum-synth-panel",
      "@audio-ui/drum-synth-device",
      "@audio-ui/drum-synth-engine",
      "@audio-ui/use-device-engines",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-midi-input",
      "@audio-ui/web-audio",
    ],
    type: "registry:block",
  },
  {
    categories: ["instrument", "synth", "piano"],
    dependencies: [],
    description:
      "An eighties four-operator FM synth you can plug in: its state, a panel that draws and plays it and a Web Audio engine that makes the sound, each its own file, eight voices for chords. Play the keyboard, or a MIDI keyboard",
    files: [
      {
        path: "components/device/react/block-fm-synth.tsx",
        type: "registry:block",
      },
    ],
    name: "block-fm-synth",
    registryDependencies: [
      "@audio-ui/fm-synth-panel",
      "@audio-ui/fm-synth-device",
      "@audio-ui/fm-synth-engine",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-midi-input",
      "@audio-ui/use-polyphony",
    ],
    type: "registry:block",
  },
  {
    categories: ["instrument", "pad"],
    dependencies: [],
    description:
      "A slice sampler you can plug in: its state, a panel that draws and plays it and a Web Audio engine that makes the sound, each its own file. Strike its sixteen pads, play a MIDI keyboard from C2, or drop an audio file on it",
    files: [
      {
        path: "components/device/react/block-sampler.tsx",
        type: "registry:block",
      },
    ],
    name: "block-sampler",
    registryDependencies: [
      "@audio-ui/sampler-panel",
      "@audio-ui/sampler-device",
      "@audio-ui/sampler-engine",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-midi-input",
      "@audio-ui/use-polyphony",
      "@audio-ui/web-audio",
    ],
    type: "registry:block",
  },
  {
    categories: ["instrument", "piano"],
    dependencies: [],
    description:
      "A tine electric piano you can plug in: its state, a panel that draws and plays it and a Web Audio engine that makes the sound, each its own file, ten voices for chords. Play the keyboard, or a MIDI keyboard: a hard key barks and pings",
    files: [
      {
        path: "components/device/react/block-electric-piano.tsx",
        type: "registry:block",
      },
    ],
    name: "block-electric-piano",
    registryDependencies: [
      "@audio-ui/electric-piano-panel",
      "@audio-ui/electric-piano-device",
      "@audio-ui/electric-piano-engine",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-midi-input",
      "@audio-ui/use-polyphony",
    ],
    type: "registry:block",
  },
  {
    categories: ["instrument", "synth", "xypad"],
    dependencies: [],
    description:
      "A wave shaper synth you can plug in: its state, a panel that draws and plays it and a Web Audio engine that makes the sound, each its own file. Press the pad: pitch goes across, the resonance up",
    files: [
      {
        path: "components/device/react/block-wave-shaper.tsx",
        type: "registry:block",
      },
    ],
    name: "block-wave-shaper",
    registryDependencies: [
      "@audio-ui/wave-shaper-panel",
      "@audio-ui/wave-shaper-device",
      "@audio-ui/wave-shaper-engine",
      "@audio-ui/use-device-engines",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
    ],
    type: "registry:block",
  },
  {
    categories: ["fader"],
    description: "Vertical fader",
    files: [
      {
        path: "components/fader/react/fader-vertical-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "fader-vertical-demo",
    registryDependencies: ["@audio-ui/fader"],
    type: "registry:example",
  },
  {
    categories: ["fader"],
    description: "fader example, in the Vue adapter",
    files: [
      {
        path: "components/fader/vue/fader-demo.vue",
        type: "registry:example",
      },
    ],
    name: "fader-vue-demo",
    registryDependencies: ["@audio-ui/fader-element-vue"],
    type: "registry:example",
  },
  {
    categories: ["fader"],
    description: "fader example, in the Svelte adapter",
    files: [
      {
        path: "components/fader/svelte/fader-demo.svelte",
        type: "registry:example",
      },
    ],
    name: "fader-svelte-demo",
    registryDependencies: ["@audio-ui/fader-element-svelte"],
    type: "registry:example",
  },
  {
    categories: ["fader"],
    description: "fader example, in the web adapter",
    files: [
      {
        path: "components/fader/web/fader-demo.js",
        type: "registry:example",
      },
    ],
    name: "fader-web-demo",
    registryDependencies: ["@audio-ui/fader-web"],
    type: "registry:example",
  },
  {
    categories: ["fader"],
    description:
      "Pan fader filling from the center: anchored at 0 on a -1…1 range",
    files: [
      {
        path: "components/fader/react/fader-pan-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "fader-pan-demo",
    registryDependencies: ["@audio-ui/fader"],
    type: "registry:example",
  },
  {
    categories: ["hardware"],
    description: "LEDs lit by Rec and Mute, one blinking red, in three sizes",
    files: [
      {
        path: "components/hardware/react/led-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "led-demo",
    registryDependencies: ["@audio-ui/led", "@shadcn/button"],
    type: "registry:example",
  },
  {
    categories: ["hardware"],
    description:
      "Screens with a caption: a filter cutoff in kHz driven by a parameter field, a preset's name and a tempo",
    files: [
      {
        path: "components/hardware/react/lcd-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "lcd-demo",
    registryDependencies: [
      "@audio-ui/lcd",
      "@audio-ui/value-display",
      "@audio-ui/parameter-field",
    ],
    type: "registry:example",
  },
  {
    categories: ["hardware"],
    description:
      "A value of each kind: tempo, gain, cutoff, pan, mix, transpose and position",
    files: [
      {
        path: "components/hardware/react/value-display-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "value-display-demo",
    registryDependencies: ["@audio-ui/value-display"],
    type: "registry:example",
  },
  {
    categories: ["hardware"],
    description:
      "A power rocker that lights its LED, a small one laid down, and one disabled",
    files: [
      {
        path: "components/hardware/react/rocker-switch-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "rocker-switch-demo",
    registryDependencies: ["@audio-ui/rocker-switch", "@audio-ui/led"],
    type: "registry:example",
  },
  {
    categories: ["parameter-field"],
    description:
      "Parameter fields for tempo, gain, transpose and cutoff: typed, stepped, or scrubbed by their label or unit",
    files: [
      {
        path: "components/parameter-field/react/parameter-field-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "parameter-field-demo",
    registryDependencies: ["@audio-ui/parameter-field"],
    type: "registry:example",
  },
  {
    categories: ["slider-field"],
    description:
      "Slider fields for a gain, a mix, a pan from the centre and a rate: each field its slider, its name and its value over the fill",
    files: [
      {
        path: "components/slider-field/react/slider-field-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "slider-field-demo",
    registryDependencies: ["@audio-ui/slider-field"],
    type: "registry:example",
  },
  {
    categories: ["choice-field"],
    description:
      "Choice fields for a filter's slope, a detector and a curve, beside a slider field: one column of settings",
    files: [
      {
        path: "components/choice-field/react/choice-field-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "choice-field-demo",
    registryDependencies: ["@audio-ui/choice-field", "@audio-ui/slider-field"],
    type: "registry:example",
  },
  {
    categories: ["switch-field"],
    description:
      "Switch fields for a bypass, a sync to the tempo and a soft clip, beside a slider field: one column of settings",
    files: [
      {
        path: "components/switch-field/react/switch-field-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "switch-field-demo",
    registryDependencies: ["@audio-ui/switch-field", "@audio-ui/slider-field"],
    type: "registry:example",
  },
  {
    categories: ["select-field"],
    description:
      "Select fields for a filter's type and an analysis window, beside a choice field: one column of settings",
    files: [
      {
        path: "components/select-field/react/select-field-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "select-field-demo",
    registryDependencies: ["@audio-ui/select-field", "@audio-ui/choice-field"],
    type: "registry:example",
  },
  {
    categories: ["range-field"],
    description:
      "Range fields for a filter's band, a loop in bars and a velocity span: one column of settings",
    files: [
      {
        path: "components/range-field/react/range-field-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "range-field-demo",
    registryDependencies: ["@audio-ui/range-field"],
    type: "registry:example",
  },
  {
    categories: ["text-field"],
    description:
      "Text fields for a track's name, a preset's name and notes on lines that grow: one column of settings",
    files: [
      {
        path: "components/text-field/react/text-field-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "text-field-demo",
    registryDependencies: ["@audio-ui/text-field"],
    type: "registry:example",
  },
  {
    categories: ["color-field"],
    description:
      "Color fields for a track's color from a palette and a clip's color with its opacity: one column of settings",
    files: [
      {
        path: "components/color-field/react/color-field-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "color-field-demo",
    registryDependencies: ["@audio-ui/color-field"],
    type: "registry:example",
  },
  {
    categories: ["action-field"],
    description:
      "Action fields to load or clear a sample and to reset the settings, beside a switch field: one column of settings",
    files: [
      {
        path: "components/action-field/react/action-field-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "action-field-demo",
    registryDependencies: ["@audio-ui/action-field", "@audio-ui/switch-field"],
    type: "registry:example",
  },
  {
    categories: ["vector-field"],
    description:
      "Vector fields for a panner's position, a linked width and height and a stereo spread: one column of settings",
    files: [
      {
        path: "components/vector-field/react/vector-field-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "vector-field-demo",
    registryDependencies: ["@audio-ui/vector-field"],
    type: "registry:example",
  },
  {
    categories: ["xy-field"],
    description:
      "XY fields for a filter's cutoff and resonance and a surround pan: one column of settings",
    files: [
      {
        path: "components/xy-field/react/xy-field-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "xy-field-demo",
    registryDependencies: ["@audio-ui/xy-field"],
    type: "registry:example",
  },
  {
    categories: ["angle-field"],
    description:
      "Angle fields for a source's azimuth, an LFO's phase and a stereo rotation: one column of settings",
    files: [
      {
        path: "components/angle-field/react/angle-field-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "angle-field-demo",
    registryDependencies: ["@audio-ui/angle-field"],
    type: "registry:example",
  },
  {
    categories: ["settings-panel"],
    description:
      "A filter's settings drawn from their descriptions: a cutoff, a type, an LFO in a folder, a level to watch and a reset",
    files: [
      {
        path: "components/settings-panel/react/settings-panel-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "settings-panel-demo",
    registryDependencies: ["@audio-ui/settings-panel"],
    type: "registry:example",
  },
  {
    categories: ["monitor-field"],
    description:
      "Monitor fields for an LFO, the audio thread's load and a level, each read from a source: one column of settings",
    files: [
      {
        path: "components/monitor-field/react/monitor-field-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "monitor-field-demo",
    registryDependencies: ["@audio-ui/monitor-field"],
    type: "registry:example",
  },
  {
    categories: ["knob"],
    description: "Knob component example",
    files: [
      {
        path: "components/knob/react/knob-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "knob-demo",
    registryDependencies: ["@audio-ui/knob"],
    type: "registry:example",
  },
  {
    categories: ["knob"],
    description: "Knob example, in the Vue adapter",
    files: [
      {
        path: "components/knob/vue/knob-demo.vue",
        type: "registry:example",
      },
    ],
    name: "knob-vue-demo",
    registryDependencies: ["@audio-ui/knob-element-vue"],
    type: "registry:example",
  },
  {
    categories: ["knob"],
    description: "Knob example, in the Svelte adapter",
    files: [
      {
        path: "components/knob/svelte/knob-demo.svelte",
        type: "registry:example",
      },
    ],
    name: "knob-svelte-demo",
    registryDependencies: ["@audio-ui/knob-element-svelte"],
    type: "registry:example",
  },
  {
    categories: ["knob"],
    description: "Knob example, in the web adapter",
    files: [
      {
        path: "components/knob/web/knob-demo.js",
        type: "registry:example",
      },
    ],
    name: "knob-web-demo",
    registryDependencies: ["@audio-ui/knob-web"],
    type: "registry:example",
  },
  {
    categories: ["knob"],
    description:
      "Filter cutoff knob on a logarithmic scale, 20 Hz to 20 kHz, every decade the same share of the dial",
    files: [
      {
        path: "components/knob/react/knob-filter-control-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "knob-filter-control-demo",
    registryDependencies: ["@audio-ui/knob"],
    type: "registry:example",
  },
  {
    categories: ["envelope"],
    description: "Envelope size default example",
    files: [
      {
        path: "components/envelope/react/envelope-size-default-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "envelope-size-default-demo",
    registryDependencies: ["@audio-ui/envelope"],
    type: "registry:example",
  },
  {
    categories: ["envelope"],
    description: "envelope example, in the Vue adapter",
    files: [
      {
        path: "components/envelope/vue/envelope-demo.vue",
        type: "registry:example",
      },
    ],
    name: "envelope-vue-demo",
    registryDependencies: ["@audio-ui/envelope-element-vue"],
    type: "registry:example",
  },
  {
    categories: ["envelope"],
    description: "envelope example, in the Svelte adapter",
    files: [
      {
        path: "components/envelope/svelte/envelope-demo.svelte",
        type: "registry:example",
      },
    ],
    name: "envelope-svelte-demo",
    registryDependencies: ["@audio-ui/envelope-element-svelte"],
    type: "registry:example",
  },
  {
    categories: ["envelope"],
    description: "envelope example, in the web adapter",
    files: [
      {
        path: "components/envelope/web/envelope-demo.js",
        type: "registry:example",
      },
    ],
    name: "envelope-web-demo",
    registryDependencies: ["@audio-ui/envelope-web"],
    type: "registry:example",
  },
  {
    categories: ["envelope"],
    description: "Controlled envelope with a live point count",
    files: [
      {
        path: "components/envelope/react/envelope-adsr-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "envelope-adsr-demo",
    registryDependencies: ["@audio-ui/envelope"],
    type: "registry:example",
  },
  {
    categories: ["piano"],
    description: "Piano size default example",
    files: [
      {
        path: "components/piano/react/piano-size-default-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "piano-size-default-demo",
    registryDependencies: ["@audio-ui/piano", "@audio-ui/use-midi-input"],
    type: "registry:example",
  },
  {
    categories: ["piano"],
    description: "piano example, in the Vue adapter",
    files: [
      {
        path: "components/piano/vue/piano-demo.vue",
        type: "registry:example",
      },
    ],
    name: "piano-vue-demo",
    registryDependencies: ["@audio-ui/piano-element-vue"],
    type: "registry:example",
  },
  {
    categories: ["piano"],
    description: "piano example, in the Svelte adapter",
    files: [
      {
        path: "components/piano/svelte/piano-demo.svelte",
        type: "registry:example",
      },
    ],
    name: "piano-svelte-demo",
    registryDependencies: ["@audio-ui/piano-element-svelte"],
    type: "registry:example",
  },
  {
    categories: ["piano"],
    description: "piano example, in the web adapter",
    files: [
      {
        path: "components/piano/web/piano-demo.js",
        type: "registry:example",
      },
    ],
    name: "piano-web-demo",
    registryDependencies: ["@audio-ui/piano-web"],
    type: "registry:example",
  },
  {
    categories: ["piano"],
    description: "Piano lit from an external source via activeNotes",
    files: [
      {
        path: "components/piano/react/piano-active-notes-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "piano-active-notes-demo",
    registryDependencies: ["@audio-ui/piano"],
    type: "registry:example",
  },
  {
    categories: ["piano-roll", "synth"],
    description:
      "A melody in the whole piano roll: the tools of its notes in a bar, their commands in its Notes menu with their keys, a key pressed or a note drawn heard through an instrument, undo and redo, and taking back what the agent did. A transport plays it round its loop with the metronome and a playhead crossing the notes, and records the notes played into it, from the MIDI devices or an arpeggio, each pass a step. The page's agent reaches the melody, its tools, the transport and the recording.",
    files: [
      {
        path: "components/piano-roll/react/block-piano-roll.tsx",
        type: "registry:block",
      },
    ],
    name: "block-piano-roll",
    dependencies: [],
    registryDependencies: [
      "@audio-ui/note-roll",
      "@audio-ui/transport-bar",
      "@audio-ui/history-buttons",
      "@audio-ui/arrangement-player",
      "@audio-ui/note-input",
      "@audio-ui/web-audio",
      "@shadcn/select",
    ],
    type: "registry:block",
  },
  {
    categories: ["piano-roll"],
    description: "piano-roll example, in the Vue adapter",
    files: [
      {
        path: "components/piano-roll/vue/piano-roll-demo.vue",
        type: "registry:example",
      },
    ],
    name: "piano-roll-vue-demo",
    registryDependencies: ["@audio-ui/piano-roll-vue"],
    type: "registry:example",
  },
  {
    categories: ["piano-roll"],
    description: "piano-roll example, in the Svelte adapter",
    files: [
      {
        path: "components/piano-roll/svelte/piano-roll-demo.svelte",
        type: "registry:example",
      },
    ],
    name: "piano-roll-svelte-demo",
    registryDependencies: ["@audio-ui/piano-roll-svelte"],
    type: "registry:example",
  },
  {
    categories: ["piano-roll"],
    description: "piano-roll example, in the web adapter",
    files: [
      {
        path: "components/piano-roll/web/piano-roll-demo.js",
        type: "registry:example",
      },
    ],
    name: "piano-roll-web-demo",
    registryDependencies: ["@audio-ui/piano-roll-web"],
    type: "registry:example",
  },
  {
    categories: ["piano-roll"],
    dependencies: [],
    description: "A scale menu lighting the keys of the scale it picks",
    files: [
      {
        path: "components/piano-roll/react/scale-menu-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "scale-menu-demo",
    registryDependencies: [
      "@audio-ui/scale-menu",
      "@audio-ui/piano",
      "@shadcn/dropdown-menu",
    ],
    type: "registry:example",
  },
  {
    categories: ["piano-roll"],
    dependencies: [],
    description:
      "Find notes on a piano roll by pitch, scale, state, velocity, length or chance, and select them",
    files: [
      {
        path: "components/piano-roll/react/note-find-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "note-find-demo",
    registryDependencies: [
      "@audio-ui/note-find",
      "@audio-ui/piano-roll",
      "@audio-ui/timeline",
    ],
    type: "registry:example",
  },
  {
    categories: ["piano-roll"],
    dependencies: [],
    description:
      "A menu of note edits over a piano roll's selection, beside an item of its own",
    files: [
      {
        path: "components/piano-roll/react/note-edit-menu-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "note-edit-menu-demo",
    registryDependencies: [
      "@audio-ui/note-edit-menu",
      "@audio-ui/piano-roll",
      "@audio-ui/timeline",
      "@shadcn/dropdown-menu",
    ],
    type: "registry:example",
  },
  {
    categories: ["piano-roll", "synth"],
    dependencies: [],
    description:
      "A bar of notes on loop over the models: a sequence edited in a piano roll and played by a transport through the arrangement's player, which hears an edit on its next pass",
    files: [
      {
        path: "components/piano-roll/react/piano-roll-playback-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "piano-roll-playback-demo",
    registryDependencies: [
      "@audio-ui/note-roll",
      "@audio-ui/arrangement-player",
      "@audio-ui/use-play-switch",
      "@audio-ui/web-audio",
    ],
    type: "registry:example",
  },
  {
    categories: ["piano-roll"],
    dependencies: [],
    description:
      "A piano roll that exports its clip as a .mid file and imports one onto its grid, with the file's tempo",
    files: [
      {
        path: "components/piano-roll/react/piano-roll-midi-file-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "piano-roll-midi-file-demo",
    registryDependencies: [
      "@audio-ui/piano-roll",
      "@audio-ui/timeline",
      "@shadcn/button",
    ],
    type: "registry:example",
  },
  {
    categories: ["meter"],
    description: "Meter size default example",
    files: [
      {
        path: "components/meter/react/meter-size-default-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "meter-size-default-demo",
    registryDependencies: ["@audio-ui/meter", "@audio-ui/use-simulated-levels"],
    type: "registry:example",
  },
  {
    categories: ["meter"],
    description: "meter example, in the Vue adapter",
    files: [
      {
        path: "components/meter/vue/meter-demo.vue",
        type: "registry:example",
      },
    ],
    name: "meter-vue-demo",
    registryDependencies: [
      "@audio-ui/meter-element-vue",
      "@audio-ui/simulated-levels",
    ],
    type: "registry:example",
  },
  {
    categories: ["meter"],
    description: "meter example, in the Svelte adapter",
    files: [
      {
        path: "components/meter/svelte/meter-demo.svelte",
        type: "registry:example",
      },
    ],
    name: "meter-svelte-demo",
    registryDependencies: [
      "@audio-ui/meter-element-svelte",
      "@audio-ui/simulated-levels",
    ],
    type: "registry:example",
  },
  {
    categories: ["meter"],
    description: "meter example, in the web adapter",
    files: [
      {
        path: "components/meter/web/meter-demo.js",
        type: "registry:example",
      },
    ],
    name: "meter-web-demo",
    registryDependencies: ["@audio-ui/meter-web", "@audio-ui/simulated-levels"],
    type: "registry:example",
  },
  {
    categories: ["meter"],
    description:
      "A VU needle that follows the microphone when it is on, and a moving signal when it is not",
    files: [
      {
        path: "components/meter/react/needle-meter-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "needle-meter-demo",
    registryDependencies: [
      "@audio-ui/needle-meter",
      "@audio-ui/use-audio-levels",
      "@audio-ui/use-microphone",
      "@audio-ui/use-simulated-levels",
    ],
    type: "registry:example",
  },
  {
    categories: ["xypad"],
    description: "XYPad with live x/y readout",
    files: [
      {
        path: "components/xypad/react/xypad-live-value-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "xypad-live-value-demo",
    registryDependencies: ["@audio-ui/xypad"],
    type: "registry:example",
  },
  {
    categories: ["xypad"],
    description: "xypad example, in the Vue adapter",
    files: [
      {
        path: "components/xypad/vue/xypad-demo.vue",
        type: "registry:example",
      },
    ],
    name: "xypad-vue-demo",
    registryDependencies: ["@audio-ui/xypad-element-vue"],
    type: "registry:example",
  },
  {
    categories: ["xypad"],
    description: "xypad example, in the Svelte adapter",
    files: [
      {
        path: "components/xypad/svelte/xypad-demo.svelte",
        type: "registry:example",
      },
    ],
    name: "xypad-svelte-demo",
    registryDependencies: ["@audio-ui/xypad-element-svelte"],
    type: "registry:example",
  },
  {
    categories: ["xypad"],
    description: "xypad example, in the web adapter",
    files: [
      {
        path: "components/xypad/web/xypad-demo.js",
        type: "registry:example",
      },
    ],
    name: "xypad-web-demo",
    registryDependencies: ["@audio-ui/xypad-web"],
    type: "registry:example",
  },
  {
    categories: ["xypad"],
    description: "XYPad with bipolar pan/mix style ranges",
    files: [
      {
        path: "components/xypad/react/xypad-bipolar-range-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "xypad-bipolar-range-demo",
    registryDependencies: ["@audio-ui/xypad"],
    type: "registry:example",
  },
  {
    categories: ["timeline"],
    description:
      "An arrangement for a whole screen: clips of sound and of notes on tracks, a lane of markers and the loop, a lane of meter and tempo changes, take lanes to comp from, automation lanes drawn over the clips, and the clip view under it, which edits a clip's notes in a piano roll or its sound in a waveform, made by audio.js. A transport plays it all through each track's instrument, mute, solo and automation, and records sound or notes into the armed tracks, from the microphone or MIDI devices or from what is made in code, each pass a step of undo. The page's agent reaches every model: the clips, the tracks, the takes, the automation, the time, the markers, the transport and the recording.",
    files: [
      {
        path: "components/timeline/react/block-timeline.tsx",
        type: "registry:block",
      },
    ],
    meta: {
      hint: "Drag a clip to move it (Alt to copy), its edges to trim, its corners to fade; double-click the markers' lane for a marker. A track's header folds it, shows its takes and its automation, mutes, solos and arms it. Select a clip for the clip view under the tracks. Space plays, F9 records.",
    },
    name: "block-timeline",
    registryDependencies: [
      "@audio-ui/arrangement",
      "@audio-ui/choice-menu",
      "@audio-ui/history-buttons",
      "@audio-ui/transport-bar",
      "@audio-ui/arrangement-player",
      "@audio-ui/arrangement-session",
      "@audio-ui/demo-arrangement",
      "@audio-ui/keys-instrument",
      "@audio-ui/note-input",
      "@audio-ui/record-input",
      "@audio-ui/web-audio",
      "@shadcn/dropdown-menu",
    ],
    type: "registry:block",
  },
  {
    categories: ["timeline"],
    description: "timeline example, in the Vue adapter",
    files: [
      {
        path: "components/timeline/vue/timeline-demo.vue",
        type: "registry:example",
      },
    ],
    name: "timeline-vue-demo",
    registryDependencies: ["@audio-ui/timeline-vue"],
    type: "registry:example",
  },
  {
    categories: ["timeline"],
    description: "timeline example, in the Svelte adapter",
    files: [
      {
        path: "components/timeline/svelte/timeline-demo.svelte",
        type: "registry:example",
      },
    ],
    name: "timeline-svelte-demo",
    registryDependencies: ["@audio-ui/timeline-svelte"],
    type: "registry:example",
  },
  {
    categories: ["timeline"],
    description: "timeline example, in the web adapter",
    files: [
      {
        path: "components/timeline/web/timeline-demo.js",
        type: "registry:example",
      },
    ],
    name: "timeline-web-demo",
    registryDependencies: ["@audio-ui/timeline-web"],
    type: "registry:example",
  },
  {
    categories: ["waveform"],
    description:
      "A waveform drawn from its samples to seek, with a loop region to drag, markers and the time under the pointer.",
    files: [
      {
        path: "components/waveform/react/waveform-region-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "waveform-region-demo",
    registryDependencies: ["@audio-ui/waveform"],
    type: "registry:example",
  },
  {
    categories: ["waveform"],
    description:
      "A sound as an audio editor shows it: select, zoom down to the samples, the time and level rulers, a grid, markers to drag and rename, and its spectrogram.",
    files: [
      {
        path: "components/waveform/react/waveform-editor-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "waveform-editor-demo",
    registryDependencies: ["@audio-ui/waveform", "@shadcn/button"],
    type: "registry:example",
  },
  {
    categories: ["waveform"],
    description: "waveform example, in the Vue adapter",
    files: [
      {
        path: "components/waveform/vue/waveform-demo.vue",
        type: "registry:example",
      },
    ],
    name: "waveform-vue-demo",
    registryDependencies: ["@audio-ui/waveform-vue"],
    type: "registry:example",
  },
  {
    categories: ["waveform"],
    description: "waveform example, in the Svelte adapter",
    files: [
      {
        path: "components/waveform/svelte/waveform-demo.svelte",
        type: "registry:example",
      },
    ],
    name: "waveform-svelte-demo",
    registryDependencies: ["@audio-ui/waveform-svelte"],
    type: "registry:example",
  },
  {
    categories: ["waveform"],
    description: "waveform example, in the web adapter",
    files: [
      {
        path: "components/waveform/web/waveform-demo.js",
        type: "registry:example",
      },
    ],
    name: "waveform-web-demo",
    registryDependencies: ["@audio-ui/waveform-web"],
    type: "registry:example",
  },
  {
    categories: ["plot"],
    description:
      "An equalizer: drag each band to set its frequency and gain, and the curve is the response of all three",
    files: [
      {
        path: "components/plot/react/plot-demo.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      hint: "Click a band to set its type and width. Double-click empty space to add one, Delete to remove it.",
    },
    name: "plot-demo",
    dependencies: [],
    registryDependencies: [
      "@audio-ui/plot",
      "@audio-ui/knob",
      "@audio-ui/use-noise-through-eq",
      "@audio-ui/use-spectrum",
      "@shadcn/popover",
      "@shadcn/select",
    ],
    type: "registry:example",
  },
  {
    categories: ["plot"],
    description: "plot example, in the Vue adapter",
    files: [
      {
        path: "components/plot/vue/plot-demo.vue",
        type: "registry:example",
      },
    ],
    name: "plot-vue-demo",
    registryDependencies: ["@audio-ui/plot-vue"],
    type: "registry:example",
  },
  {
    categories: ["plot"],
    description: "plot example, in the Svelte adapter",
    files: [
      {
        path: "components/plot/svelte/plot-demo.svelte",
        type: "registry:example",
      },
    ],
    name: "plot-svelte-demo",
    registryDependencies: ["@audio-ui/plot-svelte"],
    type: "registry:example",
  },
  {
    categories: ["plot"],
    description: "plot example, in the web adapter",
    files: [
      {
        path: "components/plot/web/plot-demo.js",
        type: "registry:example",
      },
    ],
    name: "plot-web-demo",
    registryDependencies: ["@audio-ui/plot-web"],
    type: "registry:example",
  },
  {
    categories: ["dynamics", "plot", "knob"],
    dependencies: [],
    description:
      "A compressor you can plug in: its state, a panel that draws it and a Web Audio engine that plays it, side by side. Play a pulsing signal and turn the knobs",
    files: [
      {
        path: "components/device/react/block-compressor.tsx",
        type: "registry:block",
      },
    ],
    name: "block-compressor",
    registryDependencies: [
      "@audio-ui/compressor-panel",
      "@audio-ui/compressor-device",
      "@audio-ui/compressor-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["eq", "plot", "knob"],
    dependencies: [],
    description:
      "An equalizer you can plug in: its state, a panel that draws it with a handle on each band and an engine that plays it, side by side. Play pink noise and the spectrum behind the curve is what comes out",
    files: [
      {
        path: "components/device/react/block-equalizer.tsx",
        type: "registry:block",
      },
    ],
    name: "block-equalizer",
    registryDependencies: [
      "@audio-ui/equalizer-panel",
      "@audio-ui/equalizer-device",
      "@audio-ui/equalizer-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["delay-reverb", "plot", "knob"],
    dependencies: [],
    description:
      "A delay you can plug in: its state, a panel that draws the echoes it makes with a handle for the time and the feedback, and an engine that plays it. Play a loop through it and drag",
    files: [
      {
        path: "components/device/react/block-delay.tsx",
        type: "registry:block",
      },
    ],
    name: "block-delay",
    registryDependencies: [
      "@audio-ui/delay-panel",
      "@audio-ui/delay-device",
      "@audio-ui/delay-engine",
      "@audio-ui/demo-sound",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["delay-reverb", "plot", "knob"],
    dependencies: [],
    description:
      "A reverb you can plug in: its state, a panel that draws the tail it makes with a handle for the decay time, and an engine that plays it. Play a loop through it and drag",
    files: [
      {
        path: "components/device/react/block-reverb.tsx",
        type: "registry:block",
      },
    ],
    name: "block-reverb",
    registryDependencies: [
      "@audio-ui/reverb-panel",
      "@audio-ui/reverb-device",
      "@audio-ui/reverb-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["eq", "plot", "knob"],
    dependencies: [],
    description:
      "A filter you can plug in: its state, a panel that draws the curve it plays with a handle for the cutoff and the resonance, and an engine that plays it. Play a loop through it and drag, the spectrum behind is what comes out",
    files: [
      {
        path: "components/device/react/block-filter.tsx",
        type: "registry:block",
      },
    ],
    name: "block-filter",
    registryDependencies: [
      "@audio-ui/filter-panel",
      "@audio-ui/filter-device",
      "@audio-ui/filter-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["distortion", "plot", "knob"],
    dependencies: [],
    description:
      "A distortion you can plug in: its state, a panel that draws its transfer curve and an engine that plays it. Play a loop through it and turn the drive",
    files: [
      {
        path: "components/device/react/block-distortion.tsx",
        type: "registry:block",
      },
    ],
    name: "block-distortion",
    registryDependencies: [
      "@audio-ui/distortion-panel",
      "@audio-ui/distortion-device",
      "@audio-ui/distortion-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["modulation", "plot", "knob"],
    dependencies: [],
    description:
      "A chorus you can plug in: its state, a panel that draws the sweep of its delay and an engine that plays it. Play a loop through it and turn the rate and the depth",
    files: [
      {
        path: "components/device/react/block-chorus.tsx",
        type: "registry:block",
      },
    ],
    name: "block-chorus",
    registryDependencies: [
      "@audio-ui/chorus-panel",
      "@audio-ui/chorus-device",
      "@audio-ui/chorus-engine",
      "@audio-ui/demo-sound",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["utility", "knob"],
    dependencies: [],
    description:
      "A utility you can plug in: its state, a panel and an engine that plays it. Play a loop through it and move the pan and the width",
    files: [
      {
        path: "components/device/react/block-utility.tsx",
        type: "registry:block",
      },
    ],
    name: "block-utility",
    registryDependencies: [
      "@audio-ui/utility-panel",
      "@audio-ui/utility-device",
      "@audio-ui/utility-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["dynamics", "plot", "knob"],
    dependencies: [],
    description:
      "A limiter you can plug in: its state, a panel that draws its transfer curve with a handle on the ceiling and an engine that plays it. Play a loop through it, push the gain and pull the ceiling down",
    files: [
      {
        path: "components/device/react/block-limiter.tsx",
        type: "registry:block",
      },
    ],
    name: "block-limiter",
    registryDependencies: [
      "@audio-ui/limiter-panel",
      "@audio-ui/limiter-device",
      "@audio-ui/limiter-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["dynamics", "plot", "knob"],
    dependencies: [],
    description:
      "A gate you can plug in: its state, a panel that draws its transfer curve with a handle on the threshold and an engine that plays it. Play a loop through it and raise the threshold: the quiet parts go",
    files: [
      {
        path: "components/device/react/block-gate.tsx",
        type: "registry:block",
      },
    ],
    name: "block-gate",
    registryDependencies: [
      "@audio-ui/gate-panel",
      "@audio-ui/gate-device",
      "@audio-ui/gate-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["dynamics", "plot", "knob"],
    dependencies: [],
    description:
      "An expander you can plug in: its state, a panel that draws its curve and an engine that plays it. Play a loop through it: downward, what falls under the threshold is turned down; upward, the peaks are lifted",
    files: [
      {
        path: "components/device/react/block-expander.tsx",
        type: "registry:block",
      },
    ],
    name: "block-expander",
    registryDependencies: [
      "@audio-ui/expander-panel",
      "@audio-ui/expander-device",
      "@audio-ui/expander-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["dynamics", "plot", "knob"],
    dependencies: [],
    description:
      "A ducker you can plug in: its state, a panel that draws the gain for the key's level and an engine that plays it. A held chord, ducked by the kick of the loop",
    files: [
      {
        path: "components/device/react/block-ducker.tsx",
        type: "registry:block",
      },
    ],
    name: "block-ducker",
    registryDependencies: [
      "@audio-ui/ducker-panel",
      "@audio-ui/ducker-device",
      "@audio-ui/ducker-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["dynamics", "plot", "knob"],
    dependencies: [],
    description:
      "A compander you can plug in: its state, a panel that draws its curve with a handle on each point and an engine that plays it. Play a loop through it and drag the points: under the straight line it turns the sound down, over it up",
    files: [
      {
        path: "components/device/react/block-compander.tsx",
        type: "registry:block",
      },
    ],
    name: "block-compander",
    registryDependencies: [
      "@audio-ui/compander-panel",
      "@audio-ui/compander-device",
      "@audio-ui/compander-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["dynamics", "plot", "knob"],
    dependencies: [],
    description:
      "An unlimiter you can plug in: its state, a panel that draws the lift for an attack's size and an engine that plays it. Play a loop through it: its flattened attacks are lifted back",
    files: [
      {
        path: "components/device/react/block-unlimiter.tsx",
        type: "registry:block",
      },
    ],
    name: "block-unlimiter",
    registryDependencies: [
      "@audio-ui/unlimiter-panel",
      "@audio-ui/unlimiter-device",
      "@audio-ui/unlimiter-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["distortion", "plot", "knob"],
    dependencies: [],
    description:
      "A saturator you can plug in: its state, a panel that draws its transfer curve and an engine that plays it. Play a loop through it, pick a curve and turn the drive",
    files: [
      {
        path: "components/device/react/block-saturator.tsx",
        type: "registry:block",
      },
    ],
    name: "block-saturator",
    registryDependencies: [
      "@audio-ui/saturator-panel",
      "@audio-ui/saturator-device",
      "@audio-ui/saturator-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["modulation", "plot", "knob"],
    dependencies: [],
    description:
      "A phaser and flanger you can plug in: its state, a panel that draws the sweep and an engine that plays it. Play a loop through it, switch the mode and turn the rate and the feedback",
    files: [
      {
        path: "components/device/react/block-phaser.tsx",
        type: "registry:block",
      },
    ],
    name: "block-phaser",
    registryDependencies: [
      "@audio-ui/phaser-panel",
      "@audio-ui/phaser-device",
      "@audio-ui/phaser-engine",
      "@audio-ui/demo-sound",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["modulation", "plot", "knob"],
    dependencies: [],
    description:
      "A photocell vibe you can plug in: its state, a panel that draws the lamp and an engine that plays it, each its own file. Play the loop and turn the speed and the intensity",
    files: [
      {
        path: "components/device/react/block-vibe.tsx",
        type: "registry:block",
      },
    ],
    name: "block-vibe",
    registryDependencies: [
      "@audio-ui/vibe-panel",
      "@audio-ui/vibe-device",
      "@audio-ui/vibe-engine",
      "@audio-ui/demo-sound",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["modulation", "plot", "knob"],
    dependencies: [],
    description:
      "An auto pan you can plug in: its state, a panel that draws the movement and an engine that plays it. Play a loop through it, pick a waveform and switch to tremolo",
    files: [
      {
        path: "components/device/react/block-auto-pan.tsx",
        type: "registry:block",
      },
    ],
    name: "block-auto-pan",
    registryDependencies: [
      "@audio-ui/auto-pan-panel",
      "@audio-ui/auto-pan-device",
      "@audio-ui/auto-pan-engine",
      "@audio-ui/demo-sound",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["eq", "plot", "knob"],
    dependencies: [],
    description:
      "A channel EQ you can plug in: its state, a panel that draws the curve with a handle on the mid band and an engine that plays it. Play a loop through it and drag, the spectrum behind is what comes out",
    files: [
      {
        path: "components/device/react/block-channel-eq.tsx",
        type: "registry:block",
      },
    ],
    name: "block-channel-eq",
    registryDependencies: [
      "@audio-ui/channel-eq-panel",
      "@audio-ui/channel-eq-device",
      "@audio-ui/channel-eq-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["distortion", "plot", "knob"],
    dependencies: [],
    description:
      "An overdrive you can plug in: its state, a panel that draws the band that reaches the clip and an engine that plays it. Play a loop through it, drag the handle and turn the drive",
    files: [
      {
        path: "components/device/react/block-overdrive.tsx",
        type: "registry:block",
      },
    ],
    name: "block-overdrive",
    registryDependencies: [
      "@audio-ui/overdrive-panel",
      "@audio-ui/overdrive-device",
      "@audio-ui/overdrive-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["dynamics", "plot", "knob"],
    dependencies: [],
    description:
      "A de-esser you can plug in: its state, a panel that draws what it does at each frequency and an engine that plays it. Play a voice through it, lower the threshold and the s sits back",
    files: [
      {
        path: "components/device/react/block-deesser.tsx",
        type: "registry:block",
      },
    ],
    name: "block-deesser",
    registryDependencies: [
      "@audio-ui/deesser-panel",
      "@audio-ui/deesser-device",
      "@audio-ui/deesser-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["dynamics", "plot", "knob"],
    dependencies: [],
    description:
      "A multiband compressor you can plug in: its state, a panel that draws the three bands and an engine that plays it. Play a loop through it and hold one band down",
    files: [
      {
        path: "components/device/react/block-multiband.tsx",
        type: "registry:block",
      },
    ],
    name: "block-multiband",
    registryDependencies: [
      "@audio-ui/multiband-panel",
      "@audio-ui/multiband-device",
      "@audio-ui/multiband-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["dynamics", "plot", "knob"],
    dependencies: [],
    description:
      "A transient shaper you can plug in: its state, a panel with a handle for the attack and the sustain and an engine that plays it. Play a loop through it and drag the handle: up for more click, left for a shorter ring",
    files: [
      {
        path: "components/device/react/block-transient.tsx",
        type: "registry:block",
      },
    ],
    name: "block-transient",
    registryDependencies: [
      "@audio-ui/transient-panel",
      "@audio-ui/transient-device",
      "@audio-ui/transient-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["utility", "plot", "knob"],
    dependencies: [],
    description:
      "A mid/side device you can plug in: its state, a panel with a handle for the mid and the side and an engine that plays it. Play a wide loop through it and take the side down",
    files: [
      {
        path: "components/device/react/block-mid-side.tsx",
        type: "registry:block",
      },
    ],
    name: "block-mid-side",
    registryDependencies: [
      "@audio-ui/mid-side-panel",
      "@audio-ui/mid-side-device",
      "@audio-ui/mid-side-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["distortion", "plot", "knob"],
    dependencies: [],
    description:
      "A redux you can plug in: its state, a panel that draws the stairs the bits make and an engine that plays it. Play a loop through it and take the bits down",
    files: [
      {
        path: "components/device/react/block-redux.tsx",
        type: "registry:block",
      },
    ],
    name: "block-redux",
    registryDependencies: [
      "@audio-ui/redux-panel",
      "@audio-ui/redux-device",
      "@audio-ui/redux-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["distortion", "plot", "knob"],
    dependencies: [],
    description:
      "A lo-fi you can plug in: its state, a panel that draws the band it leaves and an engine that plays it. Play a loop through it and turn up the wow and the crackle",
    files: [
      {
        path: "components/device/react/block-lofi.tsx",
        type: "registry:block",
      },
    ],
    name: "block-lofi",
    registryDependencies: [
      "@audio-ui/lofi-panel",
      "@audio-ui/lofi-device",
      "@audio-ui/lofi-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["eq", "plot", "fader", "knob"],
    dependencies: [],
    description:
      "A graphic EQ you can plug in: its state, a panel that draws the curve over a fader per band and an engine that plays it. Play a loop through it and pull the faders, the spectrum behind is what comes out",
    files: [
      {
        path: "components/device/react/block-graphic-eq.tsx",
        type: "registry:block",
      },
    ],
    name: "block-graphic-eq",
    registryDependencies: [
      "@audio-ui/graphic-eq-panel",
      "@audio-ui/graphic-eq-device",
      "@audio-ui/graphic-eq-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["eq", "plot", "knob"],
    dependencies: [],
    description:
      "A tilt EQ you can plug in: its state, a panel that draws the curve it tilts and an engine that plays it. Play a loop through it and turn the tilt: brighter one way, darker the other",
    files: [
      {
        path: "components/device/react/block-tilt-eq.tsx",
        type: "registry:block",
      },
    ],
    name: "block-tilt-eq",
    registryDependencies: [
      "@audio-ui/tilt-eq-panel",
      "@audio-ui/tilt-eq-device",
      "@audio-ui/tilt-eq-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["modulation", "plot", "knob"],
    dependencies: [],
    description:
      "A wah you can plug in: its state, a panel that draws the band and its travel and an engine that plays it. Play a loop through it: the louder the hit, the higher the band",
    files: [
      {
        path: "components/device/react/block-wah.tsx",
        type: "registry:block",
      },
    ],
    name: "block-wah",
    registryDependencies: [
      "@audio-ui/wah-panel",
      "@audio-ui/wah-device",
      "@audio-ui/wah-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["modulation", "plot", "knob"],
    dependencies: [],
    description:
      "A frequency shifter you can plug in: its state, a panel that draws what it does to a note and an engine that plays it. Play a loop through it and turn the shift: its harmonics stop lining up",
    files: [
      {
        path: "components/device/react/block-frequency-shifter.tsx",
        type: "registry:block",
      },
    ],
    name: "block-frequency-shifter",
    registryDependencies: [
      "@audio-ui/frequency-shifter-panel",
      "@audio-ui/frequency-shifter-device",
      "@audio-ui/frequency-shifter-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["eq", "plot", "knob"],
    dependencies: [],
    description:
      "An exciter you can plug in: its state, a panel that draws the band it excites and an engine that plays it. Play a loop through it and raise the amount: it comes forward",
    files: [
      {
        path: "components/device/react/block-exciter.tsx",
        type: "registry:block",
      },
    ],
    name: "block-exciter",
    registryDependencies: [
      "@audio-ui/exciter-panel",
      "@audio-ui/exciter-device",
      "@audio-ui/exciter-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["eq", "plot", "knob"],
    dependencies: [],
    description:
      "A bass enhancer you can plug in: its state, a panel that draws the sub it takes and where its harmonics go, and an engine that plays it. Play a loop through it on small speakers and raise the amount",
    files: [
      {
        path: "components/device/react/block-bass-enhancer.tsx",
        type: "registry:block",
      },
    ],
    name: "block-bass-enhancer",
    registryDependencies: [
      "@audio-ui/bass-enhancer-panel",
      "@audio-ui/bass-enhancer-device",
      "@audio-ui/bass-enhancer-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["modulation", "plot", "knob"],
    dependencies: [],
    description:
      "A rotary speaker you can plug in: its state, a panel that draws its two bands and an engine that plays it. Play a loop through it and switch to Fast: the rotors wind up",
    files: [
      {
        path: "components/device/react/block-rotary.tsx",
        type: "registry:block",
      },
    ],
    name: "block-rotary",
    registryDependencies: [
      "@audio-ui/rotary-panel",
      "@audio-ui/rotary-device",
      "@audio-ui/rotary-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["modulation", "plot", "knob"],
    dependencies: [],
    description:
      "A stutter you can plug in: its state, a panel that draws one interval and an engine that plays it. Play a loop through it and switch it on: it catches a slice and repeats it",
    files: [
      {
        path: "components/device/react/block-stutter.tsx",
        type: "registry:block",
      },
    ],
    name: "block-stutter",
    registryDependencies: [
      "@audio-ui/stutter-panel",
      "@audio-ui/stutter-device",
      "@audio-ui/stutter-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["utility", "plot", "knob"],
    dependencies: [],
    description:
      "A binaural panner you can plug in: its state, a panel with the head seen from above and an engine that plays it. Put headphones on, play a loop and drag the sound around the head",
    files: [
      {
        path: "components/device/react/block-binaural-panner.tsx",
        type: "registry:block",
      },
    ],
    name: "block-binaural-panner",
    registryDependencies: [
      "@audio-ui/binaural-panner-panel",
      "@audio-ui/binaural-panner-device",
      "@audio-ui/binaural-panner-engine",
      "@audio-ui/use-device-loop",
      "@audio-ui/use-demo-source",
      "@audio-ui/use-device-controls",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-device-signal",
    ],
    type: "registry:block",
  },
  {
    categories: ["mixer", "fader", "meter", "knob"],
    description:
      "A mixing console over the models: a channel for each track with its send to the reverb, its pan, its fader beside its meter, solo and mute, the reverb's return and the main channel, every meter reading its channel's own signal from the arrangement's player. An agent sets the mix and plays the loop",
    files: [
      {
        path: "components/mixer/react/block-mixer.tsx",
        type: "registry:block",
      },
    ],
    name: "block-mixer",
    dependencies: [],
    registryDependencies: [
      "@audio-ui/mixer",
      "@audio-ui/arrangement-player",
      "@audio-ui/demo-arrangement",
      "@audio-ui/poly-synth-device",
      "@audio-ui/poly-synth-engine",
      "@audio-ui/rack",
      "@audio-ui/reverb-device",
      "@audio-ui/reverb-engine",
      "@audio-ui/use-play-switch",
      "@audio-ui/web-audio",
    ],
    type: "registry:block",
  },
  {
    categories: ["device-browser"],
    description:
      "A library of devices by shelf, with a search: pick one with Enter, a double-click or the Add button, or drag it onto a chain, and see what comes back",
    files: [
      {
        path: "components/device-browser/react/block-device-browser.tsx",
        type: "registry:block",
      },
    ],
    meta: {
      hint: "Type to search every shelf, Enter to add the first device found, ArrowDown to go into the list. Double-click a device, or drag it onto the drop area.",
    },
    name: "block-device-browser",
    registryDependencies: [
      "@audio-ui/device-browser",
      "@audio-ui/device-chain",
      "@audio-ui/device-library",
    ],
    type: "registry:block",
  },
  {
    categories: ["device-chain", "knob"],
    dependencies: [],
    description:
      "A track's devices in a row over the models: move, fold, switch off or remove one, add a rack or drag a device from the library onto it, and play a loop through each device's own panel, heard through the arrangement's player. An agent adds, moves, sets and removes the devices",
    files: [
      {
        path: "components/device-chain/react/block-device-chain.tsx",
        type: "registry:block",
      },
    ],
    name: "block-device-chain",
    registryDependencies: [
      "@audio-ui/track-chain",
      "@audio-ui/arrangement-player",
      "@audio-ui/demo-arrangement",
      "@audio-ui/device-library",
      "@audio-ui/use-play-switch",
      "@audio-ui/web-audio",
      "@shadcn/button",
    ],
    type: "registry:block",
  },
  {
    categories: ["pad"],
    description:
      "Four drum pads over the models: a strike, harder near the top, strikes a trigger that sounds the drum machine's kit; the closed hat cuts the open one short",
    files: [
      {
        path: "components/pad/react/pad-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "pad-demo",
    registryDependencies: [
      "@audio-ui/pad",
      "@audio-ui/drum-machine",
      "@audio-ui/drum-machine-sound",
      "@audio-ui/web-audio",
    ],
    type: "registry:example",
  },
  {
    categories: ["pad"],
    description: "pad example, in the Vue adapter",
    files: [
      {
        path: "components/pad/vue/pad-demo.vue",
        type: "registry:example",
      },
    ],
    name: "pad-vue-demo",
    registryDependencies: [
      "@audio-ui/pad-element-vue",
      "@audio-ui/web-audio",
      "@audio-ui/drum-synthesis",
    ],
    type: "registry:example",
  },
  {
    categories: ["pad"],
    description: "pad example, in the Svelte adapter",
    files: [
      {
        path: "components/pad/svelte/pad-demo.svelte",
        type: "registry:example",
      },
    ],
    name: "pad-svelte-demo",
    registryDependencies: [
      "@audio-ui/pad-element-svelte",
      "@audio-ui/web-audio",
      "@audio-ui/drum-synthesis",
    ],
    type: "registry:example",
  },
  {
    categories: ["pad"],
    description: "pad example, in the web adapter",
    files: [
      {
        path: "components/pad/web/pad-demo.js",
        type: "registry:example",
      },
    ],
    name: "pad-web-demo",
    registryDependencies: [
      "@audio-ui/pad-web",
      "@audio-ui/web-audio",
      "@audio-ui/drum-synthesis",
    ],
    type: "registry:example",
  },
  {
    categories: ["tuner"],
    description:
      "A chromatic tuner: start it, play a note and read the nearest note, a needle on a scale of cents and the frequency, in the primary color within 5 cents, with a field for the pitch of A4",
    files: [
      {
        path: "components/tuner/react/tuner-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "tuner-demo",
    registryDependencies: ["@audio-ui/tuner"],
    type: "registry:example",
  },
  {
    categories: ["spectrum"],
    description:
      "Press play, or play a MIDI keyboard, and watch the spectrum: each note of the poly synth lights its pitch and every harmonic above it, and the peaks hold a moment",
    files: [
      {
        path: "components/spectrum/react/spectrum-analyzer-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "spectrum-analyzer-demo",
    registryDependencies: [
      "@audio-ui/spectrum-analyzer",
      "@audio-ui/use-master-bus",
      "@audio-ui/use-midi-input",
      "@audio-ui/use-play-switch",
      "@audio-ui/use-spectrum",
      "@audio-ui/keys-instrument",
      "@audio-ui/web-audio",
    ],
    type: "registry:example",
  },
  {
    dependencies: ["@audio-ui/icons"],
    categories: ["sequencer"],
    description:
      "A drum pattern over the models: a row of steps per pad of the drum machine's kit, held by a sequence and played in a loop by a transport. Press a step or drag across several; the step playing is marked",
    files: [
      {
        path: "components/sequencer/react/sequencer-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "sequencer-demo",
    registryDependencies: [
      "@audio-ui/sequencer",
      "@audio-ui/drum-machine",
      "@audio-ui/drum-machine-sound",
      "@audio-ui/web-audio",
      "@shadcn/button",
    ],
    type: "registry:example",
  },
  {
    categories: ["sequencer"],
    description: "sequencer example, in the Vue adapter",
    files: [
      {
        path: "components/sequencer/vue/sequencer-demo.vue",
        type: "registry:example",
      },
    ],
    name: "sequencer-vue-demo",
    registryDependencies: [
      "@audio-ui/sequencer-element-vue",
      "@audio-ui/web-audio",
      "@audio-ui/drum-synthesis",
      "@audio-ui/step-player",
    ],
    type: "registry:example",
  },
  {
    categories: ["sequencer"],
    description: "sequencer example, in the Svelte adapter",
    files: [
      {
        path: "components/sequencer/svelte/sequencer-demo.svelte",
        type: "registry:example",
      },
    ],
    name: "sequencer-svelte-demo",
    registryDependencies: [
      "@audio-ui/sequencer-element-svelte",
      "@audio-ui/web-audio",
      "@audio-ui/drum-synthesis",
      "@audio-ui/step-player",
    ],
    type: "registry:example",
  },
  {
    categories: ["sequencer"],
    description: "sequencer example, in the web adapter",
    files: [
      {
        path: "components/sequencer/web/sequencer-demo.js",
        type: "registry:example",
      },
    ],
    name: "sequencer-web-demo",
    registryDependencies: [
      "@audio-ui/sequencer-web",
      "@audio-ui/web-audio",
      "@audio-ui/drum-synthesis",
      "@audio-ui/step-player",
    ],
    type: "registry:example",
  },
  {
    categories: ["scrubber"],
    dependencies: [],
    description:
      "A bar to seek on, with play or pause, the position and the length: a clock stands in for a player, and the bar and the time follow it",
    files: [
      {
        path: "components/scrubber/react/scrubber-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "scrubber-demo",
    registryDependencies: ["@audio-ui/scrubber"],
    type: "registry:example",
  },
  {
    categories: ["transport"],
    description:
      "The transport over a clock standing in for an engine: back to the start, play or pause, a four-bar loop, the metronome's needle swinging on the beat, the position in bars, beats and sixteenths, the time and a seek, with the tempo, the signature and the metronome's rhythm at the end of the bar",
    files: [
      {
        path: "components/transport/react/transport-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "transport-demo",
    dependencies: [],
    registryDependencies: ["@audio-ui/transport"],
    type: "registry:example",
  },
  {
    categories: ["transport"],
    dependencies: ["@audio-ui/icons"],
    description: "transport example, in the Vue adapter",
    files: [
      {
        path: "components/transport/vue/transport-demo.vue",
        type: "registry:example",
      },
    ],
    name: "transport-vue-demo",
    registryDependencies: ["@audio-ui/transport-vue"],
    type: "registry:example",
  },
  {
    categories: ["transport"],
    dependencies: ["@audio-ui/icons"],
    description: "transport example, in the Svelte adapter",
    files: [
      {
        path: "components/transport/svelte/transport-demo.svelte",
        type: "registry:example",
      },
    ],
    name: "transport-svelte-demo",
    registryDependencies: ["@audio-ui/transport-svelte"],
    type: "registry:example",
  },
  {
    categories: ["transport"],
    dependencies: ["@audio-ui/icons"],
    description: "transport example, in the web adapter",
    files: [
      {
        path: "components/transport/web/transport-demo.js",
        type: "registry:example",
      },
    ],
    name: "transport-web-demo",
    registryDependencies: ["@audio-ui/transport-web"],
    type: "registry:example",
  },
  {
    categories: ["audio-editor"],
    description:
      "A sound's facts as parts: its level in the measure you pick, its sample rate and its channels, each a menu that says what to convert it to",
    files: [
      {
        path: "components/audio-editor/react/sound-readouts-readouts-demo.tsx",
        type: "registry:example",
      },
    ],
    name: "sound-readouts-demo",
    registryDependencies: ["@audio-ui/sound-readouts"],
    type: "registry:example",
  },
  {
    categories: ["audio-editor", "waveform"],
    description:
      "An audio editor over one sound: audio.js opens it from a script, a sample of its own until another is opened from the sound's name (a file, an empty sound, or one of audio.js's generators: a tone, noise, a sweep, a pluck, a bell, a kick, a game sound, a click track) or a file is dropped on the editor, and each edit made on the waveform (a level, a fade, a cut, a length, a pitch, a paste, a take from the microphone) is a line of that script, made again and heard. The bar is one row: the transport plays, loops and records it, the sound's name at its end, then Edit…, undo and redo, Before, Save and the code, which go into the transport's ⋯ where the row has no room for them, Edit… staying; Edit… is audio.js's list of edits, a search over every edit audio.js makes, each with its glyph and its values: Suggested (or what one does to the selection), Recipes (the automatic edit, then a goal's whole chain each) and a row a kind (silence, level, filter, dynamics, repair, time and pitch, effect, color, reverb, space) opening its edits, a row's value dragged across to set it, each pressed made over the selection or all of the sound; the pause under the pointer shows its length; a right-click on the sound offers its edits, with their keys, and audio.js's processes of a stretch (Normalize, the clicks taken out, a stretch rebuilt from around it). Before plays the sound as it was, at the loudness of the edits; Save encodes the sound as audio.js made it in the format picked from its menu (WAV, FLAC, MP3, OGG or AIFF) and downloads it; the code shows its script beside the sound, highlighted, CodeMirror taking its place once it is reached for: typed in, the sound follows a moment after typing stops, a dot offering audio.js's calls by kind, what is wrong marked where it stands, Cmd/Ctrl + Z stepping through the same history as every edit. Under the sound, a status bar as audio.js's, each value a popup: its level (peak, RMS or loudness), its rate (resampled to a common rate or one written in) and its channels (mixed down or up, swapped, a side's polarity flipped), their facts pointed at, then the view. Every edit is a step of undo",
    files: [
      {
        path: "components/audio-editor/react/block-audio-editor.tsx",
        type: "registry:block",
      },
    ],
    meta: {
      hint: "Select a stretch of the sound: its corners fade it, its pill sets its level, a drag moves it, Alt and a drag on its end changes its length. Delete takes it out, K keeps it alone, Cmd/Ctrl + C, X and V copy, cut and paste, M puts a marker. Right-click the sound for its edits, Normalize and the clicks taken out; E or Edit… finds any of audio.js's edits, a recipe or a kind's edits, over the selection or all of the sound; drag a row's value across to set it before pressing the row. Hold the caret to hear a moment. Space plays and pauses, L loops, F9 records, Cmd/Ctrl + Z undoes. Press the sound's name for a file, an empty sound, audio.js's chime or one of audio.js's generators, or drop an audio file on the editor; its script and files are there again at the next visit. B hears it before the edits, Save downloads it, the code button shows its script beside the sound: type in it, a dot offers the calls, Escape gives the keys back to the sound; the share button over it copies a link that opens the script. Point at the level, the rate or the channels for their facts, press them to change them; the glyph at the end of the status bar switches the view.",
    },
    name: "block-audio-editor",
    dependencies: ["@audio-ui/icons", `@ui-sdk/core@${UI_SDK}`],
    registryDependencies: [
      "@audio-ui/choice-menu",
      "@audio-ui/history-buttons",
      "@audio-ui/transport",
      "@audio-ui/use-tanstack-highlighted-code",
      "@audio-ui/waveform",
      "@audio-ui/audio-editor",
      "@audio-ui/audio-editor-sound",
      "@audio-ui/audio-export",
      "@audio-ui/demo-samples",
      "@audio-ui/script-document",
      "@audio-ui/script-editor",
      "@audio-ui/choice-field",
      "@audio-ui/select-field",
      "@audio-ui/slider-field",
      "@audio-ui/sortable-drag",
      "@audio-ui/switch-field",
      "@audio-ui/web-audio",
      "@shadcn/button",
      "@shadcn/button-group",
      "@shadcn/code-block",
      "@shadcn/command",
      "@shadcn/context-menu",
      "@shadcn/dropdown-menu",
      "@shadcn/input-group",
      "@shadcn/kbd",
      "@shadcn/popover",
      "@shadcn/tabs",
      "@shadcn/toggle",
      "@shadcn/tooltip",
    ],
    type: "registry:block",
  },
];
