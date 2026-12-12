import type {
  ChoiceParameter,
  Device,
  NumberParameter,
  ParameterDescriptor,
  ParameterValue,
} from "@/engine/device";
import { formatPan } from "@/engine/format";
import {
  type ChainDeviceDescription,
  createDeviceChains,
  type DeviceChains,
} from "@/models/chain";
import {
  DRUM_DECAYS,
  DRUM_RACK_DEVICE,
  type DrumSound,
  type Rack,
  type RackChain,
  SAMPLE_DECAY,
} from "@/models/chain/rack";
import { createDeviceControls, type DeviceControls } from "@/models/device";
import { createModelHistory, type ModelHistory } from "@/models/history";
import { createMeter, type Meter } from "@/models/meter";
import type { Model, ModelCallResult, ModelChange } from "@/models/model";
import {
  type ChangeOrigin,
  createParameter,
  type Parameter,
} from "@/models/parameter";
import {
  createNoteRecording,
  type NoteInput,
  type NoteRecording,
} from "@/models/recording";
import type { NotePass } from "@/models/recording/note-passes";
import {
  createSequence,
  type Edit,
  type Item,
  type Sequence,
  type SequenceSpec,
} from "@/models/sequence";
import { createLevels, type Levels } from "@/models/signal/levels";
import { createTracks, type Tracks } from "@/models/tracks";
import {
  createTransport,
  stepSourceOf,
  type Transport,
} from "@/models/transport";
import {
  createTrigger,
  type PadTriggerSpec,
  type Trigger,
} from "@/models/trigger";
import {
  DRUM_SYNTH_VOICES,
  type DrumSynthState,
  type DrumSynthVoice,
  drumSynthDevice,
  drumSynthPreset,
} from "@/registry/bases/devices/drum-synth/device";
import { reverbDevice } from "@/registry/bases/devices/reverb/device";
import { drumKit } from "@/registry/lib/drums/drum-kit";

/** The kit the drum machine starts from: the registry's, a Drum Synth per pad, the snare and the clap in a small room, the hats in a choke group. */
export const KIT = drumKit("kit");

/** The kit's track, a MIDI track of its own, as a kit is on one in an arrangement: it holds the rack whose chains are the rows. */
export const KIT_TRACK = "kit";

/** The drum rack on the kit's track: its chains are the rows, each a pad. */
export const KIT_RACK = "kit-rack";

/** How many pads a row holds, as the pads and the computer's keys lay them out. */
export const PAD_COLUMNS = 3;

/** The pads of `rows`, a pad a row that answers a note: struck by its id, its name or its note. */
export const padsOfRows = (
  rows: readonly RackChain[]
): PadTriggerSpec["pads"] =>
  rows.flatMap((row) =>
    row.pad ? [{ id: row.id, label: row.name, note: row.pad.note }] : []
  );

/** The pads the kit starts with, the registry's kit's, struck by their id, their name or the General MIDI note each answers. */
export const PADS: PadTriggerSpec = {
  id: "pads",
  kind: "pads",
  label: "Pads",
  pads: padsOfRows(KIT.chains),
};

/** How hard the computer's keys strike, of 127, as a MIDI velocity reads. */
export const VELOCITY: NumberParameter = {
  default: 100,
  id: "velocity",
  label: "Velocity",
  max: 127,
  min: 1,
  step: 1,
};

/** The pattern: a bar of sixteenths, a row per pad, in the pads' order. */
export const PATTERN: SequenceSpec = {
  id: "pattern",
  kind: "steps",
  label: "Pattern",
  lanes: PADS.pads.map((pad) => ({ id: pad.id, label: pad.label })),
  length: 4,
  step: 0.25,
};

/** How long the pattern is, in steps: from one to sixty-four, a bar of sixteen to start. */
export const LENGTH: NumberParameter = {
  default: 16,
  id: "length",
  label: "Length",
  max: 64,
  min: 1,
  step: 1,
  unit: "steps",
};

/** The pattern's lengths at hand, in steps: one to four bars. */
export const LENGTHS = [16, 32, 48, 64] as const;

/** A row's own lengths at hand, in steps, fewer than the pattern's: a row of three or five plays across the beat. */
export const ROW_LENGTHS = [2, 3, 4, 5, 6, 7, 8, 12, 16, 24, 32, 48] as const;

/** How late the off-beat sixteenths play, from 0 % (straight) to 100 % (a third of a step late, as in a triplet). */
export const SWING: NumberParameter = {
  default: 0,
  id: "swing",
  label: "Swing",
  max: 100,
  min: 0,
  step: 1,
  unit: "%",
};

/** The beats a pattern of `steps` steps lasts. */
const beatsOf = (steps: unknown) => Number(steps) * PATTERN.step;

/** What a history puts back, or a pattern shown: the steps come with the length, so none is taken away. */
const RESTORED = new Set(["cancel", "redo", "show", "undo"]);

/** The pad of the kit named `name`'s id. */
const padId = (name: string) =>
  PADS.pads.find((pad) => pad.label === name)?.id ?? name;

/** A step of the beat: its pad by name, its sixteenth from 0, and how hard it plays. */
const beatStep = (name: string, sixteenth: number, velocity = 0.8): Item => ({
  id: `beat-${padId(name)}-${sixteenth}`,
  lane: padId(name),
  length: PATTERN.step,
  start: sixteenth * PATTERN.step,
  velocity,
});

/** A beat to start from: the kick on one and three, the snare on two and four, the closed hat on every eighth, its offbeats softer. */
export const BEAT: Item[] = [
  beatStep("Kick", 0, 1),
  beatStep("Kick", 8, 1),
  beatStep("Snare", 4),
  beatStep("Snare", 12),
  ...[0, 2, 4, 6, 8, 10, 12, 14].map((sixteenth) =>
    beatStep("Closed Hat", sixteenth, sixteenth % 4 === 0 ? 0.8 : 0.5)
  ),
];

/** A beat to start from, its length with it. */
interface BeatPreset {
  items: readonly Item[];
  label: string;
  /** Its length, in steps. */
  length: number;
  value: string;
}

/** A beat of `steps`, each its pad by name, its sixteenth from 0 and how hard it plays. */
const beatOf = (steps: readonly [string, number, number?][]) =>
  steps.map(([name, sixteenth, velocity]) =>
    beatStep(name, sixteenth, velocity)
  );

/** The eighths of a bar of `steps` sixteenths from `from`, the off ones softer, on the closed hat. */
const hatsOf = (from = 0, steps = 16) =>
  Array.from({ length: steps / 2 }, (_, index): [string, number, number] => [
    "Closed Hat",
    from + index * 2,
    index % 2 === 0 ? 0.8 : 0.5,
  ]);

/** The beats to start from, the first the drum machine's own. */
export const BEATS: readonly BeatPreset[] = [
  { items: BEAT, label: "Backbeat", length: 16, value: "backbeat" },
  {
    items: beatOf([
      ["Kick", 0, 1],
      ["Kick", 4, 1],
      ["Kick", 8, 1],
      ["Kick", 12, 1],
      ["Clap", 4],
      ["Clap", 12],
      ["Open Hat", 2, 0.6],
      ["Open Hat", 6, 0.6],
      ["Open Hat", 10, 0.6],
      ["Open Hat", 14, 0.6],
    ]),
    label: "Four on the floor",
    length: 16,
    value: "four-on-the-floor",
  },
  {
    items: beatOf([
      ["Kick", 0, 1],
      ["Kick", 6, 0.8],
      ["Kick", 10, 1],
      ["Snare", 4],
      ["Snare", 12],
      ["Snare", 15, 0.4],
      ...hatsOf(),
    ]),
    label: "Breakbeat",
    length: 16,
    value: "breakbeat",
  },
  {
    items: beatOf([
      ["Kick", 0, 1],
      ["Kick", 7, 0.7],
      ["Snare", 8],
      ...hatsOf(),
    ]),
    label: "Half time",
    length: 16,
    value: "half-time",
  },
  {
    items: [
      ...BEAT,
      ...beatOf([
        ["Kick", 16, 1],
        ["Kick", 24, 1],
        ["Snare", 20],
        ["Snare", 28],
        ["Snare", 29, 0.5],
        ["Snare", 30, 0.6],
        ["Snare", 31, 0.7],
        ["Crash", 0, 0.7],
        ...hatsOf(16, 12),
      ]),
    ],
    label: "Two bars",
    length: 32,
    value: "two-bars",
  },
];

/** A kit to start from: the registry's sounds, each pad's moved by `patch` from them. */
interface KitPreset {
  label: string;
  patch: (state: DrumSynthState) => Partial<DrumSynthState>;
  value: string;
}

/** The kits to start from, the first the registry's own. */
export const KITS: readonly KitPreset[] = [
  { label: "Studio", patch: () => ({}), value: "studio" },
  {
    label: "Tight",
    patch: ({ decay, snap, tune }) => ({
      decay: decay - 1.5,
      snap: snap + 2,
      tune: tune + 2,
    }),
    value: "tight",
  },
  {
    label: "Deep",
    patch: ({ decay, tone, tune }) => ({
      decay: decay + 1.5,
      tone: tone - 1.5,
      tune: tune - 4,
    }),
    value: "deep",
  },
  {
    label: "Lo-fi",
    patch: ({ snap, tone }) => ({ snap: snap - 2, tone: tone - 3 }),
    value: "lo-fi",
  },
];

/** The kit chosen to start from, loaded as it is chosen. */
export const KIT_PRESET: ChoiceParameter = {
  default: KITS[0]?.value ?? "",
  id: "kit",
  kind: "choice",
  label: "Kit",
  options: KITS.map(({ label, value }) => ({ label, value })),
};

/** The beat chosen to start from, loaded as it is chosen. */
export const BEAT_PRESET: ChoiceParameter = {
  default: BEATS[0]?.value ?? "",
  id: "beat",
  kind: "choice",
  label: "Beat",
  options: BEATS.map(({ label, value }) => ({ label, value })),
};

/** The beat of `value`, the first when it names none. */
const beatNamed = (value: unknown) =>
  BEATS.find((each) => each.value === value) ?? (BEATS[0] as BeatPreset);

/** The pad `chain`'s Drum Synth in the kit of `value`: the registry's state, moved as the kit moves it. */
const padStateIn = (value: unknown, state: DrumSynthState) => ({
  ...state,
  ...(KITS.find((each) => each.value === value)?.patch(state) ?? {}),
});

/** A device's state as the chains keep it. */
type AnyState = Readonly<Record<string, ParameterValue>>;

/** The devices a kit knows, by id: the ones its rows may hold. */
export type KitDevices = ReadonlyMap<
  string,
  Device<readonly ParameterDescriptor[]>
>;

/** The devices the registry's kit holds, by id: its Drum Synths and its rooms; a kit given the library's knows every device. */
export const KIT_DEVICES: KitDevices = new Map(
  [drumSynthDevice, reverbDevice].map((device) => [
    device.id,
    device as unknown as Device<readonly ParameterDescriptor[]>,
  ])
);

/** A device of `devices`, as the chains describe it: its name, whether it plays notes, its state at rest and the state it keeps of one asked for. */
const describeIn =
  (devices: KitDevices) =>
  (id: string): ChainDeviceDescription | undefined => {
    const device = devices.get(id);
    return (
      device && {
        defaults: () => device.defaults() as AnyState,
        instrument: device.kind === "instrument",
        name: device.name,
        sanitize: (state) => device.sanitize(state as never) as AnyState,
      }
    );
  };

/** The registry's kit in the sound of the kit `value`: each pad's Drum Synth moved as that kit moves it. */
const rackIn = (value: unknown): Rack => ({
  ...KIT,
  chains: KIT.chains.map((chain) => ({
    ...chain,
    devices: chain.devices.map((device) =>
      device.device === drumSynthDevice.id
        ? {
            ...device,
            state: padStateIn(value, device.state as DrumSynthState),
          }
        : device
    ),
  })),
});

/** Where a pad sits between the speakers, from -1 (left) to 1 (right), written `L30`, `C`, `R15`. */
export const PAN: NumberParameter = {
  anchor: 0,
  default: 0,
  format: (value) => formatPan(value),
  id: "pan",
  label: "Pan",
  max: 1,
  min: -1,
  step: 0.01,
};

/** A row's controls, which its chain holds: its instrument's, a knob each as a person turns it and the agent sets it, and its pan. Each change is a step of the kit's history, on the chain. */
export interface RowControls {
  controls: DeviceControls<AnyState>;
  pan: Parameter;
}

/** A row's controls kept on its chain, and what keeps them there. */
interface KeptControls extends RowControls {
  /** The instrument they are the controls of, by its id on the chain. */
  instrument: string;
  /** Loads what the chain holds now, unless a change of theirs made it. */
  load: (row: RackChain) => void;
  /** The row's name when they were made: their panel is named after it. */
  name: string;
  stop: () => void;
}

/**
 * The controls of `row`'s instrument and its pan, kept on its chain: made
 * from what the chain holds, each change written to the chain through
 * `chains`, a gesture one write at its end, so one step of the kit's history,
 * and loaded again when the chain changes otherwise, by an undo, a kit chosen
 * or the agent through the chains. None for a row with no instrument the kit
 * knows.
 */
function rowControls(
  chains: DeviceChains,
  row: RackChain,
  { confirm, devices }: { confirm: string | undefined; devices: KitDevices }
): KeptControls | undefined {
  const instrument = row.devices.find((each) => each.instrument);
  const device = instrument ? devices.get(instrument.device) : undefined;
  if (!(instrument && device)) {
    return;
  }
  const controls = createDeviceControls(device, {
    confirm,
    id: row.id,
    // Named after its row, and its instrument when the row has a name of its own.
    label: row.name === device.name ? row.name : `${row.name}, ${device.name}`,
    state: instrument.state,
  }) as unknown as DeviceControls<AnyState>;
  const pan = createParameter(
    { ...PAN, id: `${row.id}.${PAN.id}` },
    { confirm, value: row.mix?.pan ?? 0 }
  );
  let loading = false;
  let writing = false;
  let open = false;
  // A change goes to the chain: a gesture opens one of the chains', which its commit ends, so it is one step.
  const forward =
    (write: (origin: ChangeOrigin) => void) => (change: ModelChange) => {
      if (loading) {
        return;
      }
      const origin = { reason: change.reason, source: change.source };
      if (change.type === "commit") {
        if (open) {
          open = false;
          chains.end();
        }
        return;
      }
      if (change.gesture && !open) {
        open = chains.begin(origin);
      }
      writing = true;
      try {
        write(origin);
      } finally {
        writing = false;
      }
      // A gesture given up puts the value back and commits nothing: the chains' gesture ends with it.
      if (change.reason === "cancel" && open) {
        open = false;
        chains.end();
      }
    };
  const stops = [
    ...device.parameters.map((descriptor) => {
      const parameter = controls.parameter(descriptor.id);
      return parameter.subscribe(
        forward((origin) =>
          chains.set(
            KIT_TRACK,
            instrument.id,
            { [descriptor.id]: parameter.get() },
            origin
          )
        )
      );
    }),
    pan.subscribe(
      forward((origin) =>
        chains.setChain(
          KIT_TRACK,
          KIT_RACK,
          row.id,
          { mix: { pan: Number(pan.get()) } },
          origin
        )
      )
    ),
  ];
  return {
    controls,
    instrument: instrument.id,
    load: (now) => {
      if (writing) {
        return;
      }
      const held = now.devices.find((each) => each.id === instrument.id);
      const place = now.mix?.pan ?? 0;
      loading = true;
      try {
        if (held && !controls.matches(held.state)) {
          controls.load(held.state, {
            reason: "chain",
            source: "programmatic",
          });
        }
        if (Number(pan.get()) !== place) {
          pan.set(place, { reason: "chain", source: "programmatic" });
        }
      } finally {
        loading = false;
      }
    },
    name: row.name,
    pan,
    stop: () => {
      for (const stop of stops) {
        stop();
      }
    },
  };
}

/** A control of a pad's panel: a number on a knob, a choice on a knob by its detents, or the volume, the pad's meter beside it. */
export interface PadControl {
  kind: "choice" | "number" | "volume";
  parameter: Parameter;
}

/** The group of the panel the pan joins, before the volume. */
const OUTPUT_GROUP = "Output";

/** A row's panel, group by group as its instrument has them, a Drum Synth's voice and tune, its decay, tone and snap, then its pan and its volume. */
export function panelOf({ controls, pan }: RowControls) {
  const volume = controls.parameter("volume");
  const controlOf = (parameter: Parameter): PadControl => {
    if (parameter === volume) {
      return { kind: "volume", parameter };
    }
    return {
      kind: parameter.descriptor.kind === "choice" ? "choice" : "number",
      parameter,
    };
  };
  return controls.groups.map((group) => ({
    controls: [
      ...(group.label === OUTPUT_GROUP ? [controlOf(pan)] : []),
      ...group.parameters.map(controlOf),
    ],
    label: group.label,
  }));
}

/** A name folded for a match: its accents and its case set aside. */
const ACCENTS = /\p{Diacritic}/gu;
const fold = (text: string) =>
  text.normalize("NFD").replace(ACCENTS, "").trim().toLowerCase();

/** How many steps each row plays, by its id: a row that plays the pattern's whole length is left out. */
export type RowLengths = Readonly<Record<string, number>>;

/** The rows' own lengths, as the kit's history keeps them: each change one step. */
export interface RowLengthsStore {
  get: () => RowLengths;
  readonly id: string;
  readonly label: string;
  /** Puts back a whole set of lengths, as undo does. */
  set: (value: unknown, origin?: ChangeOrigin) => ModelCallResult;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
}

/** The rows' own lengths: none to start, every row the pattern's length. */
function createRowLengths(): RowLengthsStore {
  let lengths: RowLengths = {};
  const listeners = new Set<(change: ModelChange) => void>();
  return {
    get: () => lengths,
    id: "row-lengths",
    label: "Row lengths",
    set: (value, origin = {}) => {
      if (typeof value !== "object" || value === null) {
        return { error: "Row lengths are steps by row.", ok: false };
      }
      const previous = lengths;
      lengths = value as RowLengths;
      const change = {
        previous,
        reason: origin.reason ?? "row length",
        source: origin.source ?? ("programmatic" as const),
        value: lengths,
      };
      for (const listener of listeners) {
        listener({ ...change, gesture: false, type: "change" });
        listener({ ...change, type: "commit" });
      }
      return { ok: true };
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** A recording a row plays: its name, its channels and its rate. */
export interface KitRecording {
  channels: readonly Float32Array[];
  name: string;
  sampleRate: number;
}

/** The recordings a kit holds, by id, for its rows to play: added as they are loaded, kept for as long as the kit, as a row's sound names one. */
export interface KitRecordings {
  /** Keeps `recording`, and gives its id. */
  add: (recording: KitRecording) => string;
  get: () => ReadonlyMap<string, KitRecording>;
  subscribe: (listener: () => void) => () => void;
}

/** A kit's recordings: none to start. */
function createRecordings(): KitRecordings {
  let held: ReadonlyMap<string, KitRecording> = new Map();
  const listeners = new Set<() => void>();
  let made = 0;
  return {
    add: (recording) => {
      made += 1;
      const id = `recording-${made}`;
      held = new Map([...held, [id, recording]]);
      for (const listener of listeners) {
        listener();
      }
      return id;
    },
    get: () => held,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** What a row plays, as a menu and the agent name it: a Drum Synth's voice, or an instrument the kit knows. */
export interface RowSound {
  /** The device at the head of the row's chain. */
  device: string;
  /** The name a new row takes: the voice's, or the instrument's. */
  label: string;
  /** For a Drum Synth: the voice it plays. */
  voice?: DrumSynthVoice;
}

/** The sounds a row of a kit that knows `devices` can play: the Drum Synth's voices, then the other instruments. */
export function rowSoundsOf(devices: KitDevices): RowSound[] {
  return [
    ...(devices.has(drumSynthDevice.id)
      ? DRUM_SYNTH_VOICES.map(({ label, value }) => ({
          device: drumSynthDevice.id,
          label,
          voice: value,
        }))
      : []),
    ...[...devices.values()]
      .filter(
        (device) =>
          device.kind === "instrument" && device.id !== drumSynthDevice.id
      )
      .map((device) => ({ device: device.id, label: device.name })),
  ];
}

/** The sound a pad's chain starts with, until its instrument comes in the same step. */
const UNTIL_ITS_INSTRUMENT: DrumSound = {
  decay: DRUM_DECAYS.kick,
  kind: "synth",
  tune: 0,
  voice: "kick",
};

/** The rows as a person's menus and the agent edit them, by name: each change one step of the kit's history. */
export interface Rows extends Model {
  /** Adds a row playing `sound` (a Drum Synth's voice, an instrument the kit knows, or a recording it holds, by name), named `name` or after its sound, on the first note from C2 no row answers. */
  add: (
    sound?: unknown,
    name?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Copies a row right after it, on the next note no row answers. */
  duplicate: (row: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Sets an effect on a row's chain, named by its device's name or its id: its parameters by id, such as `{ mix: 30 }`, kept in range. */
  effect: (
    row: unknown,
    effect: unknown,
    settings: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Sets how many steps a row plays, fewer than the pattern's, looping at its own length; `"pattern"` or none, the pattern's. Shortening takes away its steps past the end in the same step of undo. */
  length: (
    row: unknown,
    steps: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Sets a row's mix: its `gain` (0 to 2, 1 at unity), `pan` (-1 to 1), `muted` and `soloed`. */
  mix: (row: unknown, mix: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Moves a row to the place `to` from 0, or `"up"` or `"down"` a place. */
  move: (row: unknown, to: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Takes a row away with its steps; the last row stays. */
  remove: (row: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Names a row: a name no other row has. */
  rename: (
    row: unknown,
    name: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Has a row play a recording the kit holds, by its name or its id, in place of its instrument, and names the row after it unless another row has the name. */
  sample: (
    row: unknown,
    recording: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Sets how a row's recording plays: `tune` in semitones (-48 to 48) and `decay` in seconds (0.01 to 10). */
  setSample: (
    row: unknown,
    shape: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Gives a row another sound: a Drum Synth's voice, its other settings kept, or another instrument, in place of the one it had or of its recording. */
  sound: (
    row: unknown,
    sound: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** The sounds a row can play. */
  sounds: () => readonly RowSound[];
}

/** What a row plays, as the agent reads it. */
function soundNameOf(
  row: RackChain,
  devices: KitDevices,
  recordings: KitRecordings
) {
  const instrument = row.devices.find((device) => device.instrument);
  if (instrument?.device === drumSynthDevice.id) {
    const voice = DRUM_SYNTH_VOICES.find(
      (each) => each.value === instrument.state.voice
    );
    return `${drumSynthDevice.name}, ${voice?.label ?? String(instrument.state.voice)}`;
  }
  if (instrument) {
    return devices.get(instrument.device)?.name ?? instrument.device;
  }
  const sound = row.pad?.sound;
  return sound?.kind === "sample"
    ? `A recording, ${recordings.get().get(sound.recording)?.name ?? sound.recording}`
    : "Nothing";
}

/** A pattern as the kit keeps it: its name, its length in steps, its rows' own lengths and its steps. */
export interface KitPattern {
  id: string;
  items: readonly Item[];
  length: number;
  name: string;
  rowLengths: RowLengths;
}

/** The patterns as a person's menus and the agent edit them, by name: each change but a show one step of the kit's history. The pattern shown is the kit's `pattern`, `length` and `rowLengths`, which write to it as they change. */
export interface Patterns extends Model {
  /** Adds an empty pattern after the others, as long as the one shown, named `name` or by the first letter free, and shows it. */
  add: (name?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Takes away every step of a pattern, the one shown when none is named; its length and its rows' lengths stay. */
  clear: (pattern?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Copies a pattern right after it, the one shown when none is named, and shows the copy. */
  duplicate: (pattern?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** The patterns, in their order. */
  get: () => readonly KitPattern[];
  /** Takes a pattern away; the last one stays. */
  remove: (pattern: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Renames a pattern: a name no other pattern has. */
  rename: (
    pattern: unknown,
    name: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Puts back a whole list of patterns, as undo does: the pattern shown is one whose steps it changed, or the one shown still. */
  set: (value: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Shows a pattern, by its name or its id: the one the grid edits and the transport plays, no step of undo. While the transport plays, the pattern goes on from the step it is on. */
  show: (pattern: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** The id of the pattern shown. */
  shown: () => string;
}

/** What the kit asks of its patterns besides: the steps and the lengths of rows taken away, taken from the patterns not shown. */
interface KitPatterns extends Patterns {
  prune: (rows: ReadonlySet<string>, origin: ChangeOrigin) => void;
}

/** The first letter no pattern is named, then "Pattern 27" and on. */
const freePatternName = (names: ReadonlySet<string>) => {
  for (let code = 65; code <= 90; code += 1) {
    const letter = String.fromCharCode(code);
    if (!names.has(fold(letter))) {
      return letter;
    }
  }
  let count = 27;
  while (names.has(fold(`Pattern ${count}`))) {
    count += 1;
  }
  return `Pattern ${count}`;
};

const isPattern = (value: unknown): value is KitPattern => {
  const each = value as Partial<KitPattern> | null;
  return (
    typeof each === "object" &&
    each !== null &&
    typeof each.id === "string" &&
    typeof each.name === "string" &&
    typeof each.length === "number" &&
    Array.isArray(each.items) &&
    typeof each.rowLengths === "object" &&
    each.rowLengths !== null
  );
};

/**
 * The kit's patterns, the first named A and holding what the kit starts
 * with. The pattern shown lives in `pattern`, `length` and `rowLengths`: a
 * commit of theirs writes it here, one step of the history that tracks this
 * model, and showing another loads it into them, which is no step. An undo
 * or a redo shows a pattern whose steps it changed, so what it takes back is
 * seen.
 */
function createPatterns({
  length,
  pattern,
  rowLengths,
}: Pick<Kit, "length" | "pattern" | "rowLengths">): KitPatterns {
  const refuse = (error: string): ModelCallResult => ({ error, ok: false });
  const live = (id: string, name: string): KitPattern => ({
    id,
    items: pattern.get(),
    length: Number(length.get()),
    name,
    rowLengths: rowLengths.get(),
  });
  let list: readonly KitPattern[] = [live("pattern-1", "A")];
  let shownId = "pattern-1";
  let made = 1;
  // While a pattern is loaded into the live models, what they tell is not written back.
  let loading = false;
  const listeners = new Set<(change: ModelChange) => void>();
  const tell = (
    previous: readonly KitPattern[],
    origin: ChangeOrigin,
    committed: boolean
  ) => {
    const change = {
      previous,
      reason: origin.reason ?? "patterns",
      source: origin.source ?? ("programmatic" as const),
      value: list,
    };
    for (const listener of listeners) {
      listener({ ...change, gesture: false, type: "change" });
      if (committed) {
        listener({ ...change, type: "commit" });
      }
    }
  };
  const commit = (next: readonly KitPattern[], origin: ChangeOrigin) => {
    const previous = list;
    list = next;
    tell(previous, origin, true);
  };
  const entryOf = (id: string) => list.find((each) => each.id === id);
  const patternOf = (asked: unknown) => {
    if (asked === undefined || asked === null) {
      return entryOf(shownId);
    }
    if (typeof asked !== "string") {
      return;
    }
    const wanted = fold(asked);
    return list.find((each) => each.id === asked || fold(each.name) === wanted);
  };
  const noPattern = (asked: unknown) =>
    refuse(
      `No pattern is ${JSON.stringify(asked)}. The patterns are ${list
        .map((each) => each.name)
        .join(", ")}.`
    );
  const told = (origin: ChangeOrigin, reason: string) => ({
    ...origin,
    reason: origin.reason ?? reason,
  });
  const nextId = () => {
    made += 1;
    while (list.some((each) => each.id === `pattern-${made}`)) {
      made += 1;
    }
    return `pattern-${made}`;
  };

  /** Puts `entry` in the live models, as `origin`: nothing of theirs is written back, and nothing past an end is taken away. */
  const load = (entry: KitPattern, origin: ChangeOrigin) => {
    loading = true;
    try {
      if (rowLengths.get() !== entry.rowLengths) {
        rowLengths.set(entry.rowLengths, origin);
      }
      if (Number(length.get()) !== entry.length) {
        length.set(entry.length, origin);
      }
      if (pattern.get() !== entry.items) {
        pattern.set(entry.items, origin);
      }
    } finally {
      loading = false;
    }
  };

  // The pattern shown, written as its live models commit: one step of undo with what made them.
  const write = (origin: ChangeOrigin) => {
    const at = list.findIndex((each) => each.id === shownId);
    const was = list[at];
    if (loading || !was) {
      return;
    }
    const now = live(was.id, was.name);
    if (
      now.items !== was.items ||
      now.length !== was.length ||
      now.rowLengths !== was.rowLengths
    ) {
      commit(list.with(at, now), origin);
    }
  };
  for (const model of [rowLengths, length, pattern]) {
    model.subscribe((change) => {
      if (change.type === "commit") {
        write({ reason: change.reason, source: change.source });
      }
    });
  }

  const show: Patterns["show"] = (asked, origin = {}) => {
    const entry = patternOf(asked);
    if (!entry) {
      return noPattern(asked);
    }
    if (entry.id !== shownId) {
      shownId = entry.id;
      load(entry, { reason: "show", source: origin.source });
      // A show is told and not committed: no history records it.
      tell(list, { reason: "show", source: origin.source }, false);
    }
    return { ok: true, shown: entry.name };
  };

  /** Adds `entry` at `at` as one step, and shows it. */
  const insert = (entry: KitPattern, at: number, origin: ChangeOrigin) => {
    commit([...list.slice(0, at), entry, ...list.slice(at)], origin);
    show(entry.id, origin);
    return { name: entry.name, ok: true as const };
  };

  const add: Patterns["add"] = (asked, origin = {}) => {
    const names = new Set(list.map((each) => fold(each.name)));
    const name =
      typeof asked === "string" && asked.trim() ? asked.trim() : undefined;
    if (name && names.has(fold(name))) {
      return refuse(`A pattern is named ${name} already.`);
    }
    return insert(
      {
        id: nextId(),
        items: [],
        length: Number(length.get()),
        name: name ?? freePatternName(names),
        rowLengths: {},
      },
      list.length,
      told(origin, "add pattern")
    );
  };

  const duplicate: Patterns["duplicate"] = (asked, origin = {}) => {
    const entry = patternOf(asked);
    if (!entry) {
      return noPattern(asked);
    }
    const names = new Set(list.map((each) => fold(each.name)));
    let name = `${entry.name} 2`;
    for (let count = 3; names.has(fold(name)); count += 1) {
      name = `${entry.name} ${count}`;
    }
    return insert(
      { ...entry, id: nextId(), name },
      list.indexOf(entry) + 1,
      told(origin, "duplicate pattern")
    );
  };

  const clear: Patterns["clear"] = (asked, origin = {}) => {
    const entry = patternOf(asked);
    if (!entry) {
      return noPattern(asked);
    }
    if (entry.items.length === 0) {
      return { ok: true };
    }
    const by = told(origin, "clear pattern");
    if (entry.id === shownId) {
      return pattern.set([], by);
    }
    commit(list.with(list.indexOf(entry), { ...entry, items: [] }), by);
    return { ok: true };
  };

  const rename: Patterns["rename"] = (asked, name, origin = {}) => {
    const entry = patternOf(asked);
    if (!entry || asked === undefined) {
      return noPattern(asked);
    }
    const wanted = typeof name === "string" ? name.trim() : "";
    if (!wanted) {
      return refuse("A pattern's name is some text.");
    }
    if (
      list.some((each) => each !== entry && fold(each.name) === fold(wanted))
    ) {
      return refuse(`A pattern is named ${wanted} already.`);
    }
    if (wanted !== entry.name) {
      commit(
        list.with(list.indexOf(entry), { ...entry, name: wanted }),
        told(origin, "rename pattern")
      );
    }
    return { name: wanted, ok: true };
  };

  const remove: Patterns["remove"] = (asked, origin = {}) => {
    const entry = patternOf(asked);
    if (!entry || asked === undefined) {
      return noPattern(asked);
    }
    if (list.length === 1) {
      return refuse("The last pattern stays.");
    }
    const at = list.indexOf(entry);
    const by = told(origin, "remove pattern");
    const next = list.filter((each) => each !== entry);
    // The pattern shown taken away shows the one after it, or the one before.
    const neighbour = next[Math.min(at, next.length - 1)];
    if (entry.id === shownId && neighbour) {
      show(neighbour.id, by);
    }
    commit(next, by);
    return { ok: true };
  };

  const set: Patterns["set"] = (value, origin = {}) => {
    if (!(Array.isArray(value) && value.length > 0 && value.every(isPattern))) {
      return refuse(
        "Patterns are a list of at least one { id, name, length, rowLengths, items }."
      );
    }
    const previous = list;
    const at = previous.findIndex((each) => each.id === shownId);
    list = value as readonly KitPattern[];
    // Shown: a pattern whose steps came back or changed, the one shown when it is one of them or nothing changed, else the one before its place, as the one it was added after.
    const changed = list.filter((each) => !previous.includes(each));
    const stays = entryOf(shownId);
    const next =
      stays && (changed.length === 0 || changed.includes(stays))
        ? stays
        : (changed[0] ?? list[Math.min(Math.max(at - 1, 0), list.length - 1)]);
    if (next) {
      shownId = next.id;
      load(next, origin);
    }
    tell(previous, origin, true);
    return { ok: true };
  };

  const actions: Record<
    string,
    (args: unknown[], origin: ChangeOrigin) => ModelCallResult
  > = {
    add: ([name], origin) => add(name, origin),
    clear: ([which], origin) => clear(which, origin),
    duplicate: ([which], origin) => duplicate(which, origin),
    remove: ([which], origin) => remove(which, origin),
    rename: ([which, name], origin) => rename(which, name, origin),
    show: ([which], origin) => show(which, origin),
  };

  return {
    add,
    agent: {
      actions: Object.keys(actions),
      call: (action, args, origin) =>
        actions[action]?.(args, origin) ??
        refuse(`The patterns have no ${action}.`),
      component: "patterns",
      read: () => ({
        patterns: list.map((each) => ({
          name: each.name,
          steps: each.length,
          struck: each.items.length,
          ...(each.id === shownId ? { shown: true } : {}),
        })),
      }),
    },
    clear,
    duplicate,
    get: () => list,
    id: "patterns",
    label: "Patterns",
    prune: (rows, origin) => {
      const next = list.map((each) => {
        if (each.id === shownId) {
          return each;
        }
        const kept = each.items.filter((item) => rows.has(item.lane));
        const lengths = Object.entries(each.rowLengths);
        const stay = lengths.filter(([row]) => rows.has(row));
        if (
          kept.length === each.items.length &&
          stay.length === lengths.length
        ) {
          return each;
        }
        return {
          ...each,
          items: kept,
          rowLengths: Object.fromEntries(stay),
        };
      });
      if (next.some((each, at) => each !== list[at])) {
        commit(next, origin);
      }
    },
    remove,
    rename,
    set,
    show,
    shown: () => shownId,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/**
 * The rows of a kit as one model, by row name: what the block's menus and the
 * agent add, copy, move, name, mix and sound, each one step of `history`,
 * written to the chains of the kit's rack. A row is named by its name, its id
 * or the note it answers.
 */
function createRows({
  chains,
  devices,
  history,
  patternSteps,
  recordings,
  rowLengths,
  rows,
  tracks,
}: {
  chains: DeviceChains;
  devices: KitDevices;
  history: ModelHistory;
  /** How many steps the pattern has now. */
  patternSteps: () => number;
  recordings: KitRecordings;
  rowLengths: RowLengthsStore;
  rows: () => readonly RackChain[];
  tracks: Tracks;
}): Rows {
  const refuse = (error: string): ModelCallResult => ({ error, ok: false });
  const sounds = () => rowSoundsOf(devices);
  const rowOf = (asked: unknown) => {
    if (typeof asked === "number") {
      return rows().find((row) => row.pad?.note === asked);
    }
    if (typeof asked !== "string") {
      return;
    }
    const wanted = fold(asked);
    return rows().find((row) => row.id === asked || fold(row.name) === wanted);
  };
  const noRow = (asked: unknown) =>
    refuse(
      `No row is ${JSON.stringify(asked)}. The rows are ${rows()
        .map((row) => row.name)
        .join(", ")}.`
    );
  const soundOf = (asked: unknown) => {
    if (typeof asked !== "string") {
      return;
    }
    const wanted = fold(asked);
    return sounds().find(
      (each) =>
        fold(each.label) === wanted ||
        each.voice === wanted ||
        (each.voice === undefined && fold(each.device) === wanted)
    );
  };
  /** A recording the kit holds, by its id or its name, with its id. */
  const recordingOf = (asked: unknown) => {
    if (typeof asked !== "string") {
      return;
    }
    const wanted = fold(asked);
    return [...recordings.get()]
      .map(([id, recording]) => ({ id, ...recording }))
      .find((each) => each.id === asked || fold(each.name) === wanted);
  };
  /** The sound of a pad that plays the recording `id`, as long as it lasts up to its decay. */
  const sampleSound = (id: string): DrumSound => ({
    decay: SAMPLE_DECAY,
    kind: "sample",
    recording: id,
    tune: 0,
  });
  const noSound = (asked: unknown) =>
    refuse(
      `A row plays one of ${sounds()
        .map((each) => each.label)
        .join(", ")}. ${JSON.stringify(asked)} is none of them.`
    );
  /** `base`, or "Base 2", "Base 3"... when a row has it. */
  const freeName = (base: string) => {
    const names = new Set(rows().map((row) => fold(row.name)));
    let name = base;
    for (let count = 2; names.has(fold(name)); count += 1) {
      name = `${base} ${count}`;
    }
    return name;
  };
  /** The first note from C2 (36) that no row answers, round past 127 to 0; none once every note has a row. */
  const freeNote = (): number | undefined => {
    const used = new Set(
      rows().flatMap((row) => (row.pad ? [row.pad.note] : []))
    );
    for (let step = 0; step < 128; step += 1) {
      const note = (36 + step) % 128;
      if (!used.has(note)) {
        return note;
      }
    }
  };
  /** Puts `sound`'s device at the head of the row `id`, a Drum Synth on its voice. */
  const play = (id: string, wanted: RowSound, origin: ChangeOrigin) => {
    const added = chains.add(
      KIT_TRACK,
      wanted.device,
      { chain: id, rack: KIT_RACK },
      origin
    );
    if (!(added.ok && wanted.voice)) {
      return added;
    }
    return chains.set(
      KIT_TRACK,
      String(added.id),
      drumSynthPreset(wanted.voice),
      origin
    );
  };
  const told = (origin: ChangeOrigin, reason: string) => ({
    ...origin,
    reason: origin.reason ?? reason,
  });

  /** A row playing a recording, on `note`, named `name` or after it. */
  const addRecording = (
    recording: { id: string; name: string },
    name: unknown,
    note: number,
    origin: ChangeOrigin
  ): ModelCallResult => {
    const label = freeName(
      typeof name === "string" && name.trim() ? name.trim() : recording.name
    );
    const made = chains.pad(
      KIT_TRACK,
      KIT_RACK,
      note,
      sampleSound(recording.id),
      label,
      told(origin, "add row")
    );
    const row = rows().find((each) => each.pad?.note === note);
    return made.ok && row ? { name: label, note, ok: true, row: row.id } : made;
  };

  const add: Rows["add"] = (asked, name, origin = {}) => {
    const sound = soundOf(asked);
    const recording = sound ? undefined : recordingOf(asked);
    if (!(sound || recording)) {
      return noSound(asked);
    }
    const note = freeNote();
    if (note === undefined) {
      return refuse("Every note has a row already.");
    }
    if (recording) {
      return addRecording(recording, name, note, origin);
    }
    if (!sound) {
      return noSound(asked);
    }
    const label = freeName(
      typeof name === "string" && name.trim() ? name.trim() : sound.label
    );
    const by = told(origin, "add row");
    return history.batch(() => {
      const made = chains.pad(
        KIT_TRACK,
        KIT_RACK,
        note,
        UNTIL_ITS_INSTRUMENT,
        label,
        by
      );
      const row = rows().find((each) => each.pad?.note === note);
      if (!(made.ok && row)) {
        return made.ok ? refuse("The row could not be made.") : made;
      }
      const played = play(row.id, sound, by);
      return played.ok ? { name: label, note, ok: true, row: row.id } : played;
    });
  };

  const remove: Rows["remove"] = (asked, origin = {}) => {
    const row = rowOf(asked);
    if (!row) {
      return noRow(asked);
    }
    if (rows().length === 1) {
      return refuse(`${row.name} is the kit's last row: it stays.`);
    }
    return chains.removeChain(
      KIT_TRACK,
      KIT_RACK,
      row.id,
      told(origin, "remove row")
    );
  };

  const rename: Rows["rename"] = (asked, name, origin = {}) => {
    const row = rowOf(asked);
    if (!row) {
      return noRow(asked);
    }
    const wanted = typeof name === "string" ? name.trim() : "";
    if (!wanted) {
      return refuse("A row's name is some text.");
    }
    const other = rows().find(
      (each) => each.id !== row.id && fold(each.name) === fold(wanted)
    );
    if (other) {
      return refuse(`Another row is named ${other.name}.`);
    }
    return chains.setChain(
      KIT_TRACK,
      KIT_RACK,
      row.id,
      { name: wanted },
      told(origin, "rename row")
    );
  };

  const duplicate: Rows["duplicate"] = (asked, origin = {}) => {
    const row = rowOf(asked);
    if (!row) {
      return noRow(asked);
    }
    const by = told(origin, "duplicate row");
    // The copy plays as many steps as the row, in the same step.
    return history.batch(() => {
      const done = chains.duplicateChain(KIT_TRACK, KIT_RACK, row.id, by);
      const own = rowLengths.get()[row.id];
      const copy = (done as { chain?: string }).chain;
      if (done.ok && copy && own !== undefined) {
        rowLengths.set({ ...rowLengths.get(), [copy]: own }, by);
      }
      return done;
    });
  };

  /** The effects on a row's chain, past its instrument, each with its device's name. */
  const effectsOf = (row: RackChain) =>
    row.devices
      .filter((device) => !device.instrument)
      .map((device) => ({
        device,
        name: devices.get(device.device)?.name ?? device.device,
      }));
  const effect: Rows["effect"] = (asked, which, settings, origin = {}) => {
    const row = rowOf(asked);
    if (!row) {
      return noRow(asked);
    }
    const effects = effectsOf(row);
    const wanted = typeof which === "string" ? fold(which) : undefined;
    const found = effects.find(
      (each) => each.device.id === which || fold(each.name) === wanted
    );
    if (!found) {
      return refuse(
        effects.length > 0
          ? `${row.name} has no effect ${JSON.stringify(which)}. Its effects are ${effects.map((each) => each.name).join(", ")}.`
          : `${row.name} has no effect.`
      );
    }
    if (typeof settings !== "object" || settings === null) {
      return refuse(
        "An effect's settings are its parameters by id, such as { mix: 30 }."
      );
    }
    return chains.set(
      KIT_TRACK,
      found.device.id,
      settings,
      told(origin, "effect")
    );
  };

  const length: Rows["length"] = (asked, steps, origin = {}) => {
    const row = rowOf(asked);
    if (!row) {
      return noRow(asked);
    }
    const whole = patternSteps();
    const own =
      steps === "pattern" || steps === null || steps === undefined
        ? whole
        : steps;
    if (
      typeof own !== "number" ||
      !Number.isInteger(own) ||
      own < 1 ||
      own > whole
    ) {
      return refuse(
        `A row plays 1 to ${whole} steps, the pattern's length at most, or "pattern". ${JSON.stringify(steps)} is not.`
      );
    }
    const { [row.id]: _, ...others } = rowLengths.get();
    return rowLengths.set(
      own === whole ? others : { ...others, [row.id]: own },
      told(origin, "row length")
    );
  };

  const move: Rows["move"] = (asked, to, origin = {}) => {
    const row = rowOf(asked);
    if (!row) {
      return noRow(asked);
    }
    const at = rows().indexOf(row);
    const steps: Record<string, number> = { down: at + 1, up: at - 1 };
    const place = typeof to === "string" ? steps[to] : to;
    if (typeof place !== "number" || !Number.isFinite(place)) {
      return refuse(
        `A row moves to a place from 0, or "up" or "down". ${JSON.stringify(to)} is not.`
      );
    }
    return chains.moveChain(
      KIT_TRACK,
      KIT_RACK,
      row.id,
      place,
      told(origin, "move row")
    );
  };

  const mix: Rows["mix"] = (asked, wanted, origin = {}) => {
    const row = rowOf(asked);
    if (!row) {
      return noRow(asked);
    }
    const { gain, muted, pan, soloed } = (wanted ?? {}) as Record<
      string,
      unknown
    >;
    const held = (value: number, low: number, high: number) =>
      Math.min(high, Math.max(low, value));
    return chains.setChain(
      KIT_TRACK,
      KIT_RACK,
      row.id,
      {
        mix: {
          ...(typeof gain === "number" ? { gain: held(gain, 0, 2) } : {}),
          ...(typeof pan === "number" ? { pan: held(pan, -1, 1) } : {}),
          ...(typeof muted === "boolean" ? { muted } : {}),
          ...(typeof soloed === "boolean" ? { soloed } : {}),
        },
      },
      told(origin, "mix row")
    );
  };

  const sound: Rows["sound"] = (asked, wanted, origin = {}) => {
    const row = rowOf(asked);
    if (!row) {
      return noRow(asked);
    }
    const next = soundOf(wanted);
    if (!next) {
      return noSound(wanted);
    }
    const by = told(origin, "row sound");
    const instrument = row.devices.find((device) => device.instrument);
    // Another voice of the same Drum Synth: its other settings stay.
    if (instrument?.device === next.device && next.voice) {
      return chains.set(KIT_TRACK, instrument.id, { voice: next.voice }, by);
    }
    return history.batch(() => {
      if (instrument) {
        const removed = chains.remove(KIT_TRACK, instrument.id, by);
        if (!removed.ok) {
          return removed;
        }
      }
      return play(row.id, next, by);
    });
  };

  const sample: Rows["sample"] = (asked, wanted, origin = {}) => {
    const row = rowOf(asked);
    if (!row?.pad) {
      return noRow(asked);
    }
    const recording = recordingOf(wanted);
    if (!recording) {
      return refuse(
        `The kit holds the recordings ${
          [...recordings.get().values()].map((each) => each.name).join(", ") ||
          "none yet"
        }. ${JSON.stringify(wanted)} is none of them.`
      );
    }
    const named = rows().some(
      (each) => each.id !== row.id && fold(each.name) === fold(recording.name)
    );
    // The pad's sound, its instrument giving way, its name the recording's: one step.
    return chains.pad(
      KIT_TRACK,
      KIT_RACK,
      row.pad.note,
      sampleSound(recording.id),
      named ? row.name : recording.name,
      told(origin, "row sample")
    );
  };

  const setSample: Rows["setSample"] = (asked, shape, origin = {}) => {
    const row = rowOf(asked);
    if (!row) {
      return noRow(asked);
    }
    if (
      row.pad?.sound?.kind !== "sample" ||
      row.devices.some((each) => each.instrument)
    ) {
      return refuse(`${row.name} plays no recording.`);
    }
    return chains.changePad(
      KIT_TRACK,
      KIT_RACK,
      row.id,
      shape,
      told(origin, "row sample")
    );
  };

  const actions: Record<
    string,
    (args: unknown[], origin: ChangeOrigin) => ModelCallResult
  > = {
    add: ([what, name], origin) => add(what, name, origin),
    duplicate: ([row], origin) => duplicate(row, origin),
    effect: ([row, which, settings], origin) =>
      effect(row, which, settings, origin),
    length: ([row, steps], origin) => length(row, steps, origin),
    mix: ([row, wanted], origin) => mix(row, wanted, origin),
    move: ([row, to], origin) => move(row, to, origin),
    remove: ([row], origin) => remove(row, origin),
    rename: ([row, name], origin) => rename(row, name, origin),
    sample: ([row, recording], origin) => sample(row, recording, origin),
    setSample: ([row, shape], origin) => setSample(row, shape, origin),
    sound: ([row, wanted], origin) => sound(row, wanted, origin),
  };

  return {
    add,
    agent: {
      actions: Object.keys(actions),
      call: (action, args, origin) =>
        actions[action]?.(args, origin) ??
        refuse(`The rows have no ${action}.`),
      component: "rows",
      read: () => ({
        rows: rows().map((row) => ({
          name: row.name,
          note: row.pad?.note,
          sound: soundNameOf(row, devices, recordings),
          ...(rowLengths.get()[row.id] === undefined
            ? {}
            : { steps: rowLengths.get()[row.id] }),
          ...(row.mix ? { mix: row.mix } : {}),
          ...(effectsOf(row).length > 0
            ? {
                effects: effectsOf(row).map((each) => ({
                  name: each.name,
                  settings: each.device.state,
                })),
              }
            : {}),
        })),
        recordings: [...recordings.get().values()].map((each) => each.name),
        sounds: sounds().map((each) => each.label),
      }),
    },
    duplicate,
    effect,
    id: "rows",
    length,
    label: "Rows",
    mix,
    move,
    remove,
    rename,
    sample,
    setSample,
    sound,
    sounds,
    subscribe: (listener) => tracks.subscribe(listener),
  };
}

/** What is struck and what plays: the rows, a Drum Rack's chains on the kit's track, struck as pads, the velocity of the computer's keys, the patterns, the one shown with its length, and the swing, the row chosen and its controls, the transport and the recording of the pads into the pattern, each the agent's too, the level of the row chosen, the kit's history, and the bars the pattern and the transport count in. */
export interface Kit {
  /** The beat chosen to start from. */
  beatPreset: Parameter;
  /** What edits the rows, the chains of the rack on the kit's track: each change a step of the kit's history. */
  chains: DeviceChains;
  /** The row chosen, by its id, among the rows there are: the one whose velocities the grid draws, and whose controls the panel shows. */
  chosen: Parameter;
  /** The controls of the row `id`, kept on its chain; none for a row with no instrument the kit knows. */
  controlsOf: (id: string) => RowControls | undefined;
  history: ModelHistory;
  /** The kit chosen to start from. */
  kitPreset: Parameter;
  /** The length of the pattern shown, in steps: each change written to it, a step of the kit's history. */
  length: Parameter;
  levels: Levels;
  meter: Meter;
  /** The rows struck as pads, a pad a row, following the rows. */
  pads: Trigger;
  /** The steps of the pattern shown, a lane a row, following the rows: each change written to it, a step of the kit's history. */
  pattern: Sequence;
  /** The patterns, the one shown in `pattern`, `length` and `rowLengths`: added, copied, cleared, named, taken away and shown, by name. */
  patterns: Patterns;
  /** The rack of the rows, as it is now: what the kit's sound plays. */
  rack: () => Rack;
  recording: NoteRecording;
  /** The recordings the rows may play, added as they are loaded. */
  recordings: KitRecordings;
  /** How many steps each row of the pattern shown plays, a row that plays its whole length left out: each change written to it, a step of the kit's history. */
  rowLengths: RowLengthsStore;
  /** The rows, the rack's chains, in their order. */
  rows: () => readonly RackChain[];
  /** The rows as a person's menus and the agent edit them, by name: added, copied, moved, named, mixed, sounded, given a recording and taken away. */
  rowsEditor: Rows;
  swing: Parameter;
  /** The kit's track, which holds the rack: what the history keeps of the rows. */
  tracks: Tracks;
  transport: Transport;
  velocity: Parameter;
}

/** The pads struck, as a recording hears them: each by the note its row answers, from a pointer, the computer's keys, a MIDI device or the agent; what the pattern plays is not heard. */
export const padInputOf = (
  pads: Pick<Trigger, "onNote" | "spec">
): NoteInput => ({
  start: () => {
    let stop: (() => void) | undefined;
    return Promise.resolve({
      listen: (heard) => {
        stop?.();
        stop = pads.onNote((event) => {
          const pitch =
            pads.spec.kind === "pads"
              ? pads.spec.pads.find((pad) => pad.id === event.target)?.note
              : undefined;
          if (pitch !== undefined) {
            heard({ on: event.type === "on", pitch, velocity: event.velocity });
          }
        });
      },
      stop: () => stop?.(),
    });
  },
});

/** The pads a trigger has now. */
const padsNow = (pads: Pick<Trigger, "spec">) =>
  pads.spec.kind === "pads" ? pads.spec.pads : [];

/**
 * The edits a pass recorded on the pads makes in `pattern`: each hit on the
 * step nearest it, in the row whose note it is, at its velocity, one rounding
 * up to the pattern's end coming round to its start; on a step already on,
 * its velocity; two hits on one step, the last.
 */
export const stepsRecorded =
  ({
    pads,
    pattern,
  }: {
    pads: Pick<Trigger, "spec">;
    pattern: Pick<Sequence, "get" | "lanes" | "length">;
  }) =>
  ({ notes }: NotePass): Edit[] => {
    const length = pattern.length();
    // A row of its own length loops at it: a hit lands on the step it plays then.
    const loopOf = (lane: string) => {
      const steps = pattern.lanes().find((each) => each.id === lane)?.steps;
      return steps === undefined ? length : steps * PATTERN.step;
    };
    const hits = new Map<string, Omit<Item, "id">>();
    for (const note of notes) {
      const pad = padsNow(pads).find((each) => each.note === note.pitch);
      if (!pad) {
        continue;
      }
      const start =
        ((Math.round(note.start / PATTERN.step) * PATTERN.step) % length) %
        loopOf(pad.id);
      hits.set(`${pad.id}@${start}`, {
        lane: pad.id,
        length: PATTERN.step,
        start,
        velocity: note.velocity,
      });
    }
    const items = pattern.get();
    return [...hits.values()].map((hit): Edit => {
      const there = items.find(
        (item) =>
          item.lane === hit.lane && Math.abs(item.start - hit.start) < 1e-9
      );
      return there
        ? { fields: { velocity: hit.velocity }, id: there.id, type: "set" }
        : { item: hit, type: "add" };
    });
  };

/**
 * Keeps the bars on `length`: the meter, so the pattern and the transport end
 * where it does, and the transport's loop, the playhead brought into it when
 * it shortens under it; when a person or the agent shortens it, the steps past
 * its end are taken away in the same step of undo. Undo and redo put the steps
 * back with the length, and take none away.
 */
function followLength({
  history,
  length,
  meter,
  pattern,
  transport,
}: Pick<Kit, "history" | "length" | "meter" | "pattern" | "transport">) {
  length.subscribe((change) => {
    const beats = beatsOf(length.get());
    const origin = { reason: "length", source: change.source };
    if (change.type === "change") {
      if (meter.length() !== beats) {
        const at = transport.beat();
        meter.set({ ...meter.get(), length: beats }, origin);
        transport.loop(0, beats, origin);
        if (at >= beats) {
          transport.seek(at % beats, origin);
        }
      }
      return;
    }
    const past = pattern.get().filter((item) => item.start >= beats);
    if (RESTORED.has(change.reason) || past.length === 0) {
      return;
    }
    history.join(() =>
      pattern.edit(
        past.map((item) => ({ id: item.id, type: "remove" as const })),
        origin
      )
    );
  });
}

/**
 * Loads the kit and the beat as a person or the agent chooses them, in the
 * same step of undo as the choice: the registry's rows in the kit's sound,
 * a row taken away back and a row added gone with its steps; the beat's
 * steps on the rows it names, and its length. Undo and redo put the rows and
 * the steps back with the choice, and load nothing.
 */
function followPresets({
  beatPreset,
  chains,
  history,
  kitPreset,
  length,
  pattern,
  rows,
  tracks,
}: Pick<
  Kit,
  | "beatPreset"
  | "chains"
  | "history"
  | "kitPreset"
  | "length"
  | "pattern"
  | "rows"
  | "tracks"
>) {
  kitPreset.subscribe((change) => {
    if (change.type !== "commit" || RESTORED.has(change.reason)) {
      return;
    }
    const origin = { reason: "kit", source: change.source };
    history.join(() =>
      tracks.setDevices(
        KIT_TRACK,
        chains
          .devices(KIT_TRACK)
          .map((device) =>
            device.id === KIT_RACK
              ? { ...device, rack: rackIn(kitPreset.get()) }
              : device
          ),
        origin
      )
    );
  });
  beatPreset.subscribe((change) => {
    if (change.type !== "commit" || RESTORED.has(change.reason)) {
      return;
    }
    const origin = { reason: "beat", source: change.source };
    const beat = beatNamed(beatPreset.get());
    const lanes = new Set(rows().map((row) => row.id));
    history.join(() => {
      length.set(beat.length, origin);
      return pattern.set(
        beat.items.filter((item) => lanes.has(item.lane)),
        origin
      );
    });
  });
}

/** What tells two lists of rows apart for what follows them: their ids and names, and their notes. */
/** The pattern's lanes for `rows`: a lane a row, named after it, with its own steps when it plays fewer than the pattern's. */
const lanesOf = (
  rows: readonly RackChain[],
  lengths: RowLengths,
  steps: number
) =>
  rows.map((row) => {
    const own = lengths[row.id];
    return own !== undefined && own < steps
      ? { id: row.id, label: row.name, steps: own }
      : { id: row.id, label: row.name };
  });

const keyOf = (rows: readonly RackChain[], notes: boolean) =>
  rows
    .map((row) => [row.id, row.name, notes ? row.pad?.note : ""].join("\u0000"))
    .join("\u0001");

/**
 * The rows, the pads, the pattern, the row chosen, each row's controls and
 * the transport looping the pattern's bars, each the agent's too, starting
 * from the kit and the beat of `start`, with nothing to undo. The rows are
 * the chains of a drum rack on the kit's track, edited through `chains`: the
 * pattern's lanes, the pads and the row chosen follow them, and a row taken
 * away takes its steps in the same step of undo. A change of the rows, of a
 * row's sound or of the pattern is a step of the kit's history, and so is a
 * kit or a beat chosen, with what it loads.
 */
export function createKit(
  confirm?: string,
  start: { beat?: string; kit?: string } = {},
  {
    devices = KIT_DEVICES,
  }: {
    /** The devices its rows may hold: the registry's kit's, a Drum Synth and a reverb, by default; the library's for any instrument as a row. */
    devices?: KitDevices;
  } = {}
): Kit {
  const beat = beatNamed(start.beat);
  const kit = start.kit ?? KIT_PRESET.default;
  const beats = beatsOf(beat.length);
  // The bars the pattern and the transport count in, as long as the pattern.
  const meter = createMeter({ length: beats });
  const pattern = createSequence(PATTERN, {
    confirm,
    items: beat.items,
    lengthChanges: meter.subscribe,
    places: meter,
  });
  const length = createParameter(LENGTH, { confirm, value: beat.length });
  const swing = createParameter(SWING, { confirm });
  const kitPreset = createParameter(KIT_PRESET, { confirm, value: kit });
  const beatPreset = createParameter(BEAT_PRESET, {
    confirm,
    value: beat.value,
  });
  const history = createModelHistory();
  // The kit's track, whose rack's chains are the rows, in the sound of the kit chosen.
  const tracks = createTracks({
    batch: history.batch,
    confirm,
    initial: [
      {
        devices: [
          {
            device: DRUM_RACK_DEVICE,
            id: KIT_RACK,
            instrument: true,
            rack: rackIn(kit),
            state: {},
          },
        ],
        id: KIT_TRACK,
        kind: "midi",
      },
    ],
    sequence: createSequence({
      id: "kit-clips",
      kind: "clips",
      label: "Kit clips",
      lanes: [{ id: KIT_TRACK, label: "Kit" }],
      length: beats,
      step: PATTERN.step,
    }),
  });
  const chains = createDeviceChains({
    confirm,
    describe: describeIn(devices),
    id: "kit-chains",
    label: "Kit chains",
    tracks,
  });
  const rack = (): Rack =>
    chains.devices(KIT_TRACK).find((device) => device.id === KIT_RACK)
      ?.rack ?? { chains: [], macros: [] };
  const rows = () => rack().chains;
  for (const model of [swing, kitPreset, beatPreset, tracks]) {
    history.track(model);
  }
  const transport = createTransport({ confirm, meter });
  transport.loop(0, beats);
  // The row chosen is one of the rows there are: its options follow them.
  const chosenSpec: ChoiceParameter = {
    default: KIT.chains[0]?.id ?? "",
    id: "chosen",
    kind: "choice",
    label: "Chosen row",
    get options() {
      return rows().map((row) => ({ label: row.name, value: row.id }));
    },
  };
  const chosen = createParameter(chosenSpec, { confirm });
  const pads = createTrigger(
    { ...PADS, pads: padsOfRows(rows()) },
    { confirm }
  );
  const recordings = createRecordings();
  const rowLengths = createRowLengths();
  // The pattern shown lives in the pattern, its length and its rows' lengths, which write it to the patterns: the history keeps them there.
  const patterns = createPatterns({ length, pattern, rowLengths });
  history.track(patterns);
  const kept = new Map<string, KeptControls>();
  const controlsOf = (id: string): RowControls | undefined => {
    const row = rows().find((each) => each.id === id);
    if (!row) {
      return;
    }
    const held = kept.get(id);
    const instrument = row.devices.find((device) => device.instrument)?.id;
    if (held && held.instrument === instrument && held.name === row.name) {
      return held;
    }
    held?.stop();
    const made = rowControls(chains, row, { confirm, devices });
    if (made) {
      kept.set(id, made);
    } else {
      kept.delete(id);
    }
    return made;
  };
  const patternSteps = () => Math.round(Number(length.get()));
  // The pattern's lanes, a row each, its own steps with it: told again when the rows, their lengths or the pattern's change.
  const laneKey = () =>
    JSON.stringify(lanesOf(rows(), rowLengths.get(), patternSteps()));
  let lanesSeen = laneKey();
  const syncLanes = (told: ChangeOrigin) => {
    const key = laneKey();
    if (key !== lanesSeen) {
      lanesSeen = key;
      pattern.setLanes(lanesOf(rows(), rowLengths.get(), patternSteps()), told);
    }
  };
  pattern.setLanes(lanesOf(rows(), rowLengths.get(), patternSteps()), {
    reason: "rows",
  });
  rowLengths.subscribe((change) => {
    syncLanes({ reason: "row length", source: change.source });
    // A row shortened takes away its steps past its new end, in the same step; undo and redo put them back.
    if (change.type !== "commit" || RESTORED.has(change.reason)) {
      return;
    }
    const lengths = rowLengths.get();
    const past = pattern
      .get()
      .filter(
        (item) =>
          lengths[item.lane] !== undefined &&
          item.start >= (lengths[item.lane] as number) * PATTERN.step - 1e-9
      );
    if (past.length > 0) {
      history.join(() =>
        pattern.edit(
          past.map((item) => ({ id: item.id, type: "remove" as const })),
          { reason: "row length", source: change.source }
        )
      );
    }
  });
  length.subscribe((change) =>
    syncLanes({ reason: "length", source: change.source })
  );
  let padsSeen = keyOf(rows(), true);
  tracks.subscribe((change) => {
    const now = rows();
    const told = { reason: "rows", source: change.source };
    syncLanes(told);
    const struck = keyOf(now, true);
    if (struck !== padsSeen) {
      padsSeen = struck;
      pads.setPads(padsOfRows(now), told);
    }
    const [first] = now;
    if (first && !now.some((row) => row.id === chosen.get())) {
      chosen.set(first.id, told);
    }
    for (const [id, held] of kept) {
      const row = now.find((each) => each.id === id);
      if (row) {
        held.load(row);
      } else {
        held.stop();
        kept.delete(id);
      }
    }
    // A row taken away takes its steps in the same step of undo; undo and redo put them back with it.
    if (change.type !== "commit" || RESTORED.has(change.reason)) {
      return;
    }
    const ids = new Set(now.map((row) => row.id));
    const orphaned = (items: readonly Item[]) =>
      items.filter((item) => !ids.has(item.lane));
    const orphans = orphaned(pattern.get());
    // Its length goes too, so a row of the same id brought back later plays the pattern's; the patterns not shown lose the row's steps and length in the same step.
    const gone = (lengths: RowLengths) =>
      Object.keys(lengths).some((row) => !ids.has(row));
    const elsewhere = patterns
      .get()
      .some(
        (each) =>
          each.id !== patterns.shown() &&
          (orphaned(each.items).length > 0 || gone(each.rowLengths))
      );
    const lengthGone = gone(rowLengths.get());
    if (orphans.length > 0 || elsewhere || lengthGone) {
      history.join(() => {
        patterns.prune(ids, told);
        if (lengthGone) {
          rowLengths.set(
            Object.fromEntries(
              Object.entries(rowLengths.get()).filter(([row]) => ids.has(row))
            ),
            told
          );
        }
        return pattern.edit(
          orphans.map((item) => ({ id: item.id, type: "remove" as const })),
          told
        );
      });
    }
  });
  followLength({ history, length, meter, pattern, transport });
  followPresets({
    beatPreset,
    chains,
    history,
    kitPreset,
    length,
    pattern,
    rows,
    tracks,
  });
  return {
    beatPreset,
    chains,
    chosen,
    controlsOf,
    history,
    kitPreset,
    length,
    levels: createLevels({ id: "pad-level", label: "Pad level" }),
    meter,
    pads,
    pattern,
    patterns,
    rack,
    // The pads struck while it plays, each pass round the loop written to the pattern as one step of undo.
    recording: createNoteRecording({
      confirm,
      editsOf: stepsRecorded({ pads, pattern }),
      hits: true,
      id: "pattern-recording",
      input: padInputOf(pads),
      label: "Pattern recording",
      sequence: pattern,
      transport,
    }),
    rows,
    recordings,
    rowLengths,
    rowsEditor: createRows({
      chains,
      devices,
      history,
      patternSteps,
      recordings,
      rowLengths,
      rows,
      tracks,
    }),
    swing,
    tracks,
    transport,
    velocity: createParameter(VELOCITY, { confirm }),
  };
}

/**
 * Where `time` plays once swung on steps `step` long: the even steps stay,
 * the odd ones are pushed late by `amount` of a third of a step, and the time
 * between moves in a straight line, so no two notes ever change places.
 */
export function swungTime(time: number, step: number, amount: number): number {
  if (amount <= 0 || step <= 0) {
    return time;
  }
  const phase = (time / step) % 2;
  return time + ((amount * step) / 3) * (phase <= 1 ? phase : 2 - phase);
}

/** Where the step `item` is heard, in beats, at `swing` (0 to 100): an off-beat sixteenth late by as much as a third of a step. */
export const swungStart = (item: Item, swing: unknown) =>
  swungTime(item.start, PATTERN.step, Number(swing) / 100);

/** The step the transport plays, as the grid's playhead reads it: none while it is stopped. */
export const playheadOf = (transport: Transport) =>
  stepSourceOf(transport, PATTERN.step);

/**
 * Chooses the pad a person strikes on the pads, by a press or with Enter or
 * Space on it; the computer's keys, a MIDI device and the agent play the pads
 * and choose none. Returns how to stop.
 */
export function choosePadsStruck({
  chosen,
  pads,
}: Pick<Kit, "chosen" | "pads">) {
  return pads.onNote((event) => {
    if (
      event.type === "on" &&
      event.source !== "agent" &&
      (event.reason === "press" || event.reason === "keyboard")
    ) {
      chosen.set(event.target, { reason: "pad", source: event.source });
    }
  });
}

/** How the grid marks the steps being recorded: a note's row is the one whose pad answers it, a step a sixteenth, as long as the pattern. */
export const recordedStepsOf = ({
  pads,
  pattern,
}: {
  pads: Pick<Trigger, "spec">;
  pattern: Pick<Sequence, "length">;
}) => ({
  length: pattern.length,
  rowOf: (pitch: number) =>
    padsNow(pads).find((pad) => pad.note === pitch)?.label,
  step: PATTERN.step,
});
