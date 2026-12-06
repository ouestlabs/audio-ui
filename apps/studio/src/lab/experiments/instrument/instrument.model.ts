import { type Glyph, glyphs } from "@audio-ui/icons";
import {
  ELECTRIC_PIANO_PRESETS,
  electricPianoDevice,
} from "@/components/audio-ui/devices/electric-piano/device";
import {
  ORGAN_PRESETS,
  organDevice,
} from "@/components/audio-ui/devices/organ/device";
import {
  attackSeconds,
  cutoffHertz,
  decaySeconds,
  POLY_SYNTH_PRESETS,
  polySynthDevice,
  releaseSeconds,
  resonanceDecibels,
} from "@/components/audio-ui/devices/poly-synth/device";
import {
  STRING_MACHINE_PRESETS,
  stringMachineDevice,
} from "@/components/audio-ui/devices/string-machine/device";
import { tapeKeysDevice } from "@/components/audio-ui/devices/tape-keys/device";
import type { KeysInstrumentId } from "@/lab/experiments/arrangement/keys-instrument";
import { biquadResponse } from "@/lib/engine/analysis";
import type {
  ChoiceParameter,
  Device,
  DeviceState,
  NumberParameter,
  ParameterDescriptor,
  ToggleParameter,
} from "@/lib/engine/device";
import { createDeviceControls, type DeviceControls } from "@/models/device";
import {
  createDeviceEnvelope,
  type DeviceEnvelope,
} from "@/models/device/envelope";
import {
  createDevicePresets,
  type DevicePreset,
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

/** What any instrument's controls make for its engine. */
type InstrumentState = DeviceState<readonly ParameterDescriptor[]>;

/** An instrument the bench plays: the device that describes it, its presets, and its id as the keys play it. */
export interface Instrument {
  device: Device<readonly ParameterDescriptor[]>;
  id: KeysInstrumentId;
  presets: readonly DevicePreset<InstrumentState>[];
}

/** An instrument of the registry, its device and its presets taken as any device's. */
const keysInstrument = <
  const Parameters extends readonly ParameterDescriptor[],
>(
  id: KeysInstrumentId,
  device: Device<Parameters>,
  presets: readonly DevicePreset<object>[] = []
): Instrument => ({
  device: device as unknown as Instrument["device"],
  id,
  presets: presets as Instrument["presets"],
});

/** The studio's five instruments, in the bar's order: the poly synth first, the sound the bench starts at. */
export const INSTRUMENTS: readonly Instrument[] = [
  keysInstrument("poly-synth", polySynthDevice, POLY_SYNTH_PRESETS),
  keysInstrument("electric-piano", electricPianoDevice, ELECTRIC_PIANO_PRESETS),
  keysInstrument("organ", organDevice, ORGAN_PRESETS),
  keysInstrument("string-machine", stringMachineDevice, STRING_MACHINE_PRESETS),
  keysInstrument("tape-keys", tapeKeysDevice),
];

/** The instruments' ids, in the bar's order, as the link chooses them. */
export const INSTRUMENT_IDS = INSTRUMENTS.map((each) => each.id);

/** The instrument `id`, the poly synth for one the bench has not. */
export const instrumentOf = (id: string) =>
  INSTRUMENTS.find((each) => each.id === id) ?? (INSTRUMENTS[0] as Instrument);

/** The instrument the keys play, chosen in the bar by its name: each its own panel and its own presets, the keys, the octave and the notes held staying. */
export const INSTRUMENT: ChoiceParameter = {
  default: "poly-synth",
  id: "instrument",
  kind: "choice",
  label: "Instrument",
  options: INSTRUMENTS.map(({ device, id }) => ({
    label: device.name,
    value: id,
  })),
};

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

/** What is played, and with what: the instrument chosen, its keys, and the octave, the velocity and the hold of the computer's keys and a MIDI device. */
export interface Playing {
  hold: Parameter;
  instrument: Parameter;
  keys: Trigger;
  octave: Parameter;
  velocity: Parameter;
}

/** The keys and the bar's parameters, the instrument `instrument` chosen, each the agent's too. */
export function createPlaying(
  confirm?: string,
  instrument: string = INSTRUMENT.default
): Playing {
  return {
    hold: createParameter(HOLD, { confirm }),
    instrument: createParameter(INSTRUMENT, { confirm, value: instrument }),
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

/** An instrument as its panel sets it: its controls and its presets, each the agent's too, and their history, a control's gesture or a preset loaded one step of undo. */
export interface Synth {
  controls: DeviceControls<InstrumentState>;
  history: ModelHistory;
  /** The instrument, as the keys play it. */
  id: KeysInstrumentId;
  /** Its name, as the bar writes it. */
  name: string;
  presets: DevicePresets;
}

/** The presets of the instrument `id` by name, Init first, as the settings choose them. */
export const presetNamesOf = (id: string) => [
  INIT_PRESET,
  ...instrumentOf(id).presets.map((preset) => preset.name),
];

/** Every instrument's presets by name, once each: the link's preset is one of them. */
export const ALL_PRESET_NAMES = [
  ...new Set(INSTRUMENTS.flatMap(({ id }) => presetNamesOf(id))),
];

/** The controls of the instrument `id` from its description at the sound of `preset`, its presets, and their history, with nothing to undo. */
export function createSynth(
  confirm?: string,
  preset = INIT_PRESET,
  id: string = INSTRUMENT.default
): Synth {
  const chosen = instrumentOf(id);
  const controls = createDeviceControls(chosen.device, {
    confirm,
    state: chosen.presets.find((each) => each.name === preset)?.state,
  });
  const history = createModelHistory();
  for (const parameter of controls.parameters) {
    history.track(parameter);
  }
  const presets = createDevicePresets(controls, chosen.presets, {
    confirm,
    history,
    value: preset,
  });
  return {
    controls,
    history,
    id: chosen.id,
    name: chosen.device.name,
    presets,
  };
}

/** Each instrument as its panel sets it, made the first time it is chosen and kept while the bench is: back to one, its sound and its undo are as they were left. */
export interface Synths {
  get: (id: string) => Synth;
}

/** The instruments' synths, `first` at the sound of `preset`, the others at Init. */
export function createSynths(
  confirm: string | undefined,
  first: string,
  preset = INIT_PRESET
): Synths {
  const made = new Map<KeysInstrumentId, Synth>();
  return {
    get: (id) => {
      const { id: known } = instrumentOf(id);
      let synth = made.get(known);
      if (!synth) {
        synth = createSynth(
          confirm,
          known === first ? preset : INIT_PRESET,
          known
        );
        made.set(known, synth);
      }
      return synth;
    },
  };
}

/** The synth's name in the bar, its preset's under it, the two as tall as the fields beside them, so the bar keeps to one row. */
export const DEVICE_NAME_CLASS =
  "flex shrink-0 flex-col font-medium text-sm leading-4";

/** The bar's one row: the instrument's name, then the octave, the velocity and Hold, the last of them folded into the ⋯ popover while the row has no room for them (`bindFold`). */
export const BAR_ROW_CLASS = "flex min-w-0 items-center gap-4";

/** The octave, the velocity and Hold: what the bar folds, from the last. */
export const BAR_ITEMS = 3;

/** An item of the bar, as wide as it is, in the row or in the ⋯ popover. */
export const BAR_ITEM_CLASS = "flex shrink-0 items-center gap-1.5";

/** What the ⋯ button of the bar is called, and its popover. */
export const MORE_LABEL = "More controls";

/** The ⋯ popover of the bar, what its row has no room for in a column, in Vue and on the web as React's ui draws a popover. */
export const FOLDED_CLASS =
  "origin-(--transform-origin) flex max-h-(--available-height) max-w-(--available-width) flex-col items-start gap-3 overflow-y-auto overscroll-contain rounded-lg bg-popover p-2.5 text-popover-foreground text-sm shadow-md outline-none ring-1 ring-foreground/5 transition-[opacity,scale] duration-150 ease-out data-ending-style:scale-95 data-starting-style:scale-95 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none dark:ring-foreground/10";

/**
 * Calls `use` with the synth of the instrument playing, now and each time
 * another is chosen, at once, as it is chosen, before the next step of an
 * agent or the next note: what `use` returns is called as that instrument is
 * left. Returns how to stop, which leaves the last one.
 */
export function followInstrument(
  instrument: Parameter,
  synths: Synths,
  use: (synth: Synth) => (() => void) | undefined
) {
  let playing = String(instrument.get());
  let leave = use(synths.get(playing));
  const stop = instrument.subscribe(() => {
    const now = String(instrument.get());
    if (now !== playing) {
      playing = now;
      leave?.();
      leave = use(synths.get(now));
    }
  });
  return () => {
    stop();
    leave?.();
  };
}

/** The instrument's name in the bar as the button that opens the menu of the five, as tall as the line it sits on, its caret after it. */
export const INSTRUMENT_TRIGGER_CLASS =
  "-mx-1 inline-flex w-fit items-center gap-0.5 rounded-sm px-1 font-medium text-sm leading-4 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-muted";

/** The caret after the instrument's name, pointing down to the menu. */
export const INSTRUMENT_CARET_CLASS = "size-3 rotate-90 text-muted-foreground";

/** The menu of the five instruments, in Vue and on the web as React's ui draws it. */
export const INSTRUMENT_MENU_CLASS =
  "origin-(--transform-origin) dark isolate min-w-40 overflow-y-auto overscroll-contain rounded-lg border-0 bg-popover/70 p-1 text-popover-foreground text-sm shadow-md outline-none ring-1 ring-foreground/10 backdrop-blur-2xl backdrop-saturate-150 transition-[opacity,scale] duration-150 ease-out data-ending-style:scale-95 data-starting-style:scale-95 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none";

/** An instrument in the menu, its check at its end while it plays. */
export const INSTRUMENT_ITEM_CLASS =
  "relative flex w-full cursor-default select-none items-center gap-1.5 rounded-md px-1.5 py-1 pe-8 text-sm outline-none data-highlighted:bg-foreground/10";

/** The check of the instrument playing, at its item's end. */
export const INSTRUMENT_CHECK_CLASS =
  "absolute inset-e-2 flex size-4 items-center justify-center";

/** The preset's name under the instrument's, in the muted ink. */
export const PRESET_NAME_CLASS =
  "font-normal text-muted-foreground text-xs leading-4";

/** The star after the preset's name once a control moved since it was loaded: what it tells a pointer, and what a screen reader reads in its place. */
export const EDITED_MARK = {
  spoken: ", edited",
  text: "*",
  title: "Edited since it was loaded",
} as const;

/** An instrument's control on a knob with the output's meter beside its dial, after its others: the volume. Every instrument has one. */
export const VOLUME = "volume";

/** A control's name under its group's title, without the group's name it starts with: "Rate" for "Vibrato rate" under Vibrato. */
export function shortLabel(label: string, group: string) {
  if (!label.startsWith(`${group} `)) {
    return label;
  }
  const rest = label.slice(group.length + 1);
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/** The poly synth's controls on the filter's pad, in place of their knobs: the cutoff across, the resonance up. */
export const CUTOFF = "cutoff";
export const RESONANCE = "resonance";

/** The filter's two controls on its pad. */
export interface FilterPad {
  cutoff: Parameter;
  resonance: Parameter;
}

/** A section of the panel: a group of the instrument, the glyph its title is drawn with, the poly synth's filter pad where it holds the cutoff and its envelope drawn where it holds the attack, then its controls on knobs (a toggle on a button), and the volume's with the output's meter beside it where it holds the volume; or the organ's drawbars, on faders; the section as wide as its share of the instrument's controls. */
export interface Section {
  /** The envelope drawn, before the knobs of its four parameters. */
  envelope?: DeviceEnvelope;
  /** Its controls on faders, in place of knobs: the organ's drawbars. */
  faders?: readonly Parameter[];
  glyph?: Glyph;
  /** Its share of the panel's width, a `flex-grow`: the count of its controls, the pad's two with them, the envelope as wide as two. */
  grow: number;
  label: string;
  pad?: FilterPad;
  /** Its controls on knobs, after the pad or the envelope, a toggle on a button. */
  parameters: readonly Parameter[];
  /** What starts each control's name under its title, left out: "Drawbar" for the organ's. */
  prefix: string;
  /** The volume, on a knob with the output's meter beside its dial, after the knobs. */
  volume?: Parameter;
}

/** The glyphs of the sections' titles, by the instruments' groups: a wave for the oscillators, the filter's response, the envelope's shape, the vibrato's LFO, a speaker for the output, and so on, by what each holds. */
const SECTION_GLYPHS: Readonly<Record<string, Glyph>> = {
  Bow: glyphs.envelope,
  Drawbars: glyphs.faders,
  Envelope: glyphs.envelope,
  Filter: glyphs.lowpass,
  Oscillators: glyphs.sine,
  Output: glyphs.speaker,
  Percussion: glyphs.beat,
  Pickup: glyphs.magnet,
  Registers: glyphs.stems,
  Tape: glyphs.tape,
  Tone: glyphs.tone,
  Tremolo: glyphs.tremolo,
  Vibrato: glyphs.lfo,
};

/** What an instrument's panel draws in its own way beyond its groups: controls in no group on faders in a section of their own before them, or at the head of a group. Any other control in no group goes at the head of the output, as the poly synth's chorus and the organ's rotary. */
interface Face {
  faders?: { ids: readonly string[]; label: string; prefix: string };
  heads?: Readonly<Record<string, readonly string[]>>;
}

const FACES: Partial<Record<KeysInstrumentId, Face>> = {
  organ: {
    faders: {
      ids: organDevice.parameters
        .map((parameter) => parameter.id)
        .filter((id) => id.startsWith("drawbar")),
      label: "Drawbars",
      prefix: "Drawbar",
    },
  },
  // The track the tapes play, at the head of the tape's controls.
  "tape-keys": { heads: { Tape: ["station"] } },
};

/** The poly synth's filter pad and envelope, in the groups holding the cutoff and the attack: drawn on the curves its engine plays (the attack and the release head for their level with a time constant of a quarter of their time, the decay a third). */
function polySynthParts(
  controls: Synth["controls"],
  group: readonly Parameter[]
) {
  const cutoff = controls.parameter(CUTOFF);
  const attack = controls.parameter("attack");
  return {
    envelope: group.includes(attack)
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
      : undefined,
    pad: group.includes(cutoff)
      ? { cutoff, resonance: controls.parameter(RESONANCE) }
      : undefined,
  };
}

/**
 * The panel's sections, as React, Vue and the web draw them: the
 * instrument's groups, each title with its glyph, its controls on knobs; the
 * controls in no group at the head of the output, or where its face puts them;
 * the volume's knob with the output's meter beside it; the poly synth's
 * cutoff and resonance on the filter's pad and its envelope drawn before its
 * knobs; the organ's drawbars on faders, before its groups.
 */
export function sectionsOf({
  controls,
  id,
}: Pick<Synth, "controls" | "id">): Section[] {
  const face = FACES[id] ?? {};
  const volume = controls.parameter(VOLUME);
  const faders = (face.faders?.ids ?? []).map(controls.parameter);
  const heads = Object.fromEntries(
    Object.entries(face.heads ?? {}).map(([group, ids]) => [
      group,
      ids.map(controls.parameter),
    ])
  );
  const placed = new Set([
    ...controls.groups.flatMap((group) => group.parameters),
    ...faders,
    ...Object.values(heads).flat(),
  ]);
  const loose = controls.parameters.filter((each) => !placed.has(each));
  const sections = controls.groups.map((group): Section => {
    const output = group.parameters.includes(volume);
    const all = [
      ...(output ? loose : (heads[group.label] ?? [])),
      ...group.parameters,
    ];
    const { envelope, pad } =
      id === "poly-synth" ? polySynthParts(controls, group.parameters) : {};
    const onPad = pad ? [pad.cutoff, pad.resonance] : [];
    return {
      envelope,
      glyph: SECTION_GLYPHS[group.label],
      grow: all.length + (envelope ? 2 : 0),
      label: group.label,
      pad,
      parameters: all.filter(
        (each) => each !== volume && !onPad.includes(each)
      ),
      prefix: group.label,
      volume: output ? volume : undefined,
    };
  });
  if (!face.faders) {
    return sections;
  }
  const { label, prefix } = face.faders;
  return [
    {
      faders,
      glyph: SECTION_GLYPHS[label],
      grow: faders.length,
      label,
      parameters: [],
      prefix,
    },
    ...sections,
  ];
}

/** The output's meter: from -60 dBFS to full scale, on the scale a digital peak meter has, a level 6 dB under full scale or louder warning. */
export const OUTPUT_METER = {
  max: 0,
  min: -60,
  scale: "iec",
  warnThreshold: -6,
} as const;

/** The volume's knob with its name over it, and the output's meter beside its dial: the two as one control of the panel, narrower than two. */
export const VOLUME_CLASS = "flex items-start gap-1";

/** The volume's name over its knob, as wide as they are. */
export const VOLUME_COLUMN_CLASS = "flex flex-col items-center gap-1";

/** The output's meter beside the volume's dial, from its top to the foot of its value, its peak in the ink the panel takes from its values. */
export const METER_CLASS =
  "mt-5 data-[orientation=vertical]:h-16 [--audio-readout:var(--foreground)]";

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

/** A toggle of the panel, a button the height of a knob's dial in its middle. */
export const TOGGLE_CONTROL_CLASS = "my-2";

/** A fader of the panel, its name over it, narrower than a knob's room: the organ's drawbars side by side. */
export const FADER_COLUMN_CLASS = "flex min-w-8 flex-col items-center gap-1";

/** A fader of the panel, as tall as a knob with its value, its travel short of the ends by half its thumb, so the thumb stays in its room. */
export const FADER_CLASS =
  "py-2.5 data-[orientation=vertical]:h-16 [--fader-min-height:0px]";

/** A knob of the panel: room under it for its value, and no more; a choice's ticks short, close to its dial, so it takes no more room than the others and lines up with them. */
export const KNOB_CLASS =
  "data-readout:mb-5 data-[marks=ticks]:mx-0 data-[marks=ticks]:mt-0 [&_[data-slot=knob-mark-tick]]:-top-1.5 [&_[data-slot=knob-mark-tick]]:h-1";

/** The keyboard, under the panel: what the panel leaves, from 5rem to 14rem tall. */
export const KEYBOARD_CLASS = "max-h-56 shrink-0 grow-1000 basis-20 border-t";

/** The keyboard flat in the bench, to its edges, as the piano roll's keys are: no frame, no ring of its own (a key shows its focus). */
export const DOCKED_PIANO_CLASS =
  "h-full rounded-none border-0 bg-transparent ring-0 hover:ring-0 active:ring-0 has-focus-visible:ring-0";
