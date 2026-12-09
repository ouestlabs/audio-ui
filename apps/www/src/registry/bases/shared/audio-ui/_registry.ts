import type { RegistryItem } from "shadcn/schema";
import { styledItems, UI_SDK } from "../../items";
import { HARDWARE_CSS } from "./skins/hardware-css.ts";
import { NEU_CSS } from "./skins/neu-css.ts";

/** How an envelope refuses a point: the styles' own keyframes, which an install has no other way to get. */
export const ENVELOPE_SHAKE = {
  "@keyframes envelope-shake": {
    "0%": {
      "animation-timing-function": "cubic-bezier(0.22, 1, 0.36, 1)",
      translate: "0 0",
    },
    "28.57%": {
      "animation-timing-function": "cubic-bezier(0.22, 1, 0.36, 1)",
      translate: "6px 0",
    },
    "57.14%": {
      "animation-timing-function": "cubic-bezier(0.22, 1, 0.36, 1)",
      translate: "-6px 0",
    },
    "78.57%": {
      "animation-timing-function": "cubic-bezier(0.22, 1, 0.36, 1)",
      translate: "4px 0",
    },
    "100%": { translate: "0 0" },
  },
};

export const audioUi: RegistryItem[] = [
  ...styledItems(
    "knob",
    "Knob",
    "A rotary control for one parameter: a dial, its arc, a needle, graduations and a readout."
  ),
  ...styledItems(
    "fader",
    "Fader",
    "A linear control for one parameter: a track, its range, a ribbed thumb, graduations and a readout."
  ),
  ...styledItems(
    "meter",
    "Meter",
    "A level meter: a channel per level, its fill, a held peak and a scale in dB."
  ),
  ...styledItems(
    "xypad",
    "XYPad",
    "A two-dimensional control for two parameters at once: a pad, its grid, a crosshair, a cursor and a value display."
  ),
  ...styledItems(
    "envelope",
    "Envelope",
    "An editor for a breakpoint ramp: a frame with its grid, the curve and the area under it, a point to drag at each breakpoint and a handle to bend each segment."
  ),
  ...styledItems(
    "pad",
    ["Pad", "PadItem"],
    "A grid of pads to strike, each sounding while held and flashing as hard as it was struck."
  ),
  ...styledItems(
    "sequencer",
    "Sequencer",
    "A step sequencer: a row of steps per sound, the beats marked, and a bar under each row for how loud each step plays."
  ),
  // The field is ui-sdk's number input in these frameworks, with what typed-value adds: no adapter of ours under it.
  ...(["vue", "svelte"] as const).map((framework): RegistryItem => {
    const svelte = framework === "svelte";
    const type = svelte
      ? ("registry:component" as const)
      : ("registry:ui" as const);
    const file = `ParameterField.${framework}`;
    return {
      categories: ["parameter-field", framework],
      dependencies: [
        `@ui-sdk/core@${UI_SDK}`,
        `@ui-sdk/${framework}@${UI_SDK}`,
        ...(svelte ? [] : ["vue"]),
      ],
      description: `A parameter's value as a field: type it, in its unit too (2k, 2 kHz), step it with the arrows, drag its label or unit to scrub it, or double click them to return to its default. Its ${framework} component, ui-sdk's number input drawn by the element's sheet.`,
      files: [
        {
          path: `audio-ui/elements/${framework}/${file}`,
          target: `${svelte ? "~/src/lib/components/" : "components/"}audio-ui/parameter-field/${file}`,
          type,
        },
        // A Svelte project keeps it under `$lib`: the field ships it, where the Vue one asks for its item.
        ...(svelte
          ? [
              {
                path: "primitives/typed-value.ts",
                target: "~/src/lib/components/audio-ui/typed-value.ts",
                type,
              },
            ]
          : []),
      ],
      name: `parameter-field-element-${framework}`,
      type,
    };
  }),
  ...styledItems(
    "piano",
    "Piano",
    "A piano keyboard to play with the pointer or the keys: its white and black keys, lit while held."
  ),
  {
    css: HARDWARE_CSS,
    dependencies: [],
    description:
      "The Hardware skin: a matte body, dark inset screens and one accent, as tokens and materials on .skin-hardware. The knob, the fader, the meter, the XY pad, the envelope, the pads, the piano and the device panels inside it are drawn from their own parts, in every framework: a capped knob with a printed scale, a ribbed fader cap in a narrow slot, a meter lit in segments, screens for the pad and the envelope, caps to strike, ivory and ebony keys.",
    files: [],
    name: "skin-hardware",
    registryDependencies: [],
    type: "registry:ui",
  },
  {
    css: NEU_CSS,
    dependencies: [],
    description:
      "The Neu skin: one material lit from above, as tokens and materials on .skin-neu derived from its shade. The knob, the fader, the meter, the XY pad, the envelope, the pads, the piano and the device panels inside it are drawn from their own parts, in every framework, pushed up out of the surface or pressed into it.",
    files: [],
    name: "skin-neu",
    registryDependencies: [],
    type: "registry:ui",
  },
  {
    dependencies: [],
    description:
      "An editor for a breakpoint ramp, such as an ADSR shape or an automation curve.",
    files: [
      {
        path: "audio-ui/elements/envelope.tsx",
        type: "registry:ui",
      },
    ],
    css: ENVELOPE_SHAKE,
    name: "envelope",
    registryDependencies: ["@audio-ui/envelope-react"],
    type: "registry:ui",
  },
  {
    dependencies: [],
    description:
      "A track's automation over its lane in a timeline: an envelope along the whole arrangement, under the same zoom and scroll as the clips, whose line and points alone take the pointer.",
    files: [
      {
        path: "audio-ui/elements/automation-envelope.tsx",
        type: "registry:ui",
      },
    ],
    css: ENVELOPE_SHAKE,
    name: "automation-envelope",
    registryDependencies: ["@audio-ui/envelope-react"],
    type: "registry:ui",
  },
  {
    description:
      "A clip's recording drawn on a canvas, a column per pixel of the screen, as its clip plays it: looped, reversed, warped. It draws only what the view shows, and a zoom in the frame it happens.",
    files: [
      {
        path: "audio-ui/elements/clip-waveform.tsx",
        type: "registry:ui",
      },
    ],
    name: "clip-waveform",
    registryDependencies: ["@audio-ui/arrangement"],
    type: "registry:ui",
  },
  {
    categories: ["audio-editor"],
    dependencies: [],
    description:
      "The waveforms of a lane's clips on one canvas and one WebGL context, drawn on the GPU by gl-waveform: the exact lowest and highest sample of every pixel column with the RMS inside, a line through the samples zoomed in, however long the recording. Plain, or as the three bands of the sound one over the other, the lows warm and the highs cool. Nothing without WebGL 2",
    files: [
      {
        path: "audio-ui/elements/waveform-lane.tsx",
        type: "registry:ui",
      },
    ],
    name: "waveform-lane",
    type: "registry:ui",
  },
  {
    dependencies: [],
    description:
      "The spectrograms of a lane's clips on one canvas and one WebGL context, computed on the GPU at every zoom by gl-spectrogram, on the frequency axis of your choice (octaves, mel, ERB or hertz), with the frequency and level under the pointer and an axis of frequency labels for the lane. It draws only what the view shows, in the text colour over the ground under it, and nothing without WebGL 2.",
    files: [
      {
        path: "audio-ui/elements/clip-spectrogram.tsx",
        type: "registry:ui",
      },
    ],
    name: "clip-spectrogram",
    type: "registry:ui",
  },
  {
    categories: ["audio-editor"],
    dependencies: [],
    description:
      "A lane's clips drawn on the GPU in the view you pick: the waveform, the waveform by band, or the spectrogram on octaves, mel, ERB or hertz with its frequency axis and the reading under the pointer. With the views labelled for a menu",
    files: [
      {
        path: "audio-ui/elements/sound-lane.tsx",
        type: "registry:ui",
      },
    ],
    name: "sound-lane",
    registryDependencies: [
      "@audio-ui/clip-spectrogram",
      "@audio-ui/waveform-lane",
    ],
    type: "registry:ui",
  },
  {
    dependencies: [],
    description:
      "A clip of an arrangement on its track's lane: move it, trim and fade it, pick a fade's curve, rename it in place and act on it from its menu. A MIDI clip draws its notes across its body; an audio clip given its recording draws its waveform on the GPU, a row a channel on a tall track, on the page's one WebGL context.",
    files: [
      {
        path: "audio-ui/elements/arranged-clip.tsx",
        type: "registry:ui",
      },
      {
        path: "hooks/arrangement/use-arranged-clips.ts",
        type: "registry:hook",
      },
    ],
    name: "arranged-clip",
    registryDependencies: [
      "@audio-ui/clip-waveform",
      "@audio-ui/waveform-lane",
      "@audio-ui/timeline",
      "@audio-ui/arrangement",
      "@audio-ui/use-arrangement",
      "@shadcn/context-menu",
    ],
    type: "registry:ui",
  },
  {
    dependencies: [],
    description:
      "Locators and time-signature changes on a timeline's lane: press one to jump there, drag it or use the arrows to move it on the grid, rename or retype it in place, delete either. With the bars of a ruler through those changes, and a hook for the commands behind them.",
    files: [
      {
        path: "audio-ui/elements/timeline-markers.tsx",
        type: "registry:ui",
      },
      {
        path: "hooks/timeline/use-timeline-markers.ts",
        type: "registry:hook",
      },
    ],
    name: "timeline-markers",
    registryDependencies: [
      "@audio-ui/timeline",
      "@audio-ui/use-arrangement",
      "@shadcn/context-menu",
    ],
    type: "registry:ui",
  },
  {
    dependencies: [],
    description:
      "A track's automation: a chooser of the parameter its lane shows, Volume or Pan, for its header, and that parameter's envelope over its lane, standing faint at the mix's value until it is drawn, with a hook for automation mode and the gains and pans moved by hand, which play their mix until enabled again.",
    files: [
      {
        path: "audio-ui/elements/track-automation.tsx",
        type: "registry:ui",
      },
      {
        path: "hooks/arrangement/use-track-automation.ts",
        type: "registry:hook",
      },
    ],
    name: "track-automation",
    registryDependencies: [
      "@audio-ui/automation-envelope",
      "@audio-ui/arrangement",
      "@audio-ui/use-arrangement",
      "@shadcn/button",
      "@shadcn/select",
    ],
    type: "registry:ui",
  },
  {
    dependencies: [],
    description:
      "A rotary control for continuous parameters, with pointer, wheel and keyboard input.",
    files: [
      {
        path: "audio-ui/elements/knob.tsx",
        type: "registry:ui",
      },
    ],
    name: "knob",
    registryDependencies: ["@audio-ui/knob-react"],
    type: "registry:ui",
  },
  {
    dependencies: [],
    description: "A linear slider for gain and other continuous parameters.",
    files: [
      {
        path: "audio-ui/elements/fader.tsx",
        type: "registry:ui",
      },
    ],
    name: "fader",
    registryDependencies: ["@audio-ui/fader-react"],
    type: "registry:ui",
  },
  {
    dependencies: [],
    description:
      "A two-dimensional control for two parameters at once, with pointer, wheel and keyboard input.",
    files: [
      {
        path: "audio-ui/elements/xypad.tsx",
        type: "registry:ui",
      },
    ],
    name: "xypad",
    registryDependencies: ["@audio-ui/xypad-react"],
    type: "registry:ui",
  },
  {
    dependencies: [],
    description:
      "A grid of drum pads struck by pointer, touch or keyboard, with velocity and choke groups.",
    files: [
      {
        path: "audio-ui/elements/pad.tsx",
        type: "registry:ui",
      },
    ],
    name: "pad",
    registryDependencies: ["@audio-ui/pad-react"],
    type: "registry:ui",
  },
  {
    dependencies: [],
    description:
      "A piano keyboard for a MIDI pitch range, played with the pointer, touch or the keyboard.",
    files: [
      {
        path: "audio-ui/elements/piano.tsx",
        type: "registry:ui",
      },
    ],
    name: "piano",
    registryDependencies: ["@audio-ui/piano-react"],
    type: "registry:ui",
  },
  {
    dependencies: [],
    description:
      "A note editor on a grid: draw, move, resize and select notes, with a playable keyboard and a velocity lane.",
    files: [
      {
        path: "audio-ui/elements/piano-roll.tsx",
        type: "registry:ui",
      },
      {
        path: "audio-ui/elements/piano-roll-parts.ts",
        type: "registry:ui",
      },
    ],
    name: "piano-roll",
    registryDependencies: [
      "@audio-ui/piano-react",
      "@audio-ui/piano-roll-react",
      "@audio-ui/timeline",
    ],
    type: "registry:ui",
  },
  {
    categories: ["piano"],
    dependencies: [],
    description:
      "A menu that picks a root and a scale and turns the scale on or off, in parts you place, beside items of your own; one part offers the keys the notes are likeliest in (by @audio/mir-key).",
    files: [
      {
        path: "audio-ui/elements/scale-menu.tsx",
        type: "registry:ui",
      },
    ],
    name: "scale-menu",
    registryDependencies: ["@shadcn/button", "@shadcn/dropdown-menu"],
    type: "registry:ui",
  },
  {
    categories: ["audio-editor", "waveform"],
    dependencies: [],
    description:
      "The Process menu's items over a sound's samples, in groups you place in a menu of your own: Structure (Reverse, Repeat, Add silence), Level and tone (Normalize, Pan, Dither, Filter), Time and pitch (Stretch, Pitch, Speed, each by the method picked) and Repair, each an operation handed to onProcess.",
    files: [
      {
        path: "audio-ui/elements/process-menu.tsx",
        type: "registry:ui",
      },
    ],
    name: "process-menu",
    registryDependencies: [
      "@audio-ui/sound-operations",
      "@shadcn/dropdown-menu",
    ],
    type: "registry:ui",
  },
  {
    categories: ["timeline"],
    description:
      "A stretch of time selected on a lane, drawn over it: a tint with an edge, which lets the pointer through to what is under it.",
    files: [
      {
        path: "audio-ui/elements/time-selection.tsx",
        type: "registry:ui",
      },
    ],
    name: "time-selection",
    type: "registry:ui",
  },
  {
    categories: ["audio-editor", "timeline"],
    dependencies: [],
    description:
      "A selection drawn as an audio editor's frame over a lane: its edges drag, showing their time to the millisecond, a handle in each top corner fades it in and out along a curve, and a line across it sets its level, each taking effect as it lets go.",
    files: [
      {
        path: "audio-ui/elements/selection-frame.tsx",
        type: "registry:ui",
      },
    ],
    name: "selection-frame",
    registryDependencies: ["@audio-ui/timeline"],
    type: "registry:ui",
  },
  {
    categories: ["piano"],
    dependencies: [],
    description:
      "Finds notes by what they are: a pitch, ranges of velocity, length and chance, in or out of the scale, active or not, every few, or the rest. A form, or the form in a popover.",
    files: [
      {
        path: "audio-ui/elements/note-find.tsx",
        type: "registry:ui",
      },
    ],
    name: "note-find",
    registryDependencies: [
      "@shadcn/button",
      "@shadcn/input",
      "@shadcn/popover",
      "@shadcn/select",
      "@shadcn/checkbox",
    ],
    type: "registry:ui",
  },
  {
    categories: ["audio-editor"],
    description:
      "The row of a sound's facts under its waveform, as parts: SoundLevel shows its peak, RMS or loudness with the others one click away, SoundRate its sample rate with the rates to resample to, SoundChannels its channels with the layouts to mix to (mono, stereo, 5.1, 7.1), and SoundReadout a plain value beside them. Controlled: the menus send the rate or the layout picked",
    files: [
      {
        path: "audio-ui/elements/sound-readouts.tsx",
        type: "registry:ui",
      },
    ],
    name: "sound-readouts",
    dependencies: [],
    registryDependencies: ["@shadcn/dropdown-menu"],
    type: "registry:ui",
  },
  {
    categories: ["audio-editor"],
    dependencies: [],
    description:
      "What a sound was read as, in a dialog: its loudness and true peak, its key and tempo when it has them, and each of ACX's audiobook requirements with whether the sound meets it. Controlled: it is open while a report is set",
    files: [
      {
        path: "audio-ui/elements/sound-report.tsx",
        type: "registry:ui",
      },
    ],
    name: "sound-report",
    registryDependencies: ["@shadcn/dialog"],
    type: "registry:ui",
  },
  {
    categories: ["transport"],
    description:
      "The settings of an export in a dialog: the file's format, its bit depth or bitrate, and its level, left as it is, brought to its peak, or to a loudness target for streaming, podcasts or broadcast. Controlled: Export sends the settings",
    files: [
      {
        path: "audio-ui/elements/export-dialog.tsx",
        type: "registry:ui",
      },
    ],
    name: "export-dialog",
    registryDependencies: [
      "@audio-ui/audio-export",
      "@shadcn/button",
      "@shadcn/dialog",
      "@shadcn/select",
    ],
    type: "registry:ui",
  },
  {
    categories: ["piano"],
    dependencies: [],
    description:
      "A menu of commands over a piano roll's notes (split, join, quantize, legato, time commands, transposing, fit to scale, chance, velocity), with their keys: items and submenus you place, beside items of your own, or in a right-click's menu. The commands come as data in lib/note-edits, to run from keys or a toolbar too.",
    files: [
      {
        path: "audio-ui/elements/note-edit-menu.tsx",
        type: "registry:ui",
      },
      {
        path: "lib/notes/note-edits.ts",
        type: "registry:lib",
      },
    ],
    name: "note-edit-menu",
    registryDependencies: ["@shadcn/button", "@shadcn/dropdown-menu"],
    type: "registry:ui",
  },
  {
    dependencies: [],
    description:
      "A chromatic tuner on its own: the nearest note with a needle on a scale of cents, a start button and a field for the pitch of A4. Also the display alone, for a tuner of another shape.",
    files: [
      {
        path: "audio-ui/elements/tuner.tsx",
        type: "registry:ui",
      },
    ],
    name: "tuner",
    registryDependencies: [
      "@audio-ui/use-microphone",
      "@audio-ui/use-pitch",
      "@shadcn/button",
      "@shadcn/input",
    ],
    type: "registry:ui",
  },
  {
    categories: ["device", "knob"],
    dependencies: [],
    description:
      "A panel for any device: a knob per number and a toggle per switch, from its descriptors, controlled by a state a host owns. Its frame, given the device's live signal, goes idle while no sound goes in, so a face's live marks give way.",
    files: [
      {
        path: "audio-ui/panels/device-panel.tsx",
        type: "registry:ui",
      },
      {
        path: "audio-ui/panels/device-faces.tsx",
        type: "registry:ui",
      },
    ],
    name: "device-panel",
    registryDependencies: [
      "@audio-ui/device-signal",
      "@audio-ui/knob",
      "@audio-ui/fader",
      "@audio-ui/waveform-select",
      "@audio-ui/filter-type-select",
      "@shadcn/toggle",
      "@shadcn/select",
    ],
    type: "registry:ui",
  },
  {
    categories: ["device-chain"],
    description:
      "A track's devices in a row, each drawn by its own panel: moved by drag or by the arrow keys, folded, switched off and removed, and a device dropped from a library where it goes. Controlled, with no audio in it.",
    files: [
      {
        path: "audio-ui/elements/device-chain.tsx",
        type: "registry:ui",
      },
    ],
    name: "device-chain",
    registryDependencies: [
      "@audio-ui/sortable-drag",
      "@shadcn/button",
      "@shadcn/context-menu",
      "@shadcn/toggle",
    ],
    type: "registry:ui",
  },
  {
    dependencies: [],
    description:
      "The face of a rack: eight macros, each with a menu that maps a parameter of a device inside or lets one go, its chains with their volume, switch and solo, and the picked chain's devices, which the host draws.",
    files: [
      {
        path: "audio-ui/panels/rack-panel.tsx",
        type: "registry:ui",
      },
    ],
    name: "rack-panel",
    registryDependencies: [
      "@audio-ui/arrangement",
      "@audio-ui/knob",
      "@shadcn/button",
      "@shadcn/dropdown-menu",
      "@shadcn/slider",
      "@shadcn/toggle",
    ],
    type: "registry:ui",
  },
  {
    dependencies: [],
    description:
      "The face of a drum rack: eight macros, sixteen pads on a bank of the 128 notes, each named for its sound and played when struck, the picked pad's voice, tune, decay and mix, a recording dropped on a pad, and the picked pad's devices, which the host draws.",
    files: [
      {
        path: "audio-ui/panels/drum-rack-panel.tsx",
        type: "registry:ui",
      },
    ],
    name: "drum-rack-panel",
    registryDependencies: [
      "@audio-ui/arrangement",
      "@audio-ui/knob",
      "@audio-ui/pad",
      "@audio-ui/rack-panel",
      "@shadcn/button",
      "@shadcn/input-group",
      "@shadcn/select",
      "@shadcn/toggle",
    ],
    type: "registry:ui",
  },
  {
    categories: ["device-browser"],
    description:
      "A library of devices by shelf, with a search: a device is added with Enter, a double-click or the Add button, or dragged to where it goes on a device chain.",
    files: [
      {
        path: "audio-ui/elements/device-browser.tsx",
        type: "registry:ui",
      },
    ],
    name: "device-browser",
    registryDependencies: [
      "@audio-ui/device-chain",
      "@shadcn/button",
      "@shadcn/input-group",
    ],
    type: "registry:ui",
  },
  {
    dependencies: [],
    description:
      "Every device's panel by the device's stable id, with the width it is drawn at in a row: what draws a track's chain from the ids a project stores, with the face each device has on its own page. Each panel loads the first time it is drawn, so a page loads only the panels of the devices it shows.",
    files: [
      {
        path: "audio-ui/device-panels.tsx",
        type: "registry:ui",
      },
    ],
    name: "device-panels",
    registryDependencies: [
      "@audio-ui/device-signal",
      "@audio-ui/auto-pan-panel",
      "@audio-ui/channel-eq-panel",
      "@audio-ui/chorus-panel",
      "@audio-ui/compressor-panel",
      "@audio-ui/deesser-panel",
      "@audio-ui/delay-panel",
      "@audio-ui/distortion-panel",
      "@audio-ui/equalizer-panel",
      "@audio-ui/filter-panel",
      "@audio-ui/gate-panel",
      "@audio-ui/limiter-panel",
      "@audio-ui/mid-side-panel",
      "@audio-ui/multiband-panel",
      "@audio-ui/overdrive-panel",
      "@audio-ui/phaser-panel",
      "@audio-ui/vibe-panel",
      "@audio-ui/pocket-synth-panel",
      "@audio-ui/poly-synth-panel",
      "@audio-ui/fm-synth-panel",
      "@audio-ui/mono-synth-panel",
      "@audio-ui/organ-panel",
      "@audio-ui/string-machine-panel",
      "@audio-ui/tape-keys-panel",
      "@audio-ui/guitar-panel",
      "@audio-ui/drum-synth-panel",
      "@audio-ui/sampler-panel",
      "@audio-ui/electric-piano-panel",
      "@audio-ui/redux-panel",
      "@audio-ui/lofi-panel",
      "@audio-ui/unlimiter-panel",
      "@audio-ui/compander-panel",
      "@audio-ui/ducker-panel",
      "@audio-ui/expander-panel",
      "@audio-ui/binaural-panner-panel",
      "@audio-ui/stutter-panel",
      "@audio-ui/rotary-panel",
      "@audio-ui/bass-enhancer-panel",
      "@audio-ui/exciter-panel",
      "@audio-ui/frequency-shifter-panel",
      "@audio-ui/wah-panel",
      "@audio-ui/graphic-eq-panel",
      "@audio-ui/tilt-eq-panel",
      "@audio-ui/reverb-panel",
      "@audio-ui/saturator-panel",
      "@audio-ui/transient-panel",
      "@audio-ui/utility-panel",
      "@audio-ui/wave-shaper-panel",
    ],
    type: "registry:ui",
  },
  {
    categories: ["device", "synth", "xypad"],
    dependencies: ["@audio-ui/icons"],
    description:
      "A row of buttons, one per waveform, each drawn as its shape: pick one. Fed by the options of a device's choice parameter.",
    files: [
      {
        path: "audio-ui/elements/waveform-select.tsx",
        type: "registry:ui",
      },
    ],
    name: "waveform-select",
    registryDependencies: ["@shadcn/toggle-group"],
    type: "registry:ui",
  },
  {
    categories: ["device", "plot"],
    dependencies: ["@audio-ui/icons"],
    description:
      "A row of buttons, one per filter type, each drawn as the response it has: low-pass, high-pass, band-pass, notch, low and high cut, low and high shelf, bell. Fed by the options of a device's choice parameter.",
    files: [
      {
        path: "audio-ui/elements/filter-type-select.tsx",
        type: "registry:ui",
      },
    ],
    name: "filter-type-select",
    registryDependencies: ["@shadcn/toggle-group"],
    type: "registry:ui",
  },
  {
    categories: ["device", "plot"],
    dependencies: ["@audio-ui/icons"],
    description:
      "A row of buttons, one per transfer curve, each drawn from the curve itself: you give it the function of each option, so the icon is what the device does and never drifts from it.",
    files: [
      {
        path: "audio-ui/elements/curve-select.tsx",
        type: "registry:ui",
      },
    ],
    name: "curve-select",
    registryDependencies: ["@shadcn/toggle-group"],
    type: "registry:ui",
  },
  {
    categories: ["device", "hooks"],
    dependencies: ["@audio-ui/icons"],
    description:
      "A play and pause button for a demo signal: the icon follows the state, the name says what pressing it does.",
    files: [
      {
        path: "audio-ui/elements/play-toggle.tsx",
        type: "registry:ui",
      },
    ],
    name: "play-toggle",
    registryDependencies: ["@shadcn/button"],
    type: "registry:ui",
  },
  {
    dependencies: [],
    description:
      "The level of a sound across frequencies, live, on a log axis in hertz, with held peaks.",
    files: [
      {
        path: "audio-ui/elements/spectrum-analyzer.tsx",
        type: "registry:ui",
      },
    ],
    name: "spectrum-analyzer",
    registryDependencies: ["@audio-ui/plot", "@audio-ui/use-spectrum"],
    type: "registry:ui",
  },
  {
    categories: ["device", "plot"],
    dependencies: [],
    description:
      "Live views of a sound over the Plot: ScopePlot, a wave held still on each cycle; SpectrumPlot, a spectrum along a log frequency axis; LevelPlot, a level over time, and a second one filled under it to compare what went in with what came out. Each follows a source without a React render.",
    files: [
      {
        path: "audio-ui/elements/signal-plot.tsx",
        type: "registry:ui",
      },
    ],
    name: "signal-plot",
    registryDependencies: ["@audio-ui/plot"],
    type: "registry:ui",
  },
  {
    categories: ["device", "plot"],
    dependencies: [],
    description:
      "Where a sound sits between the speakers, live: a goniometer of its two channels, scaled to the loudest of the last moments, over a correlation meter from -1 to 1 (StereoField), or as a layer behind another plot with the correlation in its corner (StereoFieldLayer). Painted on a canvas from a source, without a React render.",
    files: [
      {
        path: "audio-ui/elements/stereo-field.tsx",
        type: "registry:ui",
      },
    ],
    name: "stereo-field",
    type: "registry:ui",
  },
  {
    dependencies: [],
    description:
      "Curves and draggable points, for equalizers, filters and compressors.",
    files: [
      {
        path: "audio-ui/elements/plot.tsx",
        type: "registry:ui",
      },
    ],
    name: "plot",
    registryDependencies: ["@audio-ui/plot-react"],
    type: "registry:ui",
  },
  {
    cssVars: {
      dark: {
        success: "oklch(0.696 0.17 162.48)",
        warning: "oklch(0.795 0.184 86.047)",
      },
      light: {
        success: "oklch(0.696 0.17 162.48)",
        warning: "oklch(0.795 0.184 86.047)",
      },
      theme: {
        "color-success": "var(--success)",
        "color-warning": "var(--warning)",
      },
    },
    dependencies: [],
    description:
      "A level meter in decibels for one or more channels, with peak hold.",
    files: [
      {
        path: "audio-ui/elements/meter.tsx",
        type: "registry:ui",
      },
    ],
    name: "meter",
    registryDependencies: ["@audio-ui/meter-react"],
    type: "registry:ui",
  },
  {
    dependencies: [],
    description:
      "A track's level for its header: a thin vertical meter of what the engine meters on the track's channel, silent until an engine runs.",
    files: [
      {
        path: "audio-ui/elements/track-level.tsx",
        type: "registry:ui",
      },
    ],
    name: "track-level",
    registryDependencies: ["@audio-ui/meter", "@audio-ui/use-audio-levels"],
    type: "registry:ui",
  },
  {
    dependencies: [],
    description:
      "A needle meter: a dial in dB that a live level moves, with the VU or the PPM ballistics of the meter primitive. The needle turns outside React, so the dial does not re-render with the signal.",
    files: [
      {
        path: "audio-ui/elements/needle-meter.tsx",
        type: "registry:ui",
      },
    ],
    name: "needle-meter",
    type: "registry:ui",
  },
  {
    dependencies: ["@audio-ui/icons"],
    description:
      "A sound as an audio editor shows it: its real shape drawn on the GPU from its samples, or its spectrogram, to seek, zoom down to the samples, select, edit with fades, a level and moves, mark and split in tracks, with a time ruler, a level ruler, a grid, regions and markers.",
    files: [
      {
        path: "audio-ui/elements/waveform.tsx",
        type: "registry:ui",
      },
      {
        path: "audio-ui/elements/waveform-parts.ts",
        type: "registry:ui",
      },
    ],
    name: "waveform",
    registryDependencies: ["@audio-ui/waveform-react"],
    type: "registry:ui",
  },
  {
    categories: ["timeline", "waveform", "knob"],
    dependencies: [],
    description:
      "The clip view of an arrangement's audio clip: a strip with its switch and name that rolls the view up, then Clip (start, end), Loop (switch, position, length, ÷2, ×2) and Sample (Warp and its mode, Gain, Transpose, speed) boxes in bars.beats.16ths, the last two foldable, beside its source on a timeline of its own (overview, bar ruler, the stretch it plays or loops to drag, warp markers on the waveform), drawn on the GPU when the source's samples are given and WebGL 2 is there: as its waveform, by band, or as its spectrogram, from the view menu. The source is edited as in an audio editor: a bar over it with Edit, Process and View, a drag selects a stretch framed with fades and a level to drag, a right-click opens Crop, Reverse, Louder and Quieter and, given onProcess, Cut, Copy, Paste, Delete and the Process menu, with their keys; on the selection they rewrite it, with none they set the clip; processedSettings says where the clip's start, end and loop go.",
    files: [
      {
        path: "audio-ui/panels/clip-panel.tsx",
        type: "registry:ui",
      },
    ],
    name: "clip-panel",
    registryDependencies: [
      "@audio-ui/clip-waveform",
      "@audio-ui/parameter-field",
      "@audio-ui/clip-view",
      "@audio-ui/timeline",
      "@audio-ui/use-loudest",
      "@audio-ui/sound-lane",
      "@audio-ui/process-menu",
      "@audio-ui/sound-operations",
      "@audio-ui/selection-frame",
      "@audio-ui/time-selection",
      "@shadcn/button",
      "@shadcn/context-menu",
      "@shadcn/dropdown-menu",
    ],
    type: "registry:ui",
  },
  {
    categories: ["timeline"],
    dependencies: [],
    description:
      "The frame of a clip's detail view: a strip along its top (the caret that rolls the view up to it, the clip's switch, its name to rename, a status, actions), boxes of its properties beside its editor (ClipBox, foldable to a strip), rows, small toggles, position fields in bars.beats.16ths (parameter fields), and useClipPlayhead, where playback reads the clip's source from the arrangement's position.",
    files: [
      {
        path: "audio-ui/elements/clip-view.tsx",
        type: "registry:ui",
      },
    ],
    name: "clip-view",
    registryDependencies: ["@audio-ui/parameter-field", "@shadcn/button"],
    type: "registry:ui",
  },
  {
    categories: ["sequencer", "pad"],
    dependencies: [],
    description:
      "A drum clip's notes as steps, a row per pad of the drum rack that plays them: press or paint steps, sound a pad from its name, and fill a row every 2, 4 or 8 steps. The notes stay what the clip keeps, so the piano roll shows the same ones, with their velocity and chance.",
    files: [
      {
        path: "audio-ui/elements/drum-step-editor.tsx",
        type: "registry:ui",
      },
    ],
    name: "drum-step-editor",
    registryDependencies: [
      "@audio-ui/drum-steps",
      "@audio-ui/sequencer",
      "@shadcn/button",
      "@shadcn/dropdown-menu",
    ],
    type: "registry:ui",
  },
  {
    categories: ["timeline", "piano"],
    dependencies: [],
    description:
      "The clip view of an arrangement's MIDI clip, its notes first: a strip with its switch and name that rolls the view up, a column of its settings (Clip: start, end; Loop: switch, position, length, ÷2, ×2; Groove: the swing on the eighths or the sixteenths), and its piano roll (the loop brace on the ruler, keys, grid, a velocity or chance lane) or, for a drum clip, its steps, a row per pad, under a bar: Draw on the roll or Repeat on the steps, the Notes menu (the commands of note-edits by what they change, with their keys and on a right-click; no pitch commands on drums), the clip's Scale (marked on the roll's rows, with the keys the song's notes are likeliest in) and View (steps or roll, Fold, the lane). Notes are drawn a grid step at a time.",
    files: [
      {
        path: "audio-ui/panels/midi-clip-panel.tsx",
        type: "registry:ui",
      },
    ],
    name: "midi-clip-panel",
    registryDependencies: [
      "@audio-ui/arrangement",
      "@audio-ui/clip-view",
      "@audio-ui/drum-step-editor",
      "@audio-ui/knob",
      "@audio-ui/note-edit-menu",
      "@audio-ui/piano-roll",
      "@audio-ui/scale-menu",
      "@audio-ui/timeline",
      "@shadcn/button",
      "@shadcn/context-menu",
      "@shadcn/dropdown-menu",
    ],
    type: "registry:ui",
  },
  {
    dependencies: ["@audio-ui/icons"],
    description:
      "A zoomable timeline for arrangement views and editors, with a ruler that seeks, lanes and a playhead.",
    files: [
      {
        path: "audio-ui/elements/timeline.tsx",
        type: "registry:ui",
      },
    ],
    name: "timeline",
    registryDependencies: [
      "@audio-ui/timeline-react",
      "@audio-ui/arrangement",
      "@audio-ui/fader",
      "@audio-ui/knob",
      "@audio-ui/led",
      "@shadcn/button",
      "@shadcn/button-group",
      "@shadcn/context-menu",
      "@shadcn/dropdown-menu",
      "@shadcn/toggle-group",
    ],
    type: "registry:ui",
  },
  {
    description:
      "A tempo field on its own: type it, step it with the arrows, or drag its unit to scrub the value.",
    files: [
      {
        path: "audio-ui/elements/bpm-control.tsx",
        type: "registry:ui",
      },
    ],
    name: "bpm-control",
    registryDependencies: ["@audio-ui/parameter-field"],
    type: "registry:ui",
  },
  {
    dependencies: ["class-variance-authority"],
    description:
      "A status light that glows in its tone when lit and stays a dim dot when off, blinking for an armed take: recording, signal, mute.",
    files: [
      {
        path: "audio-ui/elements/led.tsx",
        type: "registry:ui",
      },
    ],
    name: "led",
    type: "registry:ui",
  },
  {
    dependencies: ["class-variance-authority"],
    description:
      "A small screen, as on a synth: the foreground as its glass and the background as lit figures, holding a reading under a caption, in light and dark alike.",
    files: [
      {
        path: "audio-ui/elements/lcd.tsx",
        type: "registry:ui",
      },
    ],
    name: "lcd",
    type: "registry:ui",
  },
  {
    dependencies: ["class-variance-authority"],
    description:
      "An audio value as it reads, in steady monospace figures: tempo, level in dB, frequency in Hz or kHz, pan, percent, semitones, time.",
    files: [
      {
        path: "audio-ui/elements/value-display.tsx",
        type: "registry:ui",
      },
    ],
    name: "value-display",
    type: "registry:ui",
  },
  {
    description:
      "A button that connects the page's MIDI input, with the device's name beside it. Renders nothing when the browser has no Web MIDI.",
    files: [
      {
        path: "audio-ui/elements/midi-connect-control.tsx",
        type: "registry:ui",
      },
    ],
    name: "midi-connect-control",
    registryDependencies: [
      "@audio-ui/use-midi-input",
      "@shadcn/button",
      "@shadcn/button-group",
    ],
    type: "registry:ui",
  },
  {
    dependencies: ["@audio-ui/icons"],
    description:
      "A step grid: press a step, or drag across several, to draw a pattern.",
    files: [
      {
        path: "audio-ui/elements/sequencer.tsx",
        type: "registry:ui",
      },
      {
        path: "components/sequencer/react/sequencer-demo.tsx",
        target: "components/audio-ui/sequencer-default.tsx",
        type: "registry:component",
      },
    ],
    name: "sequencer",
    registryDependencies: [
      "@audio-ui/sequencer-react",
      "@audio-ui/drum-machine",
      "@audio-ui/drum-machine-sound",
      "@audio-ui/web-audio",
      "@shadcn/button",
    ],
    type: "registry:ui",
  },
  {
    dependencies: ["@audio-ui/icons"],
    description:
      "A compact player: play and pause, the position, a seek bar and the length.",
    files: [
      {
        path: "audio-ui/elements/scrubber.tsx",
        type: "registry:ui",
      },
      {
        path: "components/scrubber/react/scrubber-demo.tsx",
        target: "components/audio-ui/scrubber-default.tsx",
        type: "registry:component",
      },
    ],
    name: "scrubber",
    registryDependencies: ["@audio-ui/timeline-react", "@shadcn/button"],
    type: "registry:ui",
  },
  {
    description:
      "A transport bar over a player: back to the start, play and pause, record, a loop, punch in and out, a metronome whose needle swings on the beat, a count-in and the automation arm, the position in bars, beats and sixteenths, the time and a seek, with your own controls at its end (the tempo and the signature, the metronome's rhythm), folded into its menu when the bar is narrow. usePlayer makes a player of an engine of your own.",
    files: [
      {
        path: "audio-ui/elements/transport.tsx",
        type: "registry:ui",
      },
      {
        path: "components/transport/react/transport-demo.tsx",
        target: "components/audio-ui/transport-default.tsx",
        type: "registry:component",
      },
    ],
    name: "transport",
    dependencies: ["@audio-ui/icons"],
    registryDependencies: [
      "@audio-ui/transport-react",
      "@audio-ui/bpm-control",
      "@shadcn/button",
      "@shadcn/button-group",
      "@shadcn/dropdown-menu",
      "@shadcn/kbd",
      "@shadcn/select",
      "@shadcn/tooltip",
    ],
    type: "registry:ui",
  },
  {
    dependencies: [],
    description:
      "The arrangement of a workstation, controlled: the loop, the ruler, the locators and time signatures, a row per track with its header, meter, automation and clips, the return and group tracks, and the row that takes files and devices dropped on it. State comes in through the arrangement's hooks and every change goes out as a command or a callback, so it runs over an engine of your own.",
    files: [
      {
        path: "audio-ui/elements/arrangement-view.tsx",
        type: "registry:ui",
      },
    ],
    name: "arrangement-view",
    registryDependencies: [
      "@audio-ui/drum-kit",
      "@audio-ui/arranged-clip",
      "@audio-ui/arrangement",
      "@audio-ui/arrangement-engine",
      "@audio-ui/device-chain",
      "@audio-ui/timeline",
      "@audio-ui/timeline-markers",
      "@audio-ui/track-automation",
      "@audio-ui/track-level",
      "@audio-ui/use-arrangement",
      "@audio-ui/use-marquee-selection",
      "@audio-ui/use-time-selection",
      "@audio-ui/use-timeline-grid",
      "@audio-ui/use-timeline-zoom",
      "@audio-ui/use-track-reorder",
      "@shadcn/button",
      "@shadcn/context-menu",
      "@shadcn/dropdown-menu",
    ],
    type: "registry:ui",
  },
  {
    categories: ["mixer"],
    dependencies: [`@ui-sdk/core@${UI_SDK}`],
    description:
      "The mixer of an arrangement, controlled: a channel for each track and return, then the main track. Each has its pan, its sends, its fader, its meter and its peak, and Solo, Mute and an Arm light; the main track reads its loudness in LUFS and stays in sight at the right while the channels scroll, and a channel moves by its name. Every change is a command of the arrangement.",
    files: [
      {
        path: "audio-ui/elements/mixer-view.tsx",
        type: "registry:ui",
      },
    ],
    name: "mixer-view",
    registryDependencies: [
      "@audio-ui/arrangement",
      "@audio-ui/arrangement-engine",
      "@audio-ui/fader",
      "@audio-ui/knob",
      "@audio-ui/led",
      "@audio-ui/meter",
      "@audio-ui/timeline",
      "@audio-ui/track-automation",
      "@audio-ui/use-arrangement",
      "@audio-ui/use-audio-levels",
      "@audio-ui/use-loudness",
      "@shadcn/toggle-group",
    ],
    type: "registry:ui",
  },
  {
    categories: ["device-chain"],
    dependencies: [],
    description:
      "The devices of one track of an arrangement, controlled: its chain in a row, each device drawn by its own panel, racks with their macros, chains and zones, drum racks with their pads, devices dropped from a library where they go, and the end of the chain that opens the library or adds a rack. Every change is a command of the arrangement, and what a view remembers, such as a slot folded, goes through a hook you can give.",
    files: [
      {
        path: "audio-ui/elements/device-view.tsx",
        type: "registry:ui",
      },
    ],
    name: "device-view",
    registryDependencies: [
      "@audio-ui/arrangement",
      "@audio-ui/device-chain",
      "@audio-ui/device-library",
      "@audio-ui/device-panels",
      "@audio-ui/drum-kit",
      "@audio-ui/drum-rack-panel",
      "@audio-ui/rack-panel",
      "@audio-ui/track-automation",
      "@audio-ui/use-arrangement",
      "@shadcn/button",
      "@shadcn/dropdown-menu",
    ],
    type: "registry:ui",
  },
  {
    description:
      "The parts of an arrangement editor in one install: the timeline, its zoom and grid, the arrangement's state, its clips, markers and automation, track reordering and MIDI playback. block-timeline wires them into a screen.",
    files: [],
    name: "arrangement-editor",
    registryDependencies: [
      "@audio-ui/timeline",
      "@audio-ui/arrangement",
      "@audio-ui/use-arrangement",
      "@audio-ui/arranged-clip",
      "@audio-ui/arrangement-view",
      "@audio-ui/timeline-markers",
      "@audio-ui/track-automation",
      "@audio-ui/use-track-reorder",
      "@audio-ui/use-marquee-selection",
      "@audio-ui/use-timeline-zoom",
      "@audio-ui/use-timeline-grid",
      "@audio-ui/use-time-selection",
      "@audio-ui/use-timeline-cursor",
    ],
    type: "registry:ui",
  },
  {
    categories: ["transport"],
    dependencies: [],
    description:
      "The transport bar over the models: play, the loop, the position in the meter's bars and the tempo, with the record button over a recording, and the metronome, the count-in, the punch and the automation arm when asked; a main volume's field beside the tempo, and the app's own items at the end of its ⋯ menu.",
    files: [
      {
        path: "audio-ui/panels/transport-bar.tsx",
        type: "registry:ui",
      },
    ],
    name: "transport-bar",
    registryDependencies: ["@audio-ui/transport", "@audio-ui/parameter-field"],
    type: "registry:ui",
  },
  {
    categories: ["transport"],
    dependencies: [`@ui-sdk/core@${UI_SDK}`],
    description:
      "Undo, redo, and taking back what the agent did, over a model history: buttons a person and the agent can both press, undo and redo by their keys anywhere on the page too, their glyphs alone in a narrow bar.",
    files: [
      {
        path: "audio-ui/panels/history-buttons.tsx",
        type: "registry:ui",
      },
    ],
    name: "history-buttons",
    registryDependencies: ["@shadcn/button", "@shadcn/kbd", "@shadcn/tooltip"],
    type: "registry:ui",
  },
  {
    categories: ["piano-roll"],
    dependencies: [],
    description:
      "A note editor's notes in a piano roll: in a timeline over the notes' length, zoomed and scrolled in its viewport, the grid following the zoom, the rows opened on the notes, the velocity and chance lanes its tools show, a key pressed or a note drawn auditioned, and a playhead where the transport is.",
    files: [
      {
        path: "audio-ui/panels/note-roll.tsx",
        type: "registry:ui",
      },
    ],
    name: "note-roll",
    registryDependencies: ["@audio-ui/piano-roll", "@audio-ui/timeline"],
    type: "registry:ui",
  },
  {
    categories: ["device-chain", "knob"],
    dependencies: [],
    description:
      "A track's device chain over the models: its devices in a row, each its own panel, a rack's macros and chains with the picked chain's devices inside it, a drum rack's pads. A device dragged from the library is added where it lands, a slot moved or removed by its header, and a control turned sets the device's state, all through the device chains, so an undo or an agent moves it too.",
    files: [
      {
        path: "audio-ui/panels/track-chain.tsx",
        type: "registry:ui",
      },
    ],
    name: "track-chain",
    registryDependencies: [
      "@audio-ui/device-chain",
      "@audio-ui/device-library",
      "@audio-ui/device-panels",
      "@audio-ui/drum-rack-panel",
      "@audio-ui/rack-panel",
    ],
    type: "registry:ui",
  },
  {
    categories: ["mixer", "fader", "meter", "knob"],
    dependencies: [],
    description:
      "A mixing console over the models: a channel for each track, then each return, with its sends, its pan, its fader beside its meter, and Solo and Mute, and the main channel at the right. Each control sets where the track holds the parameter, a drag one step of undo, and follows it, so an undo or an agent moves it too.",
    files: [
      {
        path: "audio-ui/panels/mixer.tsx",
        type: "registry:ui",
      },
    ],
    name: "mixer",
    registryDependencies: [
      "@audio-ui/fader",
      "@audio-ui/knob",
      "@audio-ui/meter",
      "@audio-ui/timeline",
      "@shadcn/toggle-group",
    ],
    type: "registry:ui",
  },
  {
    categories: ["instrument", "synth"],
    dependencies: [],
    description:
      "The controls of a device's panel over its parameters: a number or a choice on a knob, named under its group's title, its value under it, and the volume with the output's meter beside its dial.",
    files: [
      {
        path: "audio-ui/panels/panel-controls.tsx",
        type: "registry:ui",
      },
    ],
    name: "panel-controls",
    registryDependencies: ["@audio-ui/knob", "@audio-ui/meter"],
    type: "registry:ui",
  },
  {
    categories: ["instrument", "synth"],
    dependencies: ["@audio-ui/icons"],
    description:
      "An instrument's panel drawn from its description: its sections side by side, each titled with its glyph, the filter on a pad over its response, the envelope drawn, drawbars on faders, a knob for each other control and the output's meter beside the volume, each change one step of its undo.",
    files: [
      {
        path: "audio-ui/panels/instrument-panel.tsx",
        type: "registry:ui",
      },
    ],
    name: "instrument-panel",
    registryDependencies: [
      "@audio-ui/panel-controls",
      "@audio-ui/envelope",
      "@audio-ui/fader",
      "@audio-ui/plot-react",
      "@audio-ui/xypad",
      "@audio-ui/instrument-controls",
      "@shadcn/toggle",
    ],
    type: "registry:ui",
  },
  {
    categories: ["instrument", "piano"],
    dependencies: ["@audio-ui/icons"],
    description:
      "Whether the page listens to its MIDI devices, on a toggle the caller holds the state of: the devices heard named in its title, or why none is; disabled where the browser has no Web MIDI.",
    files: [
      {
        path: "audio-ui/panels/midi-toggle.tsx",
        type: "registry:ui",
      },
    ],
    name: "midi-toggle",
    registryDependencies: ["@shadcn/toggle"],
    type: "registry:ui",
  },
  {
    categories: ["audio-editor"],
    dependencies: [],
    description:
      "The script of the edits made to a sound, a step each, as audio.js runs it: pointed at by the pointer or the keys, a step's marks are over the sound; pressed, they stay until it is pressed again. The page's agent points at one through the script model.",
    files: [
      {
        path: "audio-ui/panels/script-steps.tsx",
        type: "registry:ui",
      },
    ],
    name: "script-steps",
    registryDependencies: ["@audio-ui/audio-editor", "@shadcn/button"],
    type: "registry:ui",
  },
  {
    categories: ["instrument", "sequencer"],
    dependencies: [],
    description:
      "A choice as a menu of its options, the one chosen named on the button that opens it, as tall as the buttons beside it: an instrument, a kit or a beat. Or as a submenu of another menu, the one chosen named beside it, for a setting a bar keeps in its ⋯ menu. One chosen is a step of the choice's history; the page agent reaches the choice itself.",
    files: [
      {
        path: "audio-ui/panels/choice-menu.tsx",
        type: "registry:ui",
      },
    ],
    name: "choice-menu",
    registryDependencies: ["@shadcn/button", "@shadcn/dropdown-menu"],
    type: "registry:ui",
  },
];
