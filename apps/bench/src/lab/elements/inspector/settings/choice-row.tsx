import { useCallback } from "react";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@/components/ui/segmented-control";

/** A setting with a few values: its name, and the value it has. */
export function ChoiceRow({
  label,
  onValueChange,
  options,
  value,
}: {
  label: string;
  onValueChange: (value: string) => void;
  options: { label: string; value: string }[];
  value: string;
}) {
  const choose = useCallback(
    (next: string | null) => {
      if (next !== null && next !== "") {
        onValueChange(next);
      }
    },
    [onValueChange]
  );
  return (
    <Field className="flex-row flex-wrap items-center justify-between gap-2 px-3 py-1.5">
      <FieldLabel className="font-normal text-xs leading-4">{label}</FieldLabel>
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
