import {
  type DrumSynthState,
  drumSynthDevice,
} from "@/components/audio-ui/devices/drum-synth/device";
import { swungTime } from "@/lib/arrangement";
import { drumKit } from "@/lib/drum-kit";
import type { ChoiceParameter, NumberParameter } from "@/lib/engine/device";
import { formatPan } from "@/lib/engine/format";
import { createDeviceControls, type DeviceControls } from "@/lib/models/device";
import { createModelHistory, type ModelHistory } from "@/lib/models/history";
import { createMeter, type Meter } from "@/lib/models/meter";
import { createParameter, type Parameter } from "@/lib/models/parameter";
import {
  createNoteRecording,
  type NoteInput,
  type NoteRecording,
} from "@/lib/models/recording";
import type { NotePass } from "@/lib/models/recording/note-passes";
import {
  createSequence,
  type Edit,
  type Item,
  type Sequence,
  type SequenceSpec,
} from "@/lib/models/sequence";
import { createLevels, type Levels } from "@/lib/models/signal/levels";
import {
  createTransport,
  stepSourceOf,
  type Transport,
} from "@/lib/models/transport";
import {
  createTrigger,
  type PadTriggerSpec,
  type Trigger,
} from "@/lib/models/trigger";
import { padKeysOf } from "@/lib/models/trigger/computer-keys";

/** The kit the drum machine plays: the registry's, a Drum Synth per pad, the snare and the clap in a small room, the hats in a choke group. */
export const KIT = drumKit("kit");

/** How many pads a row holds, as the pads and the computer's keys lay them out. */
export const PAD_COLUMNS = 3;

/** The kit's pads, struck by their id, their name or the General MIDI note each answers. */
export const PADS: PadTriggerSpec = {
  id: "pads",
  kind: "pads",
  label: "Pads",
  pads: KIT.chains.map((chain) => ({
    id: chain.id,
    label: chain.name,
    ...(chain.pad ? { note: chain.pad.note } : {}),
  })),
};

/** The pad each computer's key strikes, by its place: three rows of three from Q. */
export const PAD_KEYS = padKeysOf(
  PADS.pads.map((pad) => pad.id),
  PAD_COLUMNS
);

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

/** The beats to start from, the first the bench's own. */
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

/** Each kit's and each beat's value, the link's choices. */
export const KIT_IDS = KITS.map((each) => each.value);
export const BEAT_IDS = BEATS.map((each) => each.value);

/** The beat of `value`, the first when it names none. */
const beatNamed = (value: unknown) =>
  BEATS.find((each) => each.value === value) ?? (BEATS[0] as BeatPreset);

/** The pad `chain`'s Drum Synth in the kit of `value`: the registry's state, moved as the kit moves it. */
const padStateIn = (value: unknown, state: DrumSynthState) => ({
  ...state,
  ...(KITS.find((each) => each.value === value)?.patch(state) ?? {}),
});

/** The pad chosen: the one whose velocities the grid draws under its row. */
export const CHOSEN: ChoiceParameter = {
  default: PADS.pads[0]?.id ?? "",
  id: "chosen",
  kind: "choice",
  label: "Chosen pad",
  options: PADS.pads.map((pad) => ({ label: pad.label, value: pad.id })),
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

/** A pad's sound as controls: its Drum Synth's, the panel the agent reads them in, and its pan. */
export interface PadSound {
  controls: DeviceControls<DrumSynthState>;
  pan: Parameter;
}

/** Each pad's sound, by its id, starting where the kit has it: its Drum Synth's state and its pan. */
function padSoundsOf(confirm: string | undefined, kit: string) {
  return new Map(
    KIT.chains.flatMap((chain): [string, PadSound][] => {
      const synth = chain.devices.find((device) => device.instrument);
      if (!synth) {
        return [];
      }
      const controls = createDeviceControls(drumSynthDevice, {
        confirm,
        id: chain.id,
        label: `${chain.name}, ${drumSynthDevice.name}`,
        state: padStateIn(kit, synth.state as DrumSynthState),
      });
      const pan = createParameter(
        { ...PAN, id: `${chain.id}.${PAN.id}` },
        { confirm, value: chain.mix?.pan ?? 0 }
      );
      return [[chain.id, { controls, pan }]];
    })
  );
}

/** A control of a pad's panel: a number on a knob, a choice on a knob by its detents, or the volume, the pad's meter beside it. */
export interface PadControl {
  kind: "choice" | "number" | "volume";
  parameter: Parameter;
}

/** The group of the panel the pan joins, before the volume. */
const OUTPUT_GROUP = "Output";

/** A pad's panel, group by group as its Drum Synth has them: its voice and tune, its decay, tone and snap, then its pan and its volume. */
export function panelOf({ controls, pan }: PadSound) {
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

/** What is struck and what plays: the kit's pads, the velocity of the computer's keys, the pattern, its length and its swing, the pad chosen, each pad's sound, the transport and the recording of the pads into the pattern, each the agent's too, the level of the pad chosen, the kit's history, and the bars the pattern and the transport count in. */
export interface Kit {
  /** The beat chosen to start from. */
  beatPreset: Parameter;
  chosen: Parameter;
  history: ModelHistory;
  /** The kit chosen to start from. */
  kitPreset: Parameter;
  length: Parameter;
  levels: Levels;
  meter: Meter;
  pads: Trigger;
  pattern: Sequence;
  recording: NoteRecording;
  sounds: ReadonlyMap<string, PadSound>;
  swing: Parameter;
  transport: Transport;
  velocity: Parameter;
}

/** The pads struck, as a recording hears them: each by its General MIDI note, from a pointer, the computer's keys, a MIDI device or the agent; what the pattern plays is not heard. */
export const padInputOf = (pads: Pick<Trigger, "onNote">): NoteInput => ({
  start: () => {
    let stop: (() => void) | undefined;
    return Promise.resolve({
      listen: (heard) => {
        stop?.();
        stop = pads.onNote((event) => {
          const pitch = PADS.pads.find((pad) => pad.id === event.target)?.note;
          if (pitch !== undefined) {
            heard({ on: event.type === "on", pitch, velocity: event.velocity });
          }
        });
      },
      stop: () => stop?.(),
    });
  },
});

/**
 * The edits a pass recorded on the pads makes in `pattern`: each hit on the
 * step nearest it, in its pad's row, at its velocity, one rounding up to the
 * pattern's end coming round to its start; on a step already on, its
 * velocity; two hits on one step, the last.
 */
export const stepsRecorded =
  (pattern: Pick<Sequence, "get" | "length">) =>
  ({ notes }: NotePass): Edit[] => {
    const length = pattern.length();
    const hits = new Map<string, Omit<Item, "id">>();
    for (const note of notes) {
      const pad = PADS.pads.find((each) => each.note === note.pitch);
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

/** The pads, the bar's velocity, the pattern at the beat, the pad chosen, each pad's sound and the transport looping the pattern's bar, each the agent's too; a change of the pattern or of a pad's sound is a step of the kit's history. */
/**
 * Loads the kit and the beat as a person or the agent chooses them, in the
 * same step of undo as the choice: the kit's sound on each pad, its pan the
 * registry's; the beat's steps and its length. Undo and redo put the sounds
 * and the steps back with the choice, and load nothing.
 */
function followPresets({
  beatPreset,
  history,
  kitPreset,
  length,
  pattern,
  sounds,
}: Pick<
  Kit,
  "beatPreset" | "history" | "kitPreset" | "length" | "pattern" | "sounds"
>) {
  kitPreset.subscribe((change) => {
    if (change.type !== "commit" || RESTORED.has(change.reason)) {
      return;
    }
    const origin = { reason: "kit", source: change.source };
    history.join(() => {
      for (const chain of KIT.chains) {
        const synth = chain.devices.find((device) => device.instrument);
        const sound = sounds.get(chain.id);
        if (synth && sound) {
          sound.controls.load(
            padStateIn(kitPreset.get(), synth.state as DrumSynthState),
            origin
          );
          sound.pan.set(chain.mix?.pan ?? 0, origin);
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
    history.join(() => {
      length.set(beat.length, origin);
      return pattern.set(beat.items, origin);
    });
  });
}

/** The pads, the bar's velocity, the pattern at the beat, the pad chosen, each pad's sound and the transport looping the pattern's bars, each the agent's too, starting from the kit and the beat of `start`, the link's, with nothing to undo; a change of the pattern or of a pad's sound is a step of the kit's history, and so is a kit or a beat chosen, with what it loads. */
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
  const sounds = padSoundsOf(confirm, kit);
  const history = createModelHistory();
  for (const model of [pattern, length, swing, kitPreset, beatPreset]) {
    history.track(model);
  }
  for (const { controls, pan } of sounds.values()) {
    for (const parameter of [...controls.parameters, pan]) {
      history.track(parameter);
    }
  }
  const transport = createTransport({ confirm, meter });
  transport.loop(0, beats);
  followLength({ history, length, meter, pattern, transport });
  followPresets({ beatPreset, history, kitPreset, length, pattern, sounds });
  const pads = createTrigger(PADS, { confirm });
  return {
    beatPreset,
    chosen: createParameter(CHOSEN, { confirm }),
    history,
    kitPreset,
    length,
    levels: createLevels({ id: "pad-level", label: "Pad level" }),
    meter,
    pads,
    pattern,
    // The pads struck while it plays, each pass round the loop written to the pattern as one step of undo.
    recording: createNoteRecording({
      confirm,
      editsOf: stepsRecorded(pattern),
      hits: true,
      id: "pattern-recording",
      input: padInputOf(pads),
      label: "Pattern recording",
      sequence: pattern,
      transport,
    }),
    sounds,
    swing,
    transport,
    velocity: createParameter(VELOCITY, { confirm }),
  };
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

/** The row of the pattern the pad `id` is. */
export const rowOf = (id: unknown) =>
  PADS.pads.findIndex((pad) => pad.id === id);

/** The transport in the bar: what the history's buttons leave of it, the transport folding into its ⋯ what has no room. */
export const TRANSPORT_AREA_CLASS = "min-w-0 flex-1";

/** The column of the pads and the pad's panel, at the bench's left: as wide as three pads a person strikes with a finger each, the longest name clear of its key's letter, scrolled where the bench is too short for both. */
export const PADS_AREA_CLASS =
  "flex w-76 shrink-0 flex-col overflow-y-auto border-e";

/** The pads in their column: square while the bench has room, shorter while the panel under them needs it. */
export const PADS_CLASS = "min-h-32 shrink basis-76 p-3";

/** The pads' grid, three rows filling the room the column leaves them. */
export const PAD_GRID_CLASS = "h-full grid-rows-3";

/** The pad's panel under the pads: its controls in rows of four, a hairline over them, a value written in the muted ink, without the readout's badge. */
export const PAD_PANEL_CLASS =
  "flex shrink-0 flex-wrap justify-around gap-x-1 gap-y-2 border-t px-2 py-2.5 [--audio-readout-ink:var(--muted-foreground)] [--audio-readout:transparent] [&_[data-slot$=-value]]:shadow-none";

/** A group of the pad's panel: its controls among the others', the group named for a screen reader. */
export const PAD_GROUP_CLASS = "contents";

/** A pad's look beyond the Pad's own: as tall as its row, the letter of the computer's key that strikes it at its top right, in the pad's ink, and its edge in the foreground's while it is the pad chosen. */
export const PAD_CLASS =
  "relative aspect-auto after:pointer-events-none after:absolute after:end-2 after:top-2 after:font-mono after:text-[0.625rem] after:opacity-70 after:content-[attr(data-computer-key)] data-chosen:not-data-selected:border-foreground/50";

/** The pattern's grid, beside the pads: what the pads leave of the bench. */
export const GRID_AREA_CLASS = "min-w-0 flex-1 overflow-auto p-3";

/** The pattern's head over the grid: its length, its swing and the velocity the computer's keys strike at, on one row. */
export const PATTERN_HEAD_CLASS = "flex items-center gap-3 pb-3";

/** A field in the pattern's head, the swing or the keys' velocity, at its width whatever the head's. */
export const FIELD_AREA_CLASS = "w-32 shrink-0";

/** The length's indicator in Vue and on the web, as React's ui draws it (`SegmentedControlIndicator`). */
export const SEGMENT_INDICATOR_CLASS =
  "not-data-visible:hidden absolute top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) -z-10 h-(--segmented-control-indicator-height) w-(--segmented-control-indicator-width) rounded-[calc(var(--radius)-3px)] bg-background shadow-sm inset-ring inset-ring-foreground/50 transition-[top,left,width,height] duration-200 ease-out data-[activation-direction=none]:transition-none motion-reduce:transition-none dark:bg-input";

/** A length in Vue and on the web, as React's ui draws it (`SegmentedControlItem`). */
export const SEGMENT_CLASS =
  "relative before:absolute before:inset-0 before:-z-10 before:hidden before:rounded-[calc(var(--radius)-3px)] before:bg-background before:shadow-sm before:inset-ring before:inset-ring-foreground/50 dark:before:bg-input group-has-[>[data-slot=segmented-control-indicator]:not([data-visible])]/segmented:data-checked:before:block inline-flex h-full group-data-[orientation=vertical]/segmented:h-6.5 group-data-[orientation=vertical]/segmented:group-data-[size=sm]/segmented:h-6 group-data-[orientation=vertical]/segmented:justify-start items-center justify-center gap-1.5 rounded-[calc(var(--radius)-3px)] px-2 text-sm in-data-[size=sm]:text-xs font-medium text-foreground/60 data-checked:text-foreground transition-[color,box-shadow] ease-out motion-reduce:transition-none outline-none hover:text-foreground focus-visible:inset-ring focus-visible:inset-ring-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4";

/** The grid's look beyond the Sequencer's own: its one row of velocities as tall as a step, so an accent reads, and a step being recorded in the recording colour. */
export const GRID_CLASS =
  "[&_[data-slot=sequencer-velocity]]:h-6 [&_[data-recorded]]:bg-destructive/70!";

/** How the grid marks the steps being recorded: a note's row is its pad's, a step a sixteenth, as long as the pattern. */
export const recordedStepsOf = (pattern: Pick<Sequence, "length">) => ({
  length: pattern.length,
  rowOf: (pitch: number) => PADS.pads.find((pad) => pad.note === pitch)?.label,
  step: PATTERN.step,
});
