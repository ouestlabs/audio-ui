<script lang="ts">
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
</script>

<script lang="ts" setup>
import { chevronDown } from "@audio-ui/icons/glyphs";
import { iconVNode } from "@audio-ui/icons/vue";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@ui-sdk/vue/collapsible";
import { Separator } from "@ui-sdk/vue/separator";
import { type Component, computed, h, ref, type VNode } from "vue";
import ActionField from "@/registry/bases/audio-ui/elements/vue/ActionField.vue";
import AngleField from "@/registry/bases/audio-ui/elements/vue/AngleField.vue";
import ChoiceField from "@/registry/bases/audio-ui/elements/vue/ChoiceField.vue";
import ColorField from "@/registry/bases/audio-ui/elements/vue/ColorField.vue";
import MonitorField from "@/registry/bases/audio-ui/elements/vue/MonitorField.vue";
import RangeField from "@/registry/bases/audio-ui/elements/vue/RangeField.vue";
import SelectField from "@/registry/bases/audio-ui/elements/vue/SelectField.vue";
import SliderField from "@/registry/bases/audio-ui/elements/vue/SliderField.vue";
import SwitchField from "@/registry/bases/audio-ui/elements/vue/SwitchField.vue";
import TextField from "@/registry/bases/audio-ui/elements/vue/TextField.vue";
import VectorField from "@/registry/bases/audio-ui/elements/vue/VectorField.vue";
import XYField from "@/registry/bases/audio-ui/elements/vue/XYField.vue";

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

type Point = { x: number; y: number };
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
      } satisfies Point;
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

type Values = Record<string, unknown>;

const props = withDefaults(
  defineProps<{
    /** What the panel holds, one field per entry, folders by nesting. */
    settings: Settings;
    /** "sm" for every field of a dense panel. */
    size?: "default" | "sm";
    /** The values held outside, by key: those given win over the panel's own. */
    values?: Values;
  }>(),
  { size: "default", values: undefined }
);

const emit = defineEmits<{
  /** Every change: a drag's every move, a key, a value typed. The key, its value and every value after it. */
  valueChange: [key: string, value: unknown, values: Values];
  /** A change done: a drag let go, a key, a choice, a text left. */
  valueCommit: [key: string, value: unknown, values: Values];
}>();

const own = ref<Values>(startingValues(props.settings));
const shown = computed<Values>(() => ({ ...own.value, ...props.values }));

const change = (key: string, value: unknown) => {
  own.value = { ...own.value, [key]: value };
  emit("valueChange", key, value, { ...shown.value, [key]: value });
};

const commit = (key: string, value?: unknown) => {
  const next =
    value === undefined ? shown.value : { ...shown.value, [key]: value };
  emit("valueCommit", key, next[key], next);
};

/** A choice, a switch or a menu is done as soon as it changes. */
const pick = (key: string, value: unknown) => {
  change(key, value);
  commit(key, value);
};

/** The fields that take a value and say each change and each commit. */
const VALUED: Partial<Record<SettingDescription["type"], Component>> = {
  angle: AngleField,
  color: ColorField,
  range: RangeField,
  slider: SliderField,
  text: TextField,
  vector: VectorField,
  xy: XYField,
};

/** The fields whose value is done as soon as it changes. */
const PICKED: Partial<Record<SettingDescription["type"], Component>> = {
  choice: ChoiceField,
  select: SelectField,
};

/** A glyph, drawn at its slot's size. */
const glyph = (shape: Glyph, slot: string) =>
  h("span", { "aria-hidden": "true", "data-slot": slot }, [
    iconVNode(shape, { size: "100%" }),
  ]);

/** A folder of settings: its name, which opens and closes it, over its fields. */
const folder = (name: string, description: SettingDescription): VNode =>
  h(
    Collapsible,
    {
      defaultOpen: (description.defaultOpen as boolean | undefined) ?? true,
      key: name,
    },
    () => [
      h(CollapsibleTrigger, null, () => [
        h("span", { "data-slot": "settings-panel-folder-label" }, [
          description.icon
            ? glyph(description.icon, "setting-field-icon")
            : null,
          labelOf(name, description.label),
        ]),
        glyph(chevronDown, "settings-panel-folder-caret"),
      ]),
      h(CollapsiblePanel, null, () =>
        h(
          "div",
          { "data-slot": "settings-panel-folder-fields" },
          fields(description.settings as Settings)
        )
      ),
    ]
  );

/** One entry's field, on the panel's value for its key. */
function field(name: string, description: SettingDescription): VNode | null {
  if (description.type === "separator") {
    return h(Separator, { key: name });
  }
  if (description.type === "folder") {
    return folder(name, description);
  }
  const { type, defaultValue: _start, label, ...options } = description;
  const common = {
    ...options,
    key: name,
    label: labelOf(name, label),
    size: props.size,
  };
  const value = shown.value[name];
  const valued = VALUED[type];
  if (valued) {
    return h(valued, {
      ...common,
      onValueChange: (next: unknown) => change(name, next),
      onValueCommit: (next: unknown) => commit(name, next),
      value,
    });
  }
  const picked = PICKED[type];
  if (picked) {
    return h(picked, {
      ...common,
      onValueChange: (next: unknown) => pick(name, next),
      value,
    });
  }
  switch (type) {
    case "switch":
      return h(SwitchField, {
        ...common,
        checked: value,
        onCheckedChange: (next: boolean) => pick(name, next),
      });
    case "monitor":
      return h(MonitorField, common);
    case "action":
      return h(ActionField, {
        ...common,
        onAction: description.onAction as
          | ((value?: string) => void)
          | undefined,
      });
    default:
      return null;
  }
}

/** The fields of some settings, in order. */
function fields(settings: Settings) {
  return Object.entries(settings).map(([name, description]) =>
    field(name, description)
  );
}

/** The panel's fields, drawn again when a value or a setting changes. */
const Fields = () => fields(props.settings);
</script>

<template>
  <div data-slot="settings-panel" :data-size="size">
    <Fields />
  </div>
</template>
