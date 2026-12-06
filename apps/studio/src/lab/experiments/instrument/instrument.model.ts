import { type Glyph, glyphs } from "@audio-ui/icons";
import {
  attackSeconds,
  cutoffHertz,
  decaySeconds,
  POLY_SYNTH_PRESETS,
  type PolySynthState,
  polySynthDevice,
  releaseSeconds,
  resonanceDecibels,
} from "@/components/audio-ui/devices/poly-synth/device";
import { biquadResponse } from "@/lib/engine/analysis";
import type { NumberParameter, ToggleParameter } from "@/lib/engine/device";
import { createDeviceControls, type DeviceControls } from "@/models/device";
import {
  createDeviceEnvelope,
  type DeviceEnvelope,
} from "@/models/device/envelope";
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

/** The synth's control on a fader beside the output's meter, after the chorus: the volume. */
export const VOLUME = "volume";

/** A control's name under its group's title, without the group's name it starts with: "Rate" for "Vibrato rate" under Vibrato. */
export function shortLabel(label: string, group: string) {
  if (!label.startsWith(`${group} `)) {
    return label;
  }
  const rest = label.slice(group.length + 1);
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/** The synth's controls on the filter's pad, in place of their knobs: the cutoff across, the resonance up. */
export const CUTOFF = "cutoff";
export const RESONANCE = "resonance";

/** The filter's two controls on its pad. */
export interface FilterPad {
  cutoff: Parameter;
  resonance: Parameter;
}

/** A section of the panel: a group of the synth, the glyph its title is drawn with, the filter's pad where it holds the cutoff, the envelope drawn where it holds the attack, then its controls on knobs, and the volume's fader beside the output's meter where it holds the volume, the section as wide as its share of the synth's controls. */
export interface Section {
  /** The envelope drawn, before the knobs of its four parameters. */
  envelope?: DeviceEnvelope;
  glyph?: Glyph;
  /** Its share of the panel's width, a `flex-grow`: the count of its controls, the pad's two with them, the envelope as wide as two. */
  grow: number;
  label: string;
  pad?: FilterPad;
  /** Its controls on knobs, after the pad or the envelope. */
  parameters: readonly Parameter[];
  /** The volume, on a fader beside the output's meter, after the knobs. */
  volume?: Parameter;
}

/** The glyphs of the sections' titles, by the synth's groups: a wave for the oscillators, the filter's response, the envelope's shape, the vibrato's LFO, a speaker for the output. */
const SECTION_GLYPHS: Readonly<Record<string, Glyph>> = {
  Envelope: glyphs.envelope,
  Filter: glyphs.lowpass,
  Oscillators: glyphs.sine,
  Output: glyphs.speaker,
  Vibrato: glyphs.lfo,
};

/**
 * The panel's sections, as React, Vue and the web draw them: the synth's
 * groups, each title with its glyph, the cutoff and the resonance on the
 * filter's pad, the envelope drawn before its knobs, on the curves the engine
 * plays (the attack and the release head for their level with a time
 * constant of a quarter of their time, the decay a third), the chorus at the
 * head of the one holding the volume, whose fader goes beside the meter.
 */
export function sectionsOf(
  controls: DeviceControls<PolySynthState>
): Section[] {
  const volume = controls.parameter(VOLUME);
  const cutoff = controls.parameter(CUTOFF);
  const resonance = controls.parameter(RESONANCE);
  const attack = controls.parameter("attack");
  return controls.groups.map((group) => {
    const output = group.parameters.includes(volume);
    const all = output
      ? [controls.parameter(CHORUS), ...group.parameters]
      : group.parameters;
    const pad = group.parameters.includes(cutoff)
      ? { cutoff, resonance }
      : undefined;
    const envelope = group.parameters.includes(attack)
      ? createDeviceEnvelope({
          attack: { constants: 4, parameter: attack, seconds: attackSeconds },
          decay: {
            constants: 3,
            parameter: controls.parameter("decay"),
            seconds: decaySeconds,
          },
          release: {
            constants: 4,
            parameter: controls.parameter("release"),
            seconds: releaseSeconds,
          },
          sustain: controls.parameter("sustain"),
        })
      : undefined;
    return {
      envelope,
      glyph: SECTION_GLYPHS[group.label],
      grow: all.length + (envelope ? 2 : 0),
      label: group.label,
      pad,
      parameters: all.filter(
        (each) => each !== cutoff && each !== resonance && each !== volume
      ),
      volume: output ? volume : undefined,
    };
  });
}

/** The output's meter: from -60 dBFS to full scale, on the scale a digital peak meter has, a level 6 dB under full scale or louder warning. */
export const OUTPUT_METER = {
  max: 0,
  min: -60,
  scale: "iec",
  warnThreshold: -6,
} as const;

/** The volume beside the output's meter, as tall as a knob with its name over it: the meter's two channels and the fader side by side, the volume's value under them, where a knob's is. */
export const OUTPUT_CLASS = "flex flex-col items-center gap-1";

/** The meter and the volume's fader side by side, from the knobs' names to their foot. */
export const OUTPUT_STRIP_CLASS = "flex h-16 gap-2";

/** The output's meter, as tall as the strip, its peak in the ink the panel takes from its values. */
export const METER_CLASS =
  "data-[orientation=vertical]:h-full [--audio-readout:var(--foreground)]";

/** The volume's fader, as tall as the strip, its travel short of the ends by half its thumb, so the thumb stays in the strip and off the value under it. */
export const VOLUME_FADER_CLASS =
  "py-2.5 data-[orientation=vertical]:h-full [--fader-min-height:0px]";

/** The volume's value under the strip, as a knob's is under it. */
export const VOLUME_VALUE_CLASS =
  "font-medium text-[10px] text-muted-foreground tabular-nums leading-none";

/**
 * The axes of the filter's response under its pad: the frequency across on a
 * log scale, as far as the cutoff goes, so the cutoff's place on the pad is
 * its place on the plot; the level up in dB, from a floor under 0 dB to the
 * resonance's top, the pad over the part above 0 dB.
 */
export const RESPONSE_AXES = {
  maxX: cutoffHertz(10),
  maxY: resonanceDecibels(10),
  minX: cutoffHertz(0),
  minY: -7,
  scaleX: "log",
} as const;

/** The pad's height on the plot: the part above 0 dB, where the resonance's peak goes. */
export const FILTER_PAD_HEIGHT = `${(RESPONSE_AXES.maxY / (RESPONSE_AXES.maxY - RESPONSE_AXES.minY)) * 100}%`;

/** The grid's lines under the response: a decade each across, and 0 dB, the pad's floor. */
export const RESPONSE_GRID = {
  x: { labels: false, ticks: [100, 1000, 10_000] },
  y: { labels: false, ticks: [0] },
} as const;

/**
 * The filter's response in dB by frequency, as the synth plays it at middle
 * C before its envelope opens it: the low-pass at the cutoff, as loud there as
 * the resonance, in dB.
 */
export function filterResponse(cutoff: number, resonance: number) {
  return biquadResponse({
    frequency: cutoffHertz(cutoff),
    q: 10 ** (resonanceDecibels(resonance) / 20),
    type: "highcut",
  });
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

/** The filter's pad over its response, in place of the cutoff's and the resonance's knobs: as tall as a knob with its name over it, its values under it as a knob's are; at least two knobs wide, it takes the room its section has. */
export const FILTER_CONTROL_CLASS = "flex min-w-44 flex-1 flex-col gap-1";

/** The response's frame: a pad's quiet surface, ringed and lifted as a knob is, the pad's thumb free to go past its edge, and the pad's focus ring around all of it. */
export const RESPONSE_FRAME_CLASS =
  "relative h-16 rounded-xl bg-muted/40 shadow-xs ring-1 ring-foreground/10 has-focus-visible:ring-3 has-focus-visible:ring-ring/50";

/** What the response's plot wears, in every framework: its curve and the area under it in the controls' ink, over the grid's lines, 0 dB stronger, clipped to the frame's corners; the curve leaves through the floor rather than running along it, where the plot holds what falls below. */
export const RESPONSE_CLASSES = {
  area: "fill-primary/15 stroke-none",
  curve:
    "fill-none stroke-[1.5px] stroke-primary [clip-path:inset(0_0_1px)] [stroke-linecap:round] [stroke-linejoin:round]",
  grid: "[&_[data-part=line]]:stroke-foreground/10 [&_[data-part=line][data-zero]]:stroke-foreground/30",
  root: "pointer-events-none size-full overflow-hidden rounded-[inherit]",
} as const;

/** The pad over the response, the part above 0 dB: its own surface clear, with no grid, no crosshair and no ring of its own (the frame shows its focus), so the response shows through whole; its thumb drawn past its edge at a resonance of 0. */
export const FILTER_PAD_CLASS =
  "absolute inset-x-0 top-0 *:h-full [&_[data-slot=xypad-control]]:h-full [&_[data-slot=xypad-control]]:overflow-visible [&_[data-slot=xypad-control]]:bg-transparent! [&_[data-slot=xypad-control]]:ring-0! [&_[data-slot=xypad-crosshair]]:hidden [&_[data-slot=xypad-grid]]:hidden [&_[data-slot=xypad-thumb]]:outline-none";

/** The pad's values under it, as a knob's: each with its name, the cutoff's at its left, the resonance's at its right. */
export const FILTER_VALUES_CLASS =
  "flex justify-between gap-2 px-1 pt-0.5 font-medium text-[10px] text-muted-foreground tabular-nums leading-none";

/** The envelope beside its knobs, as the filter's pad is: as tall as a knob with its name over it, at least two knobs wide, ringed and lifted as a knob is, its focus ring around it; no hover and no crosshair of its own, a point being added nowhere, its handles close to its edges, and no label over a point, the knobs beside it showing the values as they move. */
export const ENVELOPE_CLASS =
  "h-16 min-w-44 flex-1 cursor-default p-2 shadow-xs ring-1 ring-foreground/10 hover:bg-muted/40 active:ring-1 active:ring-foreground/10 [&_[data-slot=envelope-point-value]]:hidden!";

/** The envelope's grid: none, its shape alone. */
export const NO_GRID = {};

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
