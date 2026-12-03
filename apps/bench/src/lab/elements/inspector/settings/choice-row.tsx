import { useCallback } from "react";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@/components/ui/segmented-control";

/** A setting with a few values: its name, what it does when the component has it, and the value it has. */
export function ChoiceRow({
  description,
  label,
  name,
  onValueChange,
  options,
  value,
}: {
  description?: string;
  label: string;
  /** Handed back with the value, for one handler of several rows. */
  name?: string;
  onValueChange: (value: string, name?: string) => void;
  options: { label: string; value: string }[];
  value: string;
}) {
  const choose = useCallback(
    (next: string | null) => {
      if (next !== null && next !== "") {
        onValueChange(next, name);
      }
    },
    [name, onValueChange]
  );
  return (
    <Field className="flex-row flex-wrap items-center justify-between gap-2 px-3 py-1.5">
      {description ? (
        <div className="flex min-w-0 basis-full flex-col gap-0.5">
          <FieldLabel className="font-mono font-normal text-xs leading-4">
            {label}
          </FieldLabel>
          <FieldDescription className="text-xs">{description}</FieldDescription>
        </div>
      ) : (
        <FieldLabel className="font-normal text-xs leading-4">
          {label}
        </FieldLabel>
      )}
      <SegmentedControl onValueChange={choose} value={value}>
        <SegmentedControlIndicator />
        {options.map((option) => (
          <SegmentedControlItem key={option.value} value={option.value}>
            {option.label}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
    </Field>
  );
}
