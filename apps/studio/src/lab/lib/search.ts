import { z } from "zod";
import { readWidth } from "@/lab/lib/width";
import type { Settings } from "@/lab/types";

const frameworks = z.enum(["react", "vue", "web"]);
const tabs = z.enum(["settings", "agent", "code"]);
const panels = z.enum(["console", "journal"]);
const modes = z.enum(["act", "query"]);
const policies = z.enum(["allow", "ask", "refuse"]);

/** The framework the components are drawn in, for everything on the bench at once. */
export type Framework = z.infer<typeof frameworks>;
export type Tab = z.infer<typeof tabs>;
export type Panel = z.infer<typeof panels>;
export type Mode = z.infer<typeof modes>;
export type Policy = z.infer<typeof policies>;

/** What the lab shows around the bench: the inspector's tab, the bottom panel, the console's method and the agent's policy. */
export interface View {
  framework: Framework;
  mode: Mode;
  panel: Panel;
  policy: Policy;
  tab: Tab;
}

/** The link: the settings that are on, the width, and the view. */
export type LabSearch = Partial<View> & { on?: string; width?: number };

/** What a link with nothing in it shows. A default is left out of the link. */
export const defaultView: View = {
  framework: "react",
  mode: "act",
  panel: "console",
  policy: "allow",
  tab: "settings",
};

const pick = <Value>(schema: z.ZodType<Value>, value: unknown) =>
  schema.safeParse(value).data;

export const isFramework = (value: unknown): value is Framework =>
  frameworks.safeParse(value).success;
export const isTab = (value: unknown): value is Tab =>
  tabs.safeParse(value).success;
export const isPanel = (value: unknown): value is Panel =>
  panels.safeParse(value).success;
export const isMode = (value: unknown): value is Mode =>
  modes.safeParse(value).success;
export const isPolicy = (value: unknown): value is Policy =>
  policies.safeParse(value).success;

/**
 * Reads the link, keeping only the values it knows: an unknown one reads as
 * the default. It returns every key, since the router hands the page the raw
 * value of a key it leaves out.
 */
export function readSearch(search: Record<string, unknown>): LabSearch {
  // In the order of the link: the settings, then the view.
  return {
    on:
      typeof search.on === "string" && search.on !== "" ? search.on : undefined,
    width: readWidth(search.width) ?? undefined,
    framework: pick(frameworks, search.framework),
    tab: pick(tabs, search.tab),
    panel: pick(panels, search.panel),
    mode: pick(modes, search.mode),
    policy: pick(policies, search.policy),
  };
}

export function readView({
  framework,
  mode,
  panel,
  policy,
  tab,
}: LabSearch): View {
  return {
    framework: framework ?? defaultView.framework,
    mode: mode ?? defaultView.mode,
    panel: panel ?? defaultView.panel,
    policy: policy ?? defaultView.policy,
    tab: tab ?? defaultView.tab,
  };
}

export function readSettings(on: string | undefined): Settings {
  return Object.fromEntries((on?.split(",") ?? []).map((key) => [key, true]));
}

/** The value a choice of the settings has: the one turned on, else the first. */
export function chosen<Value extends string>(
  settings: Settings,
  key: string,
  values: readonly Value[]
): Value {
  return (
    values.find((value) => settings[`${key}.${value}`]) ?? (values[0] as Value)
  );
}

/** The value turned on for the choice `key`, whatever its values: for a choice whose values the page learns as it runs, a MIDI device's name. None at its first value. */
export function choiceOn(settings: Settings, key: string) {
  const on = Object.keys(settings).find(
    (each) => each.startsWith(`${key}.`) && settings[each]
  );
  return on?.slice(key.length + 1);
}

/** A name as a value of a choice, the link keeping the settings apart with commas: its commas, and its percent signs, escaped. */
export const settingValueOf = (name: string) =>
  name.replaceAll("%", "%25").replaceAll(",", "%2C");

/** The name a value of a choice stands for, as `settingValueOf` wrote it. */
export const nameOfSetting = (value: string) =>
  value.replaceAll("%2C", ",").replaceAll("%25", "%");

/** The settings that choose `value` for `key`, out of `values`: the first is none of them. */
export function choose(key: string, values: readonly string[], value: string) {
  return Object.fromEntries(
    values.map((each, index) => [`${key}.${each}`, index > 0 && each === value])
  ) as Settings;
}

function writeSettings(settings: Settings) {
  const enabled = Object.keys(settings).filter((key) => settings[key]);
  return enabled.length > 0 ? enabled.join(",") : undefined;
}

/** Turns settings on or off and keeps the rest of the link. */
export function changeSettings(
  search: LabSearch,
  changes: Settings
): LabSearch {
  return {
    ...search,
    on: writeSettings({ ...readSettings(search.on), ...changes }),
  };
}

/** Turns every setting off and drops the width, keeping the view and the policy. */
export function resetSetup(search: LabSearch): LabSearch {
  return { ...search, on: undefined, width: undefined };
}
