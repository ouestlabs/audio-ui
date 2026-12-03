import { CaretUpDownIcon } from "@phosphor-icons/react";
import { useCallback } from "react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { OpeningRow } from "@/lab/elements/inspector/settings/opening-row";
import { LABEL, ROW } from "@/lab/elements/inspector/settings/row";
import { cx } from "@/lib/cx";

/** Up to this many values fit in the row, which opens on them; more come in a menu. */
const MOST_WORDS = 3;

/** A setting with a few values: its name and the value it has. Pressed, the row opens on its values, or opens a menu where they do not fit. */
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
    <OpeningRow
      description={description}
      label={label}
      onValueChange={choose}
      options={options}
      value={value}
    />
  );
}
