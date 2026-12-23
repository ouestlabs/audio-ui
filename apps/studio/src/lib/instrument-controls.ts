import type { Glyph } from "@audio-ui/icons";
import {
  beat,
  cassetteTape,
  envelope as envelopeGlyph,
  faders as fadersGlyph,
  lfo,
  lowpass,
  magnet,
  speaker,
  stems,
  tone,
  tremolo,
  waveSine,
} from "@audio-ui/icons/glyphs";
import { biquadResponse } from "@/lib/engine/analysis/filter";
import type {
  ChoiceParameter,
  Device,
  DeviceState,
  NumberParameter,
  ParameterDescriptor,
  ToggleParameter,
} from "@/lib/engine/device";
import { createDeviceControls, type DeviceControls } from "@/lib/models/device";
import {
  createDeviceEnvelope,
  type DeviceEnvelope,
} from "@/lib/models/device/envelope";
import {
  createDevicePresets,
  type DevicePreset,
  type DevicePresets,
  INIT_PRESET,
} from "@/lib/models/device/presets";
import { createModelHistory, type ModelHistory } from "@/lib/models/history";
import {
  createParameter,
  followChoice,
  type Parameter,
} from "@/lib/models/parameter";
import {
  createTrigger,
  type NoteTriggerSpec,
  type Trigger,
} from "@/lib/models/trigger";
import { COMPUTER_KEY_MOVES, letterOf } from "@/lib/models/trigger/computer-keys";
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
import type { KeysInstrumentId } from "@/lib/keys-instrument";

/** What any instrument's controls make for its engine. */
type InstrumentState = DeviceState<readonly ParameterDescriptor[]>;

/** An instrument the keys play: the device that describes it, its presets, and its id as `keys-instrument` plays it. */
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

/** The five instruments that hold chords, in the bar's order: the poly synth first, the sound the keys start at. */
export const INSTRUMENTS: readonly Instrument[] = [
  keysInstrument("poly-synth", polySynthDevice, POLY_SYNTH_PRESETS),
  keysInstrument("electric-piano", electricPianoDevice, ELECTRIC_PIANO_PRESETS),
  keysInstrument("organ", organDevice, ORGAN_PRESETS),
  keysInstrument("string-machine", stringMachineDevice, STRING_MACHINE_PRESETS),
  keysInstrument("tape-keys", tapeKeysDevice),
];

/** The instrument `id`, the poly synth for an id there is none of. */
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

/** Each instrument as its panel sets it, made the first time it is chosen and kept after: back to one, its sound and its undo are as they were left. */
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
  return followChoice(instrument, (id) => use(synths.get(id)));
}

/** An instrument's control on a knob with the output's meter beside its dial, after its others: the volume. Every instrument has one. */
export const VOLUME = "volume";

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
  Bow: envelopeGlyph,
  Drawbars: fadersGlyph,
  Envelope: envelopeGlyph,
  Filter: lowpass,
  Oscillators: waveSine,
  Output: speaker,
  Percussion: beat,
  Pickup: magnet,
  Registers: stems,
  Tape: cassetteTape,
  Tone: tone,
  Tremolo: tremolo,
  Vibrato: lfo,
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
 * The panel's sections, as any view draws them: the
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