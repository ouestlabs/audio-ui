import { CaretUpDownIcon } from "@phosphor-icons/react";
import { useCallback } from "react";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@/components/ui/segmented-control";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LABEL, ROW, Row } from "@/lab/elements/inspector/settings/row";
import { cx } from "@/lib/cx";

/** Up to this many values are words at the row's end; more open a menu from the whole row. */
const MOST_WORDS = 3;

/** A setting with a few values: its name, and the value it has, chosen among words at the row's end or from a menu the row opens. */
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
    <Row className="pe-1" description={description} label={label}>
      <SegmentedControl onValueChange={choose} size="sm" value={value}>
        <SegmentedControlIndicator />
        {options.map((option) => (
          <SegmentedControlItem
            className="cursor-pointer data-checked:cursor-default"
            key={option.value}
            value={option.value}
          >
            {option.label}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
    </Row>
  );
}
