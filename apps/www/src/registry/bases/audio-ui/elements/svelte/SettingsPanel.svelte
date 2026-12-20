<script lang="ts" module>
import type { Glyph } from "@audio-ui/icons";

/** A setting, as the panel reads it: its kind, then the options of its field. */
export interface SettingDescription {
  /** The value it starts on, when the panel holds it. */
  defaultValue?: unknown;
  disabled?: boolean;
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** The field's name. @default the key, in words: `lfoRate` is "Lfo rate" */
  label?: string;
  type:
    | "action"
    | "angle"
    | "choice"
    | "color"
    | "folder"
    | "monitor"
    | "range"
    | "select"
    | "separator"
    | "slider"
    | "switch"
    | "text"
    | "vector"
    | "xy";
  /** The rest are the field's own options: `min`, `options`, `source`, a folder's `settings`… */
  [option: string]: unknown;
}

/** What a panel holds, by key: one field per entry, folders by nesting. */
export type Settings = Readonly<Record<string, SettingDescription>>;

const WORD = /([a-z\d])([A-Z])/g;
const SEPARATORS = /[-_]+/g;

/** A key in words: `lfoRate` is "Lfo rate". */
const labelOf = (key: string, label?: string) => {
  if (label) {
    return label;
  }
  const words = key.replace(WORD, "$1 $2").replace(SEPARATORS, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1).toLowerCase();
};

type Option = { value: string };

/** The value a setting starts on, when its description gives none. */
function startOf(description: SettingDescription): unknown {
  if (description.defaultValue !== undefined) {
    return description.defaultValue;
  }
  const min = description.min as number | undefined;
  const max = description.max as number | undefined;
  switch (description.type) {
    case "slider":
    case "angle":
      return min ?? 0;
    case "switch":
      return false;
    case "choice":
    case "select":
      return (description.options as readonly Option[])[0]?.value ?? "";
    case "text":
      return "";
    case "color":
      return "#000000";
    case "range":
      return [min ?? 0, max ?? 100];
    case "vector":
      return [0, 0];
    case "xy":
      return {
        x:
          (((description.minX as number) ?? 0) +
            ((description.maxX as number) ?? 1)) /
          2,
        y:
          (((description.minY as number) ?? 0) +
            ((description.maxY as number) ?? 1)) /
          2,
      };
    default:
      return undefined;
  }
}

/** Every value the settings start on, the folders' among them. */
function startingValues(
  settings: Settings,
  into: Record<string, unknown> = {}
) {
  for (const [key, description] of Object.entries(settings)) {
    if (description.type === "folder") {
      startingValues(description.settings as Settings, into);
      continue;
    }
    const start = startOf(description);
    if (start !== undefined) {
      into[key] = start;
    }
  }
  return into;
}

/** A field's own options: the description without what the panel reads itself. */
const optionsOf = ({
  defaultValue: _start,
  label: _label,
  type: _type,
  ...options
}: SettingDescription) => options;
</script>

<script lang="ts">
import { iconElement } from "@audio-ui/icons/dom";
import { chevronDown } from "@audio-ui/icons/glyphs";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@ui-sdk/svelte/collapsible";
import { Separator } from "@ui-sdk/svelte/separator";
import { untrack } from "svelte";
import ActionField from "@/registry/bases/audio-ui/elements/svelte/ActionField.svelte";
import AngleField from "@/registry/bases/audio-ui/elements/svelte/AngleField.svelte";
import ChoiceField from "@/registry/bases/audio-ui/elements/svelte/ChoiceField.svelte";
import ColorField from "@/registry/bases/audio-ui/elements/svelte/ColorField.svelte";
import MonitorField from "@/registry/bases/audio-ui/elements/svelte/MonitorField.svelte";
import RangeField from "@/registry/bases/audio-ui/elements/svelte/RangeField.svelte";
import SelectField from "@/registry/bases/audio-ui/elements/svelte/SelectField.svelte";
import SliderField from "@/registry/bases/audio-ui/elements/svelte/SliderField.svelte";
import SwitchField from "@/registry/bases/audio-ui/elements/svelte/SwitchField.svelte";
import TextField from "@/registry/bases/audio-ui/elements/svelte/TextField.svelte";
import VectorField from "@/registry/bases/audio-ui/elements/svelte/VectorField.svelte";
import XYField from "@/registry/bases/audio-ui/elements/svelte/XYField.svelte";

type Values = Record<string, unknown>;
type Reported = (key: string, value: unknown, values: Values) => void;

let {
  onValueChange,
  onValueCommit,
  settings,
  size = "default",
  values,
}: {
  /** Every change: a drag's every move, a key, a value typed. The key, its value and every value after it. */
  onValueChange?: Reported;
  /** A change done: a drag let go, a key, a choice, a text left. */
  onValueCommit?: Reported;
  /** What the panel holds, one field per entry, folders by nesting. */
  settings: Settings;
  /** "sm" for every field of a dense panel. */
  size?: "default" | "sm";
  /** The values held outside, by key: those given win over the panel's own. */
  values?: Values;
} = $props();

// The values the settings start on, read once: the panel holds them from then on.
let own = $state<Values>(untrack(() => startingValues(settings)));
const shown = $derived<Values>({ ...own, ...values });

const change = (key: string, value: unknown) => {
  own = { ...own, [key]: value };
  onValueChange?.(key, value, { ...shown, [key]: value });
};

const commit = (key: string, value?: unknown) => {
  const next = value === undefined ? shown : { ...shown, [key]: value };
  onValueCommit?.(key, next[key], next);
};

/** A choice, a switch or a menu is done as soon as it changes. */
const pick = (key: string, value: unknown) => {
  change(key, value);
  commit(key, value);
};

/** The fields that take a value and say each change and each commit. */
const VALUED = {
  angle: AngleField,
  color: ColorField,
  range: RangeField,
  slider: SliderField,
  text: TextField,
  vector: VectorField,
  xy: XYField,
} as const;

/** The fields whose value is done as soon as it changes. */
const PICKED = { choice: ChoiceField, select: SelectField } as const;

/** Draws a glyph in its slot, at the slot's size. */
const drawIcon = (shape: Glyph) => (slot: HTMLElement) => {
  slot.replaceChildren(iconElement(shape, { size: "100%" }));
};
</script>

{#snippet fields(
  entries: Settings
)}
  {#each Object.entries(entries) as [name, description] (name)}
    {@const label = labelOf(name, description.label)}
    {#if description.type === "separator"}
      <Separator />
    {:else if description.type === "folder"}
      <Collapsible
        defaultOpen={(description.defaultOpen as boolean | undefined) ?? true}
      >
        <CollapsibleTrigger>
          <span data-slot="settings-panel-folder-label"
            >{#if description.icon}
              <span
                aria-hidden="true"
                data-slot="setting-field-icon"
                {@attach drawIcon(description.icon)}
              ></span>
            {/if}
            {label}</span
          >
          <span
            aria-hidden="true"
            data-slot="settings-panel-folder-caret"
            {@attach drawIcon(chevronDown)}
          ></span>
        </CollapsibleTrigger>
        <CollapsiblePanel>
          <div data-slot="settings-panel-folder-fields">
            {@render fields(description.settings as Settings)}
          </div>
        </CollapsiblePanel>
      </Collapsible>
    {:else if description.type in VALUED}
      {@const Field = VALUED[description.type as keyof typeof VALUED]}
      <Field
        {...optionsOf(description) as never}
        {label}
        onValueChange={(next: unknown) => change(name, next)}
        onValueCommit={(next: unknown) => commit(name, next)}
        {size}
        value={shown[name] as never}
      />
    {:else if description.type in PICKED}
      {@const Field = PICKED[description.type as keyof typeof PICKED]}
      <Field
        {...optionsOf(description) as never}
        {label}
        onValueChange={(next: string) => pick(name, next)}
        {size}
        value={shown[name] as string}
      />
    {:else if description.type === "switch"}
      <SwitchField
        {...optionsOf(description)}
        checked={shown[name] as boolean}
        {label}
        onCheckedChange={(next: boolean) => pick(name, next)}
        {size}
      />
    {:else if description.type === "monitor"}
      <MonitorField {...optionsOf(description) as never} {label} {size} />
    {:else if description.type === "action"}
      <ActionField {...optionsOf(description)} {label} {size} />
    {/if}
  {/each}
{/snippet}

<div data-size={size} data-slot="settings-panel">
  {@render fields(settings)}
</div>
