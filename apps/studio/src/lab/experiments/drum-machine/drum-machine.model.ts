import { drumKit } from "@/lib/drum-kit";
import type { ChoiceParameter, NumberParameter } from "@/lib/engine/device";
import { createModelHistory, type ModelHistory } from "@/models/history";
import { createMeter, type Meter } from "@/models/meter";
import { createParameter, type Parameter } from "@/models/parameter";
import {
  createSequence,
  type Item,
  type Sequence,
  type SequenceSpec,
} from "@/models/sequence";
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
import { padKeysOf } from "@/models/trigger/computer-keys";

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

/** The pad chosen: the one whose velocities the grid draws under its row. */
export const CHOSEN: ChoiceParameter = {
  default: PADS.pads[0]?.id ?? "",
  id: "chosen",
  kind: "choice",
  label: "Chosen pad",
  options: PADS.pads.map((pad) => ({ label: pad.label, value: pad.id })),
};

/** What is struck and what plays: the kit's pads, the velocity of the computer's keys, the pattern, the pad chosen and the transport, each the agent's too, the pattern's history, and the bar the transport counts in. */
export interface Kit {
  chosen: Parameter;
  history: ModelHistory;
  meter: Meter;
  pads: Trigger;
  pattern: Sequence;
  transport: Transport;
  velocity: Parameter;
}

/** The pads, the bar's velocity, the pattern at the beat, the pad chosen and the transport looping the pattern's bar, each the agent's too; a change of the pattern is a step of its history. */
export function createKit(confirm?: string): Kit {
  const pattern = createSequence(PATTERN, { confirm, items: BEAT });
  const history = createModelHistory();
  history.track(pattern);
  const meter = createMeter({ length: PATTERN.length });
  const transport = createTransport({ confirm, meter });
  transport.loop(0, PATTERN.length);
  return {
    chosen: createParameter(CHOSEN, { confirm }),
    history,
    meter,
    pads: createTrigger(PADS, { confirm }),
    pattern,
    transport,
    velocity: createParameter(VELOCITY, { confirm }),
  };
}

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

/** The bar's row: the velocity, then the transport. */
export const BAR_ROW_CLASS = "flex min-w-0 items-center gap-4";

/** The velocity's field in the bar, at its width whatever the bar's. */
export const VELOCITY_AREA_CLASS = "w-32 shrink-0";

/** The transport in the bar: what the velocity leaves of it, the transport folding into its ⋯ what has no room. */
export const TRANSPORT_AREA_CLASS = "min-w-0 flex-1";

/** The column of the pads, at the bench's left: as wide as three pads a person strikes with a finger each. */
export const PADS_AREA_CLASS = "w-72 shrink-0 border-e p-3";

/** A pad's look beyond the Pad's own: the letter of the computer's key that strikes it, at its top right, in the pad's ink, and its edge in the foreground's while it is the pad chosen. */
export const PAD_CLASS =
  "relative after:pointer-events-none after:absolute after:end-2 after:top-2 after:font-mono after:text-[0.625rem] after:opacity-70 after:content-[attr(data-computer-key)] data-chosen:not-data-selected:border-foreground/50";

/** The pattern's grid, beside the pads: what the pads leave of the bench. */
export const GRID_AREA_CLASS = "min-w-0 flex-1 overflow-auto p-3";

/** The grid's look beyond the Sequencer's own: its one row of velocities as tall as a step, so an accent reads. */
export const GRID_CLASS = "[&_[data-slot=sequencer-velocity]]:h-6";
