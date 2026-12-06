import { drumKit } from "@/lib/drum-kit";
import type { NumberParameter } from "@/lib/engine/device";
import { createParameter, type Parameter } from "@/models/parameter";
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

/** What is struck, and how hard: the kit's pads and the velocity of the computer's keys, each the agent's too. */
export interface Kit {
  pads: Trigger;
  velocity: Parameter;
}

/** The pads and the bar's velocity, each the agent's too. */
export function createKit(confirm?: string): Kit {
  return {
    pads: createTrigger(PADS, { confirm }),
    velocity: createParameter(VELOCITY, { confirm }),
  };
}

/** The bar's row: the kit's name, then the fields. */
export const BAR_ROW_CLASS = "flex min-w-0 items-center gap-4";

/** The kit's name in the bar, as the instrument's is. */
export const KIT_NAME_CLASS = "shrink-0 font-medium text-sm leading-4";

/** The kit's name, as the bar shows it. */
export const KIT_NAME = "Drum Kit";

/** The column of the pads, at the bench's left: as wide as three pads a person strikes with a finger each. */
export const PADS_AREA_CLASS = "w-72 shrink-0 border-e p-3";

/** A pad's look beyond the Pad's own: the letter of the computer's key that strikes it, at its top right, in the pad's ink. */
export const PAD_KEY_CLASS =
  "relative after:pointer-events-none after:absolute after:end-2 after:top-2 after:font-mono after:text-[0.625rem] after:opacity-70 after:content-[attr(data-computer-key)]";
