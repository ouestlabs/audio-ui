import { INSTRUMENTS, instrumentOf } from "@/lib/instrument-controls";
import { INIT_PRESET } from "@/lib/models/device/presets";

/** The instruments' ids, in the bar's order, as the link chooses them. */
export const INSTRUMENT_IDS = INSTRUMENTS.map((each) => each.id);

/** The presets of the instrument `id` by name, Init first, as the settings choose them. */
export const presetNamesOf = (id: string) => [
  INIT_PRESET,
  ...instrumentOf(id).presets.map((preset) => preset.name),
];

/** Every instrument's presets by name, once each: the link's preset is one of them. */
export const ALL_PRESET_NAMES = [
  ...new Set(INSTRUMENTS.flatMap(({ id }) => presetNamesOf(id))),
];
