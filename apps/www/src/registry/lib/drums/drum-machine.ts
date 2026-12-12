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
  DRUM_RACK_DEVICE,
  type Rack,
  type RackChain,
} from "@/models/chain/rack";
import { createDeviceControls, type DeviceControls } from "@/models/device";
import { createModelHistory, type ModelHistory } from "@/models/history";
import { createMeter, type Meter } from "@/models/meter";
import type { ModelChange } from "@/models/model";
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

/** How long the pattern is: a bar of sixteen steps, or two of thirty-two. */
export const LENGTH: ChoiceParameter = {
  default: "16",
  id: "length",
  kind: "choice",
  label: "Length",
  options: [
    { label: "16 steps", value: "16" },
    { label: "32 steps", value: "32" },
  ],
};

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

/** What a history puts back: the steps come back with the length, so none is taken away. */
const RESTORED = new Set(["cancel", "redo", "undo"]);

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
  length: "16" | "32";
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
  { items: BEAT, label: "Backbeat", length: "16", value: "backbeat" },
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
    length: "16",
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
    length: "16",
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
    length: "16",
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
    length: "32",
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

/** The devices the kit's rows hold, by id: its Drum Synths and its rooms. */
const KIT_DEVICES: ReadonlyMap<
  string,
  Device<readonly ParameterDescriptor[]>
> = new Map(
  [drumSynthDevice, reverbDevice].map((device) => [
    device.id,
    device as unknown as Device<readonly ParameterDescriptor[]>,
  ])
);

/** A device of the kit's rows, as the chains describe it: its name, whether it plays notes, its state at rest and the state it keeps of one asked for. */
function describeKitDevice(id: string): ChainDeviceDescription | undefined {
  const device = KIT_DEVICES.get(id);
  return (
    device && {
      defaults: () => device.defaults() as AnyState,
      instrument: device.kind === "instrument",
      name: device.name,
      sanitize: (state) => device.sanitize(state as never) as AnyState,
    }
  );
}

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

/** The Drum Synth's state a kit to start from moves, for the row `id`: the registry's kit's for a row of it, else the preset of its voice. */
const baseOf = (id: string, state: AnyState): DrumSynthState => {
  const own = KIT.chains
    .find((chain) => chain.id === id)
    ?.devices.find((device) => device.device === drumSynthDevice.id);
  return own
    ? (own.state as DrumSynthState)
    : drumSynthPreset(state.voice as DrumSynthVoice);
};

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
  confirm: string | undefined
): KeptControls | undefined {
  const instrument = row.devices.find((each) => each.instrument);
  const device = instrument ? KIT_DEVICES.get(instrument.device) : undefined;
  if (!(instrument && device)) {
    return;
  }
  const controls = createDeviceControls(device, {
    confirm,
    id: row.id,
    label: `${row.name}, ${device.name}`,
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

/** What is struck and what plays: the rows, a Drum Rack's chains on the kit's track, struck as pads, the velocity of the computer's keys, the pattern, its length and its swing, the row chosen and its controls, the transport and the recording of the pads into the pattern, each the agent's too, the level of the row chosen, the kit's history, and the bars the pattern and the transport count in. */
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
  length: Parameter;
  levels: Levels;
  meter: Meter;
  /** The rows struck as pads, a pad a row, following the rows. */
  pads: Trigger;
  /** The steps, a lane a row, following the rows. */
  pattern: Sequence;
  /** The rack of the rows, as it is now: what the kit's sound plays. */
  rack: () => Rack;
  recording: NoteRecording;
  /** The rows, the rack's chains, in their order. */
  rows: () => readonly RackChain[];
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
    pattern: Pick<Sequence, "get" | "length">;
  }) =>
  ({ notes }: NotePass): Edit[] => {
    const length = pattern.length();
    const hits = new Map<string, Omit<Item, "id">>();
    for (const note of notes) {
      const pad = padsNow(pads).find((each) => each.note === note.pitch);
      if (!pad) {
        continue;
      }
      const start =
        (Math.round(note.start / PATTERN.step) * PATTERN.step) % length;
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
 * same step of undo as the choice: the kit's sound on each row's Drum Synth,
 * its pan the registry's on a row of its kit; the beat's steps on the rows it
 * names, and its length. Undo and redo put the sounds and the steps back with
 * the choice, and load nothing.
 */
function followPresets({
  beatPreset,
  chains,
  history,
  kitPreset,
  length,
  pattern,
  rows,
}: Pick<
  Kit,
  | "beatPreset"
  | "chains"
  | "history"
  | "kitPreset"
  | "length"
  | "pattern"
  | "rows"
>) {
  kitPreset.subscribe((change) => {
    if (change.type !== "commit" || RESTORED.has(change.reason)) {
      return;
    }
    const origin = { reason: "kit", source: change.source };
    history.join(() => {
      for (const row of rows()) {
        const synth = row.devices.find(
          (device) => device.device === drumSynthDevice.id
        );
        if (!synth) {
          continue;
        }
        chains.set(
          KIT_TRACK,
          synth.id,
          padStateIn(kitPreset.get(), baseOf(row.id, synth.state)),
          origin
        );
        const own = KIT.chains.find((chain) => chain.id === row.id);
        if (own) {
          chains.setChain(
            KIT_TRACK,
            KIT_RACK,
            row.id,
            { mix: { pan: own.mix?.pan ?? 0 } },
            origin
          );
        }
      }
      return { ok: true };
    });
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
  start: { beat?: string; kit?: string } = {}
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
    describe: describeKitDevice,
    id: "kit-rows",
    label: "Rows",
    tracks,
  });
  const rack = (): Rack =>
    chains.devices(KIT_TRACK).find((device) => device.id === KIT_RACK)
      ?.rack ?? { chains: [], macros: [] };
  const rows = () => rack().chains;
  for (const model of [pattern, length, swing, kitPreset, beatPreset, tracks]) {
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
    const made = rowControls(chains, row, confirm);
    if (made) {
      kept.set(id, made);
    } else {
      kept.delete(id);
    }
    return made;
  };
  let lanesSeen = keyOf(rows(), false);
  let padsSeen = keyOf(rows(), true);
  tracks.subscribe((change) => {
    const now = rows();
    const told = { reason: "rows", source: change.source };
    const lanes = keyOf(now, false);
    if (lanes !== lanesSeen) {
      lanesSeen = lanes;
      pattern.setLanes(
        now.map((row) => ({ id: row.id, label: row.name })),
        told
      );
    }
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
    const orphans = pattern.get().filter((item) => !ids.has(item.lane));
    if (orphans.length > 0) {
      history.join(() =>
        pattern.edit(
          orphans.map((item) => ({ id: item.id, type: "remove" as const })),
          told
        )
      );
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
