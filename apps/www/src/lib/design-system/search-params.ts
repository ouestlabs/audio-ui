import * as React from "react";
import { useConfig } from "@/hooks/use-config";
import { FONTS } from "@/lib/design-system/fonts";
import {
  DEFAULT_PRESET_CODE,
  getPresetCode,
  PRESET_KEYS,
  readPresetCode,
} from "@/lib/design-system/preset-code";
import {
  oneOf,
  type SearchOf,
  type SearchOptions,
  searchBoolean,
  searchInteger,
  searchText,
  useSearchParams,
} from "@/lib/site/search";
import {
  BASE_COLORS,
  BASES,
  type BaseColorName,
  type BaseName,
  type ChartColorName,
  type FontHeadingValue,
  type FontValue,
  type IconLibraryName,
  iconLibraries,
  MENU_ACCENTS,
  MENU_COLORS,
  type MenuAccentValue,
  type MenuColorValue,
  RADII,
  type RadiusValue,
  STYLES,
  type StyleName,
  THEMES,
  type ThemeName,
} from "@/registry/config";

const fontHeadingLiterals = [
  "inherit",
  ...FONTS.map((f) => f.value),
] as const satisfies readonly FontHeadingValue[];

const designSystemSearchParams = {
  base: oneOf<BaseName>(BASES.map((b) => b.name)),
  baseColor: oneOf<BaseColorName>(BASE_COLORS.map((b) => b.name)),
  chartColor: oneOf<ChartColorName>(THEMES.map((t) => t.name)),
  custom: searchBoolean,
  font: oneOf<FontValue>(FONTS.map((f) => f.value)),
  fontHeading: oneOf<FontHeadingValue>(fontHeadingLiterals),
  iconLibrary: oneOf<IconLibraryName>(
    Object.values(iconLibraries).map((i) => i.name)
  ),
  item: searchText,
  menuAccent: oneOf<MenuAccentValue>(MENU_ACCENTS.map((a) => a.value)),
  menuColor: oneOf<MenuColorValue>(MENU_COLORS.map((m) => m.value)),
  preset: searchText,
  radius: oneOf<RadiusValue>(RADII.map((r) => r.name)),
  search: searchText,
  size: searchInteger,
  style: oneOf<StyleName>(STYLES.map((s) => s.name)),
  template: oneOf(["next", "start", "vite"]),
  theme: oneOf<ThemeName>(THEMES.map((t) => t.name)),
};

export type DesignSystemSearchParams = SearchOf<
  typeof designSystemSearchParams
>;

type PresetKey = (typeof PRESET_KEYS)[number];

const isPresetKey = (key: string): key is PresetKey =>
  (PRESET_KEYS as readonly string[]).includes(key);

/**
 * The URL's design: the choices of its `preset` code when it carries one, else
 * the separate parameters older links use. A code wins, so a link made today
 * reads the same wherever it is opened.
 */
function withPreset(raw: DesignSystemSearchParams): DesignSystemSearchParams {
  const decoded = raw.preset ? readPresetCode(raw.preset) : null;
  return decoded ? { ...raw, ...decoded } : raw;
}

/** The design in a set of params as one code, or null when it is the default one: nothing to put in a link. */
function presetOf(values: Partial<Record<PresetKey, string | null>>) {
  const set: Partial<Record<PresetKey, string>> = {};
  for (const key of PRESET_KEYS) {
    const value = values[key];
    if (value) {
      set[key] = value;
    }
  }
  const code = getPresetCode(set);
  return code === DEFAULT_PRESET_CODE ? null : code;
}

/**
 * The design system's URL state. The design is one `preset` code (what shadcn
 * uses): reading gives its choices as the separate fields the customizer
 * works with, writing puts the whole design back as one code, replacing the
 * page's history entry, and clears the separate parameters old links carried.
 */
export const useDesignSystemSearchParams = ({
  history = "push",
}: SearchOptions = {}) => {
  const [raw, setRaw] = useSearchParams(designSystemSearchParams, { history });
  const [config] = useConfig();
  const params = React.useMemo(() => withPreset(raw), [raw]);

  const setParams = React.useCallback(
    (update: Partial<DesignSystemSearchParams>) => {
      const designKeys = Object.keys(update).filter(isPresetKey);
      if (designKeys.length === 0) {
        return setRaw(update);
      }
      const next: Partial<Record<PresetKey, string | null>> = {};
      for (const key of PRESET_KEYS) {
        next[key] = params[key] ?? config[key];
      }
      for (const key of designKeys) {
        next[key] = update[key] ?? null;
      }
      const cleared = Object.fromEntries(PRESET_KEYS.map((key) => [key, null]));
      const { preset: _preset, ...others } = update;
      return setRaw(
        { ...others, ...cleared, preset: presetOf(next) },
        { history: "replace" }
      );
    },
    [config, params, setRaw]
  );

  return [params, setParams] as const;
};

export function isTranslucentMenuColor(
  menuColor?: MenuColorValue | null
): menuColor is "default-translucent" | "inverted-translucent" {
  return (
    menuColor === "default-translucent" || menuColor === "inverted-translucent"
  );
}
