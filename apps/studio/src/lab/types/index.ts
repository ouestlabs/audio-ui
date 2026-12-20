import type { Glyph } from "@audio-ui/icons";
import type { AgentStep, createAgent } from "@ui-sdk/react/agent";
import type { ComponentType } from "react";

/** What `query()` takes. */
export type Query = Parameters<ReturnType<typeof createAgent>["query"]>[0];

/** The settings of a bench: each control and guard that is on, by key. */
export type Settings = Record<string, boolean>;

/**
 * An entry of the console's menu: steps for `act()` or the input of `query()`.
 * `settings` turns on what it needs, so it works from a fresh bench.
 */
export type Example = {
  description: string;
  label: string;
  settings?: Settings;
} & ({ steps: AgentStep[] } | { query: Query });

/** A switch of the inspector. The bench reads it as `settings[key]`. */
export interface Control {
  description: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon: Glyph;
  key: string;
  label: string;
  /** Turning it on closes the bottom panel, for a component that needs the room. */
  needsHeight?: boolean;
  /** A choice in place of a switch: the first is the default, and each other one is the setting `<key>.<value>`. The bench adds those only the page knows with `onOptionsChange`. */
  options?: { label: string; value: string }[];
  /** The values of the choice are in order: a slider in place of a menu. */
  slider?: boolean;
  /** Shown only while the choice `key` is shown and at one of `values`: elsewhere it changes nothing on the bench. */
  when?: { key: string; values: string[] };
}

/** What a component's change callback hands the bench: who made the change, and how to refuse it. */
export interface BenchChange {
  cancel: () => void;
  source?: string;
}

export interface BenchProps {
  /** The sentence for `data-agent-confirm`, on the one control the agent changes. */
  confirm?: string;
  /** Call it from the component's change callback. It returns whether the change stands. */
  onChange: (details: BenchChange) => boolean;
  /** Adds to the choice `key` the options only the page knows as it runs, after its own: a MIDI device's name. Each call puts the last ones away. */
  onOptionsChange?: (
    key: string,
    options: readonly { label: string; value: string }[]
  ) => void;
  /** Turns settings on or off, for a component whose own change is one of them. */
  onSettingsChange?: (changes: Settings) => void;
  settings: Settings;
}

/** One component on the bench, at `/lab/<id>`. */
export interface Experiment {
  Bench: ComponentType<BenchProps>;
  /** What was checked by hand in a browser, because a DOM test can't. */
  browserNotes?: string[];
  /** The component as an app would write it, for these settings. */
  code: (settings: Settings) => string;
  confirm: string;
  controls: Control[];
  examples: Example[];
  /** Whether the component takes the whole bench, with no padding around it, as an editor does. */
  fill?: boolean;
  id: string;
  name: string;
  /** What the experiment's tests verify. */
  notes: string[];
}
