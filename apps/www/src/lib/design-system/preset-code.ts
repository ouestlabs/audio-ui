import {
  decodePreset,
  encodePreset,
  isPresetCode,
  type PresetConfig,
} from "shadcn/preset";
import { DEFAULT_CONFIG } from "@/registry/config";

/** What a preset code holds: the design system choices, and nothing about the page. The chart colors, which the timeline's tracks and the waveform's marks are drawn in, are the theme's. */
export const PRESET_KEYS = [
  "baseColor",
  "font",
  "fontHeading",
  "iconLibrary",
  "menuAccent",
  "menuColor",
  "radius",
  "style",
  "theme",
] as const satisfies readonly (keyof PresetConfig)[];

type PresetKey = (typeof PRESET_KEYS)[number];
export type PresetValues = Pick<PresetConfig, PresetKey>;

/** The code of a design: short, and the same one shadcn reads (`npx shadcn preset decode <code>`). */
export function getPresetCode(values: Partial<Record<PresetKey, string>>) {
  const full: Record<string, unknown> = {};
  for (const key of PRESET_KEYS) {
    full[key] = values[key] ?? DEFAULT_CONFIG[key];
  }
  return encodePreset({
    ...full,
    chartColor: full.theme,
  } as Partial<PresetConfig>);
}

export const DEFAULT_PRESET_CODE = getPresetCode({});

/** The design a code stands for, or null when it is not a code. */
export function readPresetCode(code: string): PresetValues | null {
  const decoded = isPresetCode(code) ? decodePreset(code) : null;
  if (!decoded) {
    return null;
  }
  const { chartColor: _, ...design } = decoded;
  return design;
}

const PRESET_FLAG = /^--preset\s+(.+)$/i;

/** A code as a reader pastes it: bare, or with the `--preset` flag of the command. */
export function parsePresetInput(value: string) {
  const input = value.trim();
  const code = input.match(PRESET_FLAG)?.[1]?.trim() ?? input;
  return readPresetCode(code) ? code : null;
}
