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
import { cn } from "@/registry/lib/utils";

const selectFieldVariants = cva("cn-setting-field cn-select-field", {
  defaultVariants: { size: "default" },
  variants: {
    size: {
      default: "",
      sm: "cn-setting-field-size-sm",
    },
  },
});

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
      <span aria-hidden="true" className="cn-setting-field-label">
        {icon ? (
          <GlyphIcon
            aria-hidden="true"
            className="cn-setting-field-icon"
            glyph={icon}
          />
        ) : null}
        {label}
      </span>
      {hint ? (
        <Tooltip toggleable>
          <TooltipTrigger
            aria-label={`About ${label}`}
            className="cn-setting-field-hint"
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
        <SelectTrigger aria-label={label} className="cn-select-field-trigger">
          <span className="cn-select-field-value">
            <SelectValue />
            <GlyphIcon
              aria-hidden="true"
              className="cn-select-field-icon"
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
