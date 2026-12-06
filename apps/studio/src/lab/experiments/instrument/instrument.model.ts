import { type Glyph, glyphs } from "@audio-ui/icons";
import {
  POLY_SYNTH_PRESETS,
  type PolySynthState,
  polySynthDevice,
} from "@/components/audio-ui/devices/poly-synth/device";
import type { NumberParameter, ToggleParameter } from "@/lib/engine/device";
import { createDeviceControls, type DeviceControls } from "@/models/device";
import {
  createDevicePresets,
  type DevicePresets,
  INIT_PRESET,
} from "@/models/device/presets";
import { createModelHistory, type ModelHistory } from "@/models/history";
import { createParameter, type Parameter } from "@/models/parameter";
import {
  createTrigger,
  type NoteTriggerSpec,
  type Trigger,
} from "@/models/trigger";
import { COMPUTER_KEY_MOVES, letterOf } from "@/models/trigger/computer-keys";

/** Four octaves of keys from C2. */
export const KEYBOARD: NoteTriggerSpec = {
  id: "keys",
  kind: "notes",
  label: "Keys",
  max: 84,
  min: 36,
};

/** The octave the computer's keys play, as its C names it: 4 plays from middle C. */
export const OCTAVE: NumberParameter = {
  default: 4,
  id: "octave",
  label: "Octave",
  max: 5,
  min: 2,
  step: 1,
};

/** How hard the computer's keys play, of 127, as a MIDI note's velocity. */
export const VELOCITY: NumberParameter = {
  default: 100,
  id: "velocity",
  label: "Velocity",
  max: 127,
  min: 1,
  step: 1,
};

/** Keeps the notes let go sounding until it is let go, as a sustain pedal does. */
export const HOLD: ToggleParameter = {
  default: false,
  id: "hold",
  kind: "toggle",
  label: "Hold",
};

/** What the instrument is played with: its keys, and the octave, the velocity and the hold of the computer's keys and a MIDI device. */
export interface Playing {
  hold: Parameter;
  keys: Trigger;
  octave: Parameter;
  velocity: Parameter;
}

/** The keys and the bar's parameters, each the agent's too. */
export function createPlaying(confirm?: string): Playing {
  return {
    hold: createParameter(HOLD, { confirm }),
    keys: createTrigger(KEYBOARD, { confirm }),
    octave: createParameter(OCTAVE, { confirm }),
    velocity: createParameter(VELOCITY, { confirm }),
  };
}

/** The letters of the computer's keys that move the octave and the velocity, as the page's `layout` writes them: Z and X, C and V on a QWERTY keyboard, W and X, C and V on an AZERTY one. */
export function movesOf(layout?: ReadonlyMap<string, string>) {
  const key = (code: string) => letterOf(code, layout);
  return {
    octave: [
      key(COMPUTER_KEY_MOVES.octaveDown),
      key(COMPUTER_KEY_MOVES.octaveUp),
    ],
    velocity: [key(COMPUTER_KEY_MOVES.softer), key(COMPUTER_KEY_MOVES.louder)],
  } as const;
}

/** A key of the computer, as the bar shows the ones that move a value: left out where the bar is too narrow for them, the keys still moving it. */
export const KBD_CLASS =
  "rounded-xs border px-1 font-mono text-[0.625rem] text-muted-foreground @max-[50rem]/bar:hidden";

/** The keys' look beyond the keyboard's own: the letter of the computer's key that plays one, at its foot, in the key's ink, and in the ink of the held colour while it is held. */
export const COMPUTER_KEY_CLASS =
  "after:pointer-events-none after:absolute after:inset-x-0 after:bottom-1.5 after:text-center after:font-medium after:text-[0.625rem] after:content-[attr(data-computer-key)] after:text-[color-mix(in_oklab,var(--piano-key-black)_55%,transparent)] data-[color=black]:after:text-[color-mix(in_oklab,var(--piano-key-white)_75%,transparent)] data-[selected]:data-[color]:after:text-primary-foreground";

/** The synth as its panel sets it: its controls and its presets, each the agent's too, and their history, a control's gesture or a preset loaded one step of undo. */
export interface Synth {
  controls: DeviceControls<PolySynthState>;
  history: ModelHistory;
  presets: DevicePresets;
}

/** The synth's presets by name, Init first, as the settings choose them. */
export const PRESET_NAMES = [
  INIT_PRESET,
  ...POLY_SYNTH_PRESETS.map((preset) => preset.name),
];

/** The poly synth's controls from its description at the sound of `preset`, its presets, and their history, with nothing to undo. */
export function createSynth(confirm?: string, preset = INIT_PRESET): Synth {
  const controls = createDeviceControls(polySynthDevice, {
    confirm,
    state: POLY_SYNTH_PRESETS.find((each) => each.name === preset)?.state,
  });
  const history = createModelHistory();
  for (const parameter of controls.parameters) {
    history.track(parameter);
  }
  const presets = createDevicePresets(controls, POLY_SYNTH_PRESETS, {
    confirm,
    history,
    value: preset,
  });
  return { controls, history, presets };
}

/** The synth's name in the bar, its preset's under it, the two as tall as the fields beside them, so the bar keeps to one row. */
export const DEVICE_NAME_CLASS = "flex flex-col font-medium text-sm leading-4";

/** The preset's name under the synth's, in the muted ink. */
export const PRESET_NAME_CLASS =
  "font-normal text-muted-foreground text-xs leading-4";

/** The star after the preset's name once a control moved since it was loaded: what it tells a pointer, and what a screen reader reads in its place. */
export const EDITED_MARK = {
  spoken: ", edited",
  text: "*",
  title: "Edited since it was loaded",
} as const;

/** The synth's control in no group, on the panel at the head of the output, before the volume: the chorus, a knob of three detents (Off, I, II). */
export const CHORUS = "chorus";

/** The synth's control the chorus comes before, in the output: the volume. */
export const VOLUME = "volume";

/** A control's name under its group's title, without the group's name it starts with: "Rate" for "Vibrato rate" under Vibrato. */
export function shortLabel(label: string, group: string) {
  if (!label.startsWith(`${group} `)) {
    return label;
  }
  const rest = label.slice(group.length + 1);
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/** A section of the panel: a group of the synth, the glyph its title is drawn with, and its controls, the section as wide as its share of them. */
export interface Section {
  glyph?: Glyph;
  label: string;
  parameters: readonly Parameter[];
}

/** The glyphs of the sections' titles, by the synth's groups: a wave for the oscillators, the filter's response, the envelope's shape, the vibrato's LFO, a speaker for the output. */
const SECTION_GLYPHS: Readonly<Record<string, Glyph>> = {
  Envelope: glyphs.envelope,
  Filter: glyphs.lowpass,
  Oscillators: glyphs.sine,
  Output: glyphs.speaker,
  Vibrato: glyphs.lfo,
};

/** The panel's sections, as React, Vue and the web draw them: the synth's groups, each title with its glyph, the chorus at the head of the one holding the volume. */
export function sectionsOf(
  controls: DeviceControls<PolySynthState>
): Section[] {
  const volume = controls.parameter(VOLUME);
  return controls.groups.map((group) => ({
    glyph: SECTION_GLYPHS[group.label],
    label: group.label,
    parameters: group.parameters.includes(volume)
      ? [controls.parameter(CHORUS), ...group.parameters]
      : group.parameters,
  }));
}

/** The panel's room, served first: as tall as its sections, the keyboard taking what is left; scrolled only where the keyboard at its shortest leaves too little. */
export const PANEL_AREA_CLASS = "flex min-h-0 flex-auto flex-col overflow-auto";

/** The panel, flat to the bench's edges: its sections side by side, wrapping where the bench is narrow, a hairline between them, their rows filling its room. A value is written in the muted ink, without the readout's badge. */
export const PANEL_CLASS =
  "flex flex-1 flex-wrap content-stretch gap-px bg-border [--audio-readout-ink:var(--muted-foreground)] [--audio-readout:transparent] [&_[data-slot$=-value]]:shadow-none";

/** A section of the panel: its title, then its controls spread across it, as wide as its share of them (a `flex-grow` of their count). */
export const GROUP_CLASS =
  "flex min-w-fit basis-0 flex-col gap-2 bg-background px-4 py-2.5";

/** A section's title, as a device's face writes it, after its glyph. */
export const GROUP_TITLE_CLASS =
  "flex items-center gap-1 font-medium text-[10px] text-muted-foreground uppercase leading-none tracking-wider";

/** A section's glyph, a little taller than its title, the title as tall as the others. */
export const TITLE_GLYPH_CLASS = "-my-px size-3 shrink-0";

/** A section's controls, spread across it, their names on one line, in the middle of its height. */
export const GROUP_ROW_CLASS = "my-auto flex items-start justify-around gap-2";

/** A control of the panel: its name over it, at least as wide as a knob's room. */
export const CONTROL_CLASS = "flex min-w-16 flex-col items-center gap-1";

/** A control's name, cut short past 7rem. */
export const CONTROL_LABEL_CLASS =
  "max-w-28 truncate text-muted-foreground text-xs";

/** A knob of the panel: room under it for its value, and no more; a choice's ticks short, close to its dial, so it takes no more room than the others and lines up with them. */
export const KNOB_CLASS =
  "data-readout:mb-5 data-[marks=ticks]:mx-0 data-[marks=ticks]:mt-0 [&_[data-slot=knob-mark-tick]]:-top-1.5 [&_[data-slot=knob-mark-tick]]:h-1";

/** The keyboard, under the panel: what the panel leaves, from 5rem to 14rem tall. */
export const KEYBOARD_CLASS = "max-h-56 shrink-0 grow-1000 basis-20 border-t";

/** The keyboard flat in the bench, to its edges, as the piano roll's keys are: no frame, no ring of its own (a key shows its focus). */
export const DOCKED_PIANO_CLASS =
  "h-full rounded-none border-0 bg-transparent ring-0 hover:ring-0 active:ring-0 has-focus-visible:ring-0";
