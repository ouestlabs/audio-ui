import { createLocalStorage } from "@ui-sdk/core";
import { useSyncExternalStore } from "react";
import type {
  BaseColorName,
  BaseName,
  ChartColorName,
  FontHeadingValue,
  FontValue,
  IconLibraryName,
  MenuAccentValue,
  MenuColorValue,
  RadiusValue,
  StyleName,
  ThemeName,
} from "@/registry/config";

export type Config = {
  // App preferences (not synced with URL)
  packageManager: "npm" | "yarn" | "pnpm" | "bun";
  installationType: "agent" | "cli" | "manual";

  // Design system params (synced with URL)
  base: BaseName;
  style: StyleName;
  theme: ThemeName;
  baseColor: BaseColorName;
  chartColor: ChartColorName;
  font: FontValue;
  fontHeading: FontHeadingValue;
  iconLibrary: IconLibraryName;
  menuAccent: MenuAccentValue;
  menuColor: MenuColorValue;
  radius: RadiusValue;
  item: string;
  template: "next" | "start" | "vite";
  size: number;
  custom: boolean;
};

export const DEFAULT_CONFIG: Config = {
  // Design system defaults (matching DEFAULT_CONFIG from registry/config.ts)
  base: "ui-sdk",
  baseColor: "neutral",
  chartColor: "neutral",
  custom: false,
  font: "geist",
  fontHeading: "geist-mono",
  iconLibrary: "lucide",
  installationType: "cli",
  item: "preview",
  menuAccent: "subtle",
  menuColor: "default",
  // App preferences
  packageManager: "pnpm",
  radius: "default",
  size: 100,
  style: "nova",
  template: "next",
  theme: "neutral",
};

const storage = createLocalStorage("config");
const listeners = new Set<() => void>();
/** The config, once read: kept here when storage is out of reach (a private window). */
let current: Config | undefined;
let stopStorage: (() => void) | undefined;

function parse(json: string | null): Config {
  try {
    const stored: unknown = JSON.parse(json ?? "null");
    // A config saved by an older version lacks the choices added since.
    return stored && typeof stored === "object"
      ? { ...DEFAULT_CONFIG, ...stored }
      : DEFAULT_CONFIG;
  } catch {
    return DEFAULT_CONFIG;
  }
}

const read = () => {
  current ??= parse(storage.get());
  return current;
};

function notify() {
  for (const listener of listeners) {
    listener();
  }
}

/** Every reader of the config hears a change, made here or in another tab. */
function subscribe(listener: () => void) {
  listeners.add(listener);
  stopStorage ??= storage.subscribe((json) => {
    current = parse(json);
    notify();
  });
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      stopStorage?.();
      stopStorage = undefined;
    }
  };
}

function setConfig(next: Config | ((previous: Config) => Config)) {
  current = typeof next === "function" ? next(read()) : next;
  storage.set(JSON.stringify(current));
  notify();
}

/** The base the reader chose, kept in their browser: null on the server, where the pages are prerendered for the default one. */
export function keptBase(): string | null {
  try {
    const stored = JSON.parse(storage.get() ?? "null");
    return typeof stored?.base === "string" ? stored.base : null;
  } catch {
    return null;
  }
}

/** Whether the reader saved a design system: until they do, a page shows its own. */
export function useConfigKept() {
  return useSyncExternalStore(
    subscribe,
    () => storage.get() !== null,
    () => false
  );
}

/**
 * The design system the reader chose, kept in their browser under `config`.
 * The server reads none and renders the defaults; the browser reads it from
 * hydration on, as the boot cache drew it before the first paint.
 */
export function useConfig() {
  return [useSyncExternalStore(subscribe, read, read), setConfig] as const;
}
