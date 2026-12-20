import type { Glyph } from "@audio-ui/icons";
import { chevronsUpDown, info } from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import type { ChangeDetails } from "@ui-sdk/core";
import {
  SelectTrigger,
  type SelectValueChangeReason,
} from "@ui-sdk/react/select";
import { cva, type VariantProps } from "class-variance-authority";
import { useCallback, useMemo, useState } from "react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const selectFieldVariants = cva(
  "relative flex w-full min-w-0 items-center justify-between gap-3 overflow-hidden text-xs h-8 rounded-lg px-2.5 bg-foreground/5 inset-ring inset-ring-foreground/5 has-[:focus-visible:not([data-part=setting-field-hint])]:ring-3 has-[:focus-visible:not([data-part=setting-field-hint])]:ring-ring/50 data-disabled:opacity-50 cursor-pointer select-none has-aria-expanded:bg-foreground/10",
  {
    defaultVariants: { size: "default" },
    variants: {
      size: {
        default: "",
        sm: "h-7 px-2",
      },
    },
  }
);

/** One of a select field's values: what it is, and how the field and its menu write it. */
export interface SelectFieldOption<Value extends string = string> {
  label: string;
  value: Value;
}

/** What a select field takes: its name, its values, the value it has or starts at, and its size. */
export interface SelectFieldProps<Value extends string = string>
  extends VariantProps<typeof selectFieldVariants> {
  className?: string;
  /** The value it starts at, when it keeps its own. */
  defaultValue?: Value;
  disabled?: boolean;
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** Its name, at the start of the field: the trigger's accessible name too. */
  label: string;
  /** A value chosen in the menu, by a press or the keys. */
  onValueChange?: (
    value: Value,
    details: ChangeDetails<SelectValueChangeReason>
  ) => void;
  /** Its values, in the order the menu lists them. */
  options: readonly SelectFieldOption<Value>[];
  /** The value, when it is held outside. */
  value?: Value;
}

/**
 * A setting with more values than a field holds: its name at the start, the
 * value it has at the end. A press opens the style's menu of its values,
 * where the keys move and choose, as a select's. Shaped as the style's input,
 * as a choice field is, so that a panel of both is one column of fields.
 */
export function SelectField<Value extends string = string>({
  className,
  defaultValue,
  disabled,
  hint,
  icon,
  label,
  onValueChange,
  options,
  size,
  value,
}: SelectFieldProps<Value>) {
  // The select writes the value it has from its items, the menu shut.
  const items = useMemo(() => [...options], [options]);
  // The menu opens against the whole row, as wide as it, not against the trigger at its end.
  const [row, setRow] = useState<HTMLDivElement | null>(null);
  // A select is never left with none chosen by a hand: what it reports is a value.
  const choose = useCallback(
    (next: Value | null, details: ChangeDetails<SelectValueChangeReason>) => {
      if (next !== null) {
        onValueChange?.(next, details);
      }
    },
    [onValueChange]
  );
  // The row holds the name, its hint and the trigger, whose box reaches over the row: a press anywhere opens the menu.
  return (
    <div
      className={cn(selectFieldVariants({ size }), className)}
      data-disabled={disabled ? "" : undefined}
      data-part="select-field"
      ref={setRow}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none relative z-1 min-w-0 truncate font-medium text-foreground/70"
      >
        {icon ? (
          <GlyphIcon
            aria-hidden="true"
            className="me-1.5 inline-block size-3.5 shrink-0 align-[-0.175em]"
            glyph={icon}
          />
        ) : null}
        {label}
      </span>
      {hint ? (
        <Tooltip toggleable>
          <TooltipTrigger
            aria-label={`About ${label}`}
            className="relative z-1 -ms-2 me-auto flex size-4 shrink-0 cursor-help items-center justify-center rounded-md text-muted-foreground outline-none transition-colors duration-100 before:absolute before:-inset-1.5 hover:text-foreground focus-visible:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 in-data-multiline:absolute in-data-multiline:end-2.5 in-data-multiline:top-2 in-data-multiline:m-0 motion-reduce:transition-none"
            data-part="setting-field-hint"
          >
            <GlyphIcon aria-hidden="true" className="size-3.5" glyph={info} />
          </TooltipTrigger>
          <TooltipContent>{hint}</TooltipContent>
        </Tooltip>
      ) : null}
      <Select<Value>
        defaultValue={defaultValue}
        disabled={disabled}
        items={items}
        onValueChange={choose}
        value={value}
      >
        <SelectTrigger
          aria-label={label}
          className="flex min-w-0 cursor-pointer items-center outline-none before:absolute before:inset-0"
        >
          <span className="relative z-1 flex min-w-0 items-center gap-1 font-mono text-foreground tabular-nums *:data-[slot=select-value]:truncate">
            <SelectValue />
            <GlyphIcon
              aria-hidden="true"
              className="size-3.5 shrink-0 text-muted-foreground"
              glyph={chevronsUpDown}
            />
          </span>
        </SelectTrigger>
        <SelectContent anchor={row}>
          <SelectGroup>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}

export { selectFieldVariants };
