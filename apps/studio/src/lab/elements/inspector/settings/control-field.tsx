import type { Glyph } from "@audio-ui/icons";
import { useCallback, useMemo } from "react";
import { ChoiceField } from "@/components/audio-ui/choice-field";
import { SelectField } from "@/components/audio-ui/select-field";
import { SliderField } from "@/components/audio-ui/slider-field";

/** Up to this many values stand side by side in the field; more come in a menu. */
const MOST_VALUES = 3;

/** The letters a field holds at the panel's width, its name's and its values'; past them the values come in a menu. */
const MOST_LETTERS = 28;

interface Option {
  label: string;
  value: string;
}

/** Whether a setting's values fit beside its name. */
const fits = (label: string, options: readonly Option[]) =>
  options.length <= MOST_VALUES &&
  options.reduce((sum, option) => sum + option.label.length, label.length) <=
    MOST_LETTERS;

/** A value as it is ordered: a word, like `auto`, before the numbers. */
const orderOf = (value: string) => {
  const number = Number(value);
  return Number.isNaN(number) ? Number.NEGATIVE_INFINITY : number;
};

interface ChoiceProps {
  hint?: string;
  icon: Glyph;
  label: string;
  /** Handed back with the value, for one handler of several fields. */
  name?: string;
  onValueChange: (value: string, name?: string) => void;
  options: readonly Option[];
  value: string;
}

/** A setting with a few values: side by side in its field, or in a menu where they do not fit. */
export function ChoiceControl({ name, onValueChange, ...field }: ChoiceProps) {
  const choose = useCallback(
    (next: string) => onValueChange(next, name),
    [name, onValueChange]
  );
  const Field = fits(field.label, field.options) ? ChoiceField : SelectField;
  return <Field {...field} onValueChange={choose} />;
}

/** A setting whose values are in order: a slider over their places, which reads as the value there, typed too. */
export function OrderedControl({
  hint,
  icon,
  label,
  name,
  onValueChange,
  options,
  value,
}: ChoiceProps) {
  const steps = useMemo(
    () =>
      options.toSorted((a, b) => {
        const [first, second] = [orderOf(a.value), orderOf(b.value)];
        return first === second ? 0 : first - second;
      }),
    [options]
  );
  const change = useCallback(
    (at: number) => {
      const step = steps[at];
      if (step) {
        onValueChange(step.value, name);
      }
    },
    [name, onValueChange, steps]
  );
  const format = useCallback((at: number) => steps[at]?.label ?? "", [steps]);
  // A value's own text, or a number, which goes to the nearest one.
  const parse = useCallback(
    (text: string) => {
      const typed = text.trim().toLowerCase();
      const named = steps.findIndex(
        (step) => step.label.toLowerCase() === typed
      );
      const number = Number.parseFloat(typed.replace(",", "."));
      if (named >= 0 || Number.isNaN(number)) {
        return named < 0 ? undefined : named;
      }
      const away = steps.map((step) => Math.abs(orderOf(step.value) - number));
      return away.indexOf(Math.min(...away));
    },
    [steps]
  );
  return (
    <SliderField
      format={format}
      hint={hint}
      icon={icon}
      label={label}
      largeStep={1}
      max={steps.length - 1}
      min={0}
      onValueChange={change}
      parse={parse}
      value={Math.max(
        steps.findIndex((step) => step.value === value),
        0
      )}
    />
  );
}
