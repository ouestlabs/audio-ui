import type { Glyph } from "@audio-ui/icons";
import { chevronDown } from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import {
  memo,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Separator } from "@/components/ui/separator";
import {
  ActionField,
  type ActionFieldAction,
} from "@/registry/bases/audio-ui/elements/action-field";
import {
  AngleField,
  type AngleFieldProps,
} from "@/registry/bases/audio-ui/elements/angle-field";
import {
  ChoiceField,
  type ChoiceFieldOption,
} from "@/registry/bases/audio-ui/elements/choice-field";
import {
  ColorField,
  type ColorFieldProps,
} from "@/registry/bases/audio-ui/elements/color-field";
import {
  MonitorField,
  type MonitorFieldProps,
} from "@/registry/bases/audio-ui/elements/monitor-field";
import {
  RangeField,
  type RangeFieldProps,
} from "@/registry/bases/audio-ui/elements/range-field";
import {
  SelectField,
  type SelectFieldOption,
} from "@/registry/bases/audio-ui/elements/select-field";
import {
  SliderField,
  type SliderFieldProps,
} from "@/registry/bases/audio-ui/elements/slider-field";
import { SwitchField } from "@/registry/bases/audio-ui/elements/switch-field";
import {
  TextField,
  type TextFieldProps,
} from "@/registry/bases/audio-ui/elements/text-field";
import {
  VectorField,
  type VectorFieldProps,
} from "@/registry/bases/audio-ui/elements/vector-field";
import {
  XYField,
  type XYFieldProps,
} from "@/registry/bases/audio-ui/elements/xy-field";
import { cn } from "@/registry/lib/utils";
import {
  createSource,
  type WritableSource,
} from "@/registry/primitives/primitive";

/** What every description takes: its name, the key's own words without it, and whether it is off. */
interface Described {
  disabled?: boolean;
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** The field's name. @default the key, in words: `lfoRate` is "Lfo rate" */
  label?: string;
}

/** The options a field of that kind takes beyond its value, its name and its size. */
type FieldOptions<Props> = Omit<
  Props,
  | "className"
  | "defaultValue"
  | "disabled"
  | "label"
  | "onValueChange"
  | "onValueCommit"
  | "size"
  | "value"
>;

/** A point of an XY field. */
interface Point {
  x: number;
  y: number;
}

/** One setting: what it is, from which the panel draws its field. */
export type SettingDescription =
  | (Described & {
      defaultValue?: number;
      type: "slider";
    } & FieldOptions<SliderFieldProps>)
  | (Described & {
      defaultValue?: string;
      options: readonly ChoiceFieldOption[];
      type: "choice";
    })
  | (Described & { defaultValue?: boolean; type: "switch" })
  | (Described & {
      defaultValue?: string;
      options: readonly SelectFieldOption[];
      type: "select";
    })
  | (Described & {
      defaultValue?: number[];
      type: "range";
    } & FieldOptions<RangeFieldProps>)
  | (Described & {
      defaultValue?: string;
      type: "text";
    } & FieldOptions<TextFieldProps>)
  | (Described & {
      defaultValue?: string;
      type: "color";
    } & FieldOptions<ColorFieldProps>)
  | (Described & {
      defaultValue?: number[];
      type: "vector";
    } & FieldOptions<VectorFieldProps>)
  | (Described & {
      defaultValue?: Point;
      type: "xy";
    } & FieldOptions<XYFieldProps>)
  | (Described & {
      defaultValue?: number;
      type: "angle";
    } & FieldOptions<AngleFieldProps>)
  | (Described & {
      /** One button, or a row of them, each a `value`. */
      actions?: readonly ActionFieldAction[];
      onAction?: (value?: string) => void;
      type: "action";
    })
  | (Described & { type: "monitor" } & FieldOptions<MonitorFieldProps>)
  | {
      /** Open at first. @default true */
      defaultOpen?: boolean;
      /** A glyph before its name, from `@audio-ui/icons`. */
      icon?: Glyph;
      label?: string;
      settings: Settings;
      type: "folder";
    }
  | { type: "separator" };

/** The settings of a panel, by key, in the order they are drawn. */
export type Settings = Readonly<Record<string, SettingDescription>>;

/** The value a setting of that kind holds. */
type ValueOf<Description> = Description extends {
  type: "slider" | "angle";
}
  ? number
  : Description extends { type: "switch" }
    ? boolean
    : Description extends { type: "range" | "vector" }
      ? number[]
      : Description extends { type: "xy" }
        ? Point
        : Description extends { type: "choice" | "select" | "text" | "color" }
          ? string
          : never;

/** The keys of the settings that hold a value, the folders' own among them. */
type HeldKeys<S extends Settings> = {
  [K in keyof S]: ValueOf<S[K]> extends never ? never : K;
}[keyof S];

type Folders<S extends Settings> = {
  [K in keyof S]: S[K] extends { settings: infer Inner extends Settings }
    ? SettingsValues<Inner>
    : never;
}[keyof S];

type Intersection<Union> = (
  Union extends unknown
    ? (value: Union) => void
    : never
) extends (value: infer Both) => void
  ? Both
  : never;

/** The values of a panel's settings, by key: one flat object, a folder's settings beside the others. */
export type SettingsValues<S extends Settings> = {
  [K in HeldKeys<S>]: ValueOf<S[K]>;
} & ([Folders<S>] extends [never] ? unknown : Intersection<Folders<S>>);

/** What a change and a commit say: the key that changed, its value, and every value after it. */
export type SettingChange<S extends Settings> = <
  K extends keyof SettingsValues<S>,
>(
  key: K,
  value: SettingsValues<S>[K],
  values: SettingsValues<S>
) => void;

export interface SettingsPanelProps<S extends Settings> {
  className?: string;
  /** Called for every change: a drag's every move, a key, a value typed. */
  onValueChange?: SettingChange<S>;
  /** Called once a change is done: a drag let go, a key, a choice, a text left. */
  onValueCommit?: SettingChange<S>;
  /** What the panel holds, one field per entry, folders by nesting. */
  settings: S;
  /** "sm" for every field of a dense panel. */
  size?: "default" | "sm";
  /** The values held outside, by key: those given win over the panel's own. */
  values?: Partial<SettingsValues<S>>;
}

const WORD = /([a-z\d])([A-Z])/g;

/** A key in words: `lfoRate` is "Lfo rate". */
const labelOf = (key: string, label?: string) => {
  if (label) {
    return label;
  }
  const words = key.replace(WORD, "$1 $2").replace(/[-_]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1).toLowerCase();
};

/** The value a setting starts on, when its description gives none. */
function startOf(description: SettingDescription): unknown {
  switch (description.type) {
    case "slider":
      return description.defaultValue ?? description.min ?? 0;
    case "angle":
      return description.defaultValue ?? description.min ?? 0;
    case "switch":
      return description.defaultValue ?? false;
    case "choice":
    case "select":
      return description.defaultValue ?? description.options[0]?.value ?? "";
    case "text":
      return description.defaultValue ?? "";
    case "color":
      return description.defaultValue ?? "#000000";
    case "range":
      return (
        description.defaultValue ?? [
          description.min ?? 0,
          description.max ?? 100,
        ]
      );
    case "vector":
      return description.defaultValue ?? [0, 0];
    case "xy":
      return (
        description.defaultValue ?? {
          x: ((description.minX ?? 0) + (description.maxX ?? 1)) / 2,
          y: ((description.minY ?? 0) + (description.maxY ?? 1)) / 2,
        }
      );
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
      startingValues(description.settings, into);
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

/** A change or a commit as the panel calls it, by any key. */
type Reported = (key: string, value: unknown, values: Values) => void;

/** What the panel hands its fields, the same for its whole life: a field reads its value from `values`, by its key. */
interface Drawing {
  change: (key: string, value: unknown) => void;
  commit: (key: string, value?: unknown) => void;
  size: "default" | "sm";
  values: WritableSource<Values>;
}

/**
 * One entry's field, on the panel's value for its key: it rereads that value
 * alone, so a drag on one field draws no other.
 */
const SettingField = memo(function OneSetting({
  description,
  draw,
  name,
}: {
  description: SettingDescription;
  draw: Drawing;
  name: string;
}) {
  const { change: changeAt, commit: commitAt, values } = draw;
  const read = useCallback(() => values.getSnapshot()[name], [values, name]);
  const value = useSyncExternalStore(values.subscribe, read, read);
  const change = useCallback(
    (next: unknown) => changeAt(name, next),
    [changeAt, name]
  );
  const commit = useCallback(
    (next: unknown) => commitAt(name, next),
    [commitAt, name]
  );
  // A choice, a switch or a menu is done as soon as it changes.
  const pick = useCallback(
    (next: unknown) => {
      changeAt(name, next);
      commitAt(name, next);
    },
    [changeAt, commitAt, name]
  );
  const press = useCallback(
    (next?: string) => {
      if (description.type === "action") {
        description.onAction?.(next);
      }
    },
    [description]
  );
  if (description.type === "separator") {
    return <Separator className="cn-settings-panel-separator" />;
  }
  if (description.type === "folder") {
    return (
      <SettingsFolder
        defaultOpen={description.defaultOpen}
        draw={draw}
        icon={description.icon}
        label={labelOf(name, description.label)}
        settings={description.settings}
      />
    );
  }
  const {
    type: _type,
    defaultValue: _start,
    label,
    ...options
  } = description as SettingDescription & {
    defaultValue?: unknown;
    label?: string;
  };
  const common = {
    hint: description.hint,
    icon: description.icon,
    label: labelOf(name, label),
    size: draw.size,
  };
  switch (description.type) {
    case "slider":
      return (
        <SliderField
          {...(options as FieldOptions<SliderFieldProps>)}
          {...common}
          onValueChange={change}
          onValueCommit={commit}
          value={value as number}
        />
      );
    case "range":
      return (
        <RangeField
          {...(options as FieldOptions<RangeFieldProps>)}
          {...common}
          onValueChange={change}
          onValueCommit={commit}
          value={value as number[]}
        />
      );
    case "choice":
      return (
        <ChoiceField
          {...common}
          disabled={description.disabled}
          onValueChange={pick}
          options={description.options}
          value={value as string}
        />
      );
    case "select":
      return (
        <SelectField
          {...common}
          disabled={description.disabled}
          onValueChange={pick}
          options={description.options}
          value={value as string}
        />
      );
    case "switch":
      return (
        <SwitchField
          {...common}
          checked={value as boolean}
          disabled={description.disabled}
          onCheckedChange={pick}
        />
      );
    case "text":
      return (
        <TextField
          {...(options as FieldOptions<TextFieldProps>)}
          {...common}
          onValueChange={change}
          onValueCommit={commit}
          value={value as string}
        />
      );
    case "color":
      return (
        <ColorField
          {...(options as FieldOptions<ColorFieldProps>)}
          {...common}
          onValueChange={change}
          onValueCommit={commit}
          value={value as string}
        />
      );
    case "vector":
      return (
        <VectorField
          {...(options as FieldOptions<VectorFieldProps>)}
          {...common}
          onValueChange={change}
          onValueCommit={commit}
          value={value as number[]}
        />
      );
    case "xy":
      return (
        <XYField
          {...(options as FieldOptions<XYFieldProps>)}
          {...common}
          onValueChange={change}
          onValueCommit={commit}
          value={value as Point}
        />
      );
    case "angle":
      return (
        <AngleField
          {...(options as FieldOptions<AngleFieldProps>)}
          {...common}
          onValueChange={change}
          onValueCommit={commit}
          value={value as number}
        />
      );
    case "monitor":
      return (
        <MonitorField
          {...(options as FieldOptions<MonitorFieldProps>)}
          {...common}
        />
      );
    case "action":
      return description.actions ? (
        <ActionField
          {...common}
          actions={description.actions}
          disabled={description.disabled}
          onAction={press}
        />
      ) : (
        <ActionField
          {...common}
          disabled={description.disabled}
          onAction={press}
        />
      );
    default:
      return null;
  }
});

/** The fields of some settings, in order. */
function SettingFields({
  draw,
  settings,
}: {
  draw: Drawing;
  settings: Settings;
}) {
  return Object.entries(settings).map(([name, description]) => (
    <SettingField
      description={description}
      draw={draw}
      key={name}
      name={name}
    />
  ));
}

/** A folder of settings: its name, which opens and closes it, over its fields. */
function SettingsFolder({
  defaultOpen = true,
  draw,
  icon,
  label,
  settings,
}: {
  defaultOpen?: boolean;
  draw: Drawing;
  icon?: Glyph;
  label: string;
  settings: Settings;
}) {
  return (
    <Collapsible className="cn-settings-panel-folder" defaultOpen={defaultOpen}>
      <CollapsibleTrigger className="cn-settings-panel-folder-trigger">
        <span className="cn-settings-panel-folder-label">
          {icon ? (
            <GlyphIcon
              aria-hidden="true"
              className="cn-setting-field-icon"
              glyph={icon}
            />
          ) : null}
          {label}
        </span>
        <GlyphIcon
          aria-hidden="true"
          className="cn-settings-panel-folder-caret"
          glyph={chevronDown}
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="cn-settings-panel-folder-content">
        <div className="cn-settings-panel-folder-fields">
          <SettingFields draw={draw} settings={settings} />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

/**
 * A panel of settings drawn from their descriptions: one field per entry, in
 * order, a folder for the entries nested in one, a separator where one is
 * asked for. Its values are one flat object by key, typed from the
 * descriptions; each change and each commit says the key, its value and every
 * value after it. An agent reaches each field by its name, within its folder.
 */
export function SettingsPanel<const S extends Settings>({
  className,
  onValueChange,
  onValueCommit,
  settings,
  size = "default",
  values,
}: SettingsPanelProps<S>) {
  // The values: the panel's own under those held outside, in one source each field reads its key from.
  const [store] = useState(() => {
    const own = startingValues(settings);
    return { own, shown: createSource<Values>({ ...own, ...values }) };
  });
  // The callbacks and the values held outside, of this render: a drag's next move comes before a render.
  const latest = useRef({ onValueChange, onValueCommit, values });
  latest.current = { onValueChange, onValueCommit, values };
  useLayoutEffect(() => {
    store.shown.set({ ...store.own, ...values });
  }, [store, values]);
  const change = useCallback(
    (key: string, value: unknown) => {
      store.own = { ...store.own, [key]: value };
      // The owner hears the values as they are after the change; those it holds show until it takes it.
      const next = { ...store.shown.getSnapshot(), [key]: value };
      store.shown.set({ ...store.own, ...latest.current.values });
      (latest.current.onValueChange as Reported | undefined)?.(
        key,
        value,
        next
      );
    },
    [store]
  );
  const commit = useCallback(
    (key: string, value?: unknown) => {
      const shown = store.shown.getSnapshot();
      const next = value === undefined ? shown : { ...shown, [key]: value };
      (latest.current.onValueCommit as Reported | undefined)?.(
        key,
        next[key],
        next
      );
    },
    [store]
  );
  const draw = useMemo<Drawing>(
    () => ({ change, commit, size, values: store.shown }),
    [change, commit, size, store]
  );
  return (
    <div
      className={cn("cn-settings-panel", className)}
      data-part="settings-panel"
      data-size={size}
    >
      <SettingFields draw={draw} settings={settings} />
    </div>
  );
}
