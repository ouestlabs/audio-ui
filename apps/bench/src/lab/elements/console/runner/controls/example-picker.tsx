import { useCallback } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLab } from "@/lab/context";
import { useRunner } from "@/lab/elements/console/runner/context";
import { format, modeOf } from "@/lab/elements/console/shared/examples";
import type { Control, Example } from "@/lab/types";

/** What choosing an example turns on or off, after its description. */
function turns(example: Example, controls: Control[], on: boolean) {
  const labels = Object.entries(example.settings ?? {})
    .filter(([, value]) => value === on)
    .map(
      ([key]) => controls.find((control) => control.key === key)?.label ?? key
    );
  return labels.length > 0
    ? ` Turns ${on ? "on" : "off"} ${labels.join(", ")}.`
    : "";
}

/** The experiment's examples for the method shown. Choosing one turns on the settings it needs and puts it in the editor. */
export function ExamplePicker() {
  const lab = useLab();
  const { actions, state } = useRunner();
  const { controls } = lab.meta.experiment;
  const examples = lab.meta.experiment.examples.filter(
    (example) => modeOf(example) === state.mode
  );
  const current = examples.find((example) => format(example) === state.source);
  const { setSettings } = lab.actions;
  const { edit } = actions;
  const { mode } = state;

  const choose = useCallback(
    (label: string | null) => {
      const example = examples.find((item) => item.label === label);
      if (example === undefined) {
        return;
      }
      if (example.settings !== undefined) {
        setSettings(example.settings);
      }
      edit(mode, format(example));
    },
    [edit, examples, mode, setSettings]
  );

  return (
    <Select
      items={examples.map(({ label }) => ({ label, value: label }))}
      onValueChange={choose}
      placeholder="Custom"
      value={current?.label ?? null}
    >
      <SelectTrigger aria-label="Example" className="min-w-0 max-w-full">
        <span className="text-foreground/60">Example</span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="w-72">
        {examples.map((example) => (
          <SelectItem
            key={example.label}
            label={example.label}
            value={example.label}
          >
            <span className="flex min-w-0 flex-col">
              <span>{example.label}</span>
              <span className="text-muted-foreground text-xs">
                {example.description}
                {turns(example, controls, true)}
                {turns(example, controls, false)}
              </span>
            </span>
            <SelectItemIndicator />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
