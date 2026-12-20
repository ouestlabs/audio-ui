import { arrowRight, bot, component } from "@audio-ui/icons/glyphs";
import { useCallback, useMemo } from "react";
import { SwitchField } from "@/components/audio-ui/switch-field";
import { Hint } from "@/components/hint";
import { Accordion } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useLab } from "@/lab/context";
import {
  ChoiceControl,
  OrderedControl,
} from "@/lab/elements/inspector/settings/control-field";
import { Section } from "@/lab/elements/inspector/settings/section";
import { WidthControl } from "@/lab/elements/inspector/settings/width-control";
import { PaneHeader } from "@/lab/elements/inspector/shared/pane-header";
import { guards } from "@/lab/lib/guards";
import {
  choose as chooseOf,
  chosen,
  type Framework,
  isFramework,
  isPolicy,
  type Policy,
} from "@/lab/lib/search";
import type { Control, Settings as SettingsOn } from "@/lab/types";

const POLICIES: { label: string; value: Policy }[] = [
  { label: "Allow", value: "allow" },
  { label: "Ask me", value: "ask" },
  { label: "Refuse", value: "refuse" },
];

/** The frameworks the components are drawn in. */
const FRAMEWORKS: { label: string; value: Framework }[] = [
  { label: "React", value: "react" },
  { label: "Vue", value: "vue" },
  { label: "Web", value: "web" },
];

const DIRECTIONS = [
  { label: "LTR", value: "ltr" },
  { label: "RTL", value: "rtl" },
];

const OPEN = ["component", "environment", "agent"];

/** The values of a choice, the default first. */
const valuesOf = (control: Control) =>
  control.options?.map(({ value }) => value) ?? [];

/** The controls that change something as the others are set. */
function controlsShown(controls: Control[], settings: SettingsOn) {
  const isShown = ({ when }: Control): boolean => {
    const on = controls.find((control) => control.key === when?.key);
    return (
      !(when && on) ||
      (isShown(on) &&
        when.values.includes(chosen(settings, on.key, valuesOf(on))))
    );
  };
  return controls.filter(isShown);
}

/** A setting that is on or off. */
function SwitchControl({
  checked,
  control,
  onCheckedChange,
}: {
  checked: boolean;
  control: Control;
  onCheckedChange: (key: string, checked: boolean) => void;
}) {
  const change = useCallback(
    (next: boolean) => onCheckedChange(control.key, next),
    [control.key, onCheckedChange]
  );
  return (
    <SwitchField
      checked={checked}
      hint={control.description}
      icon={control.icon}
      label={control.label}
      onCheckedChange={change}
    />
  );
}

/** The settings of the bench: the component's own, its direction and width, and what an agent may do. They are in the link, so someone else sees the same. */
export function Settings() {
  const { actions, meta, state } = useLab();
  const { framework, options, policy, settings, width } = state;
  // An experiment that fills the bench has no width to choose.
  const { controls: declared, fill } = meta.experiment;
  const { closePanel, previewWidth, setSettings, setView, setWidth } = actions;

  // A choice's own options, then those the bench added as it runs.
  const all = useMemo(
    () =>
      declared.map((control) => {
        const added = options[control.key];
        return added?.length
          ? { ...control, options: [...(control.options ?? []), ...added] }
          : control;
      }),
    [declared, options]
  );
  const controls = useMemo(() => controlsShown(all, settings), [all, settings]);
  const count = (items: Control[]) =>
    items.filter((item) =>
      item.options
        ? chosen(settings, item.key, valuesOf(item)) !== valuesOf(item)[0]
        : settings[item.key]
    ).length;
  const environment =
    Number(settings.rtl ?? false) + Number(!fill && width !== null);
  const active = count([...controls, ...guards]) + environment;

  const set = useCallback(
    (key: string, on: boolean) => {
      setSettings({ [key]: on });
      const needsRoom = controls.some(
        (control) => control.key === key && control.needsHeight === true
      );
      if (on && needsRoom) {
        closePanel();
      }
    },
    [closePanel, controls, setSettings]
  );
  const pick = useCallback(
    (value: string, key?: string) => {
      const control = controls.find((each) => each.key === key);
      if (control) {
        setSettings(chooseOf(control.key, valuesOf(control), value));
      }
    },
    [controls, setSettings]
  );
  const turn = useCallback(
    (value: string) => {
      set("rtl", value === "rtl");
    },
    [set]
  );
  const choose = useCallback(
    (value: string) => {
      if (isFramework(value)) {
        setView({ framework: value });
      }
    },
    [setView]
  );
  const decide = useCallback(
    (value: string) => {
      if (isPolicy(value)) {
        setView({ policy: value });
      }
    },
    [setView]
  );

  const rows = (items: Control[]) =>
    items.map((control) => {
      if (!control.options) {
        return (
          <SwitchControl
            checked={settings[control.key] ?? false}
            control={control}
            key={control.key}
            onCheckedChange={set}
          />
        );
      }
      const Choice = control.slider ? OrderedControl : ChoiceControl;
      return (
        <Choice
          hint={control.description}
          icon={control.icon}
          key={control.key}
          label={control.label}
          name={control.key}
          onValueChange={pick}
          options={control.options}
          value={chosen(settings, control.key, valuesOf(control))}
        />
      );
    });

  return (
    <>
      <PaneHeader title={`${active} active`}>
        <Hint label="Turn every setting off" shortcut="shift+r">
          <Button
            aria-disabled={active === 0 ? "true" : undefined}
            className="aria-disabled:opacity-50"
            onClick={actions.resetSetup}
            variant="ghost"
          >
            Reset
          </Button>
        </Hint>
      </PaneHeader>
      <ScrollArea className="min-h-0 flex-1 *:data-[slot=scroll-area-viewport]:scroll-fade-y">
        <Accordion aria-label="Settings" defaultValue={OPEN} multiple>
          <Section active={count(controls)} title="Component" value="component">
            {rows(controls)}
          </Section>
          <Section active={environment} title="Environment" value="environment">
            <ChoiceControl
              icon={component}
              label="Framework"
              onValueChange={choose}
              options={FRAMEWORKS}
              value={framework}
            />
            <ChoiceControl
              icon={arrowRight}
              label="Direction"
              onValueChange={turn}
              options={DIRECTIONS}
              value={settings.rtl ? "rtl" : "ltr"}
            />
            {fill ? null : (
              <WidthControl
                onWidthChange={setWidth}
                onWidthPreview={previewWidth}
                width={width}
              />
            )}
          </Section>
          <Section active={count(guards)} title="Agent" value="agent">
            <ChoiceControl
              icon={bot}
              label="Agent steps"
              onValueChange={decide}
              options={POLICIES}
              value={policy}
            />
            {rows(guards)}
          </Section>
        </Accordion>
      </ScrollArea>
    </>
  );
}
