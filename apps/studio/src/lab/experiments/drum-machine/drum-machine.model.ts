import { BEATS, KITS, PAD_COLUMNS, PADS } from "@/lib/drum-machine";
import type { Parameter } from "@/lib/models/parameter";
import { padKeysOf } from "@/lib/models/trigger/computer-keys";

/** The pad each computer's key strikes, by its place: three rows of three from Q. */
export const PAD_KEYS = padKeysOf(
  PADS.pads.map((pad) => pad.id),
  PAD_COLUMNS
);

/** Each kit's and each beat's value, the link's choices. */
export const KIT_IDS = KITS.map((each) => each.value);
export const BEAT_IDS = BEATS.map((each) => each.value);

/** The row of the pattern the pad `id` is. */
export const rowOf = (id: unknown) =>
  PADS.pads.findIndex((pad) => pad.id === id);

/** What the lengths at hand are called, beside the length's own field. */
export const LENGTHS_LABEL = "Lengths at hand";

/** Sets the pattern's length to the one chosen among those at hand, as a press or a key chose it: false when the guard refused it, the control's own change then taken back. */
export const chooseLength = (
  length: Parameter,
  value: string | null,
  { reason, source }: { reason: string; source?: string }
) => value !== null && length.set(Number(value), { reason, source }).ok;
