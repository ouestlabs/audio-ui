import { CaretUpDownIcon } from "@phosphor-icons/react";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import { useCallback } from "react";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LABEL, ROW } from "@/lab/elements/inspector/settings/row";
import { cx } from "@/lib/cx";

/** Up to this many values are parts of the row; more open a menu from the whole row. */
const MOST_WORDS = 3;

/** A setting with a few values: its name, and the value it has, chosen among the parts of the row, filled as a slider's row is, or from a menu the row opens. */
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
  if (options.length > MOST_WORDS) {
    return (
      <Select items={options} onValueChange={choose} value={value}>
        <SelectTrigger
          aria-label={label}
          className={cx(
            ROW,
            "h-auto cursor-pointer justify-between border-0 inset-ring-foreground/[0.04] font-normal aria-expanded:bg-foreground/[0.1] dark:inset-ring-foreground/[0.04]"
          )}
          title={description}
        >
          {() => (
            <>
              <span aria-hidden className={LABEL}>
                {label}
              </span>
              <span className="ms-auto flex min-w-0 items-center gap-1.5 font-medium text-foreground tabular-nums">
                <SelectValue />
                <CaretUpDownIcon
                  aria-hidden
                  className="size-3.5 text-muted-foreground"
                />
              </span>
            </>
          )}
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {options.map((option) => (
              <SelectItem
                className="cursor-pointer"
                key={option.value}
                label={option.label}
                value={option.value}
              >
                {option.label}
                <SelectItemIndicator />
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    );
  }
  return (
    <Field
      className={cx(
        ROW,
        "justify-between gap-2 overflow-hidden pe-0 has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
      )}
      title={description}
    >
      <FieldLabel className={cx(LABEL, "leading-none")}>{label}</FieldLabel>
      <SegmentedControl
        className="relative isolate flex shrink-0 self-stretch"
        onValueChange={choose}
        value={value}
      >
        <SegmentedControlIndicator className="absolute inset-y-0 left-(--segmented-control-indicator-left) -z-10 w-(--segmented-control-indicator-width) rounded-lg bg-foreground/[0.12] transition-[left,width] duration-200 ease-out not-data-visible:hidden data-[activation-direction=none]:transition-none motion-reduce:transition-none" />
        {options.map((option) => (
          <SegmentedControlItem
            className="cursor-pointer px-3 font-medium text-foreground/60 outline-none transition-colors hover:text-foreground data-checked:cursor-default data-checked:text-foreground"
            key={option.value}
            value={option.value}
          >
            {option.label}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      {description ? (
        <FieldDescription className="sr-only">{description}</FieldDescription>
      ) : null}
    </Field>
  );
}
