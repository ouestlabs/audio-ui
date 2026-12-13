import { chevronsUpDown } from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import type { ChangeDetails } from "@ui-sdk/core";
import {
  SelectTrigger,
  type SelectValueChangeReason,
} from "@ui-sdk/react/select";
import { cva, type VariantProps } from "class-variance-authority";
import { useCallback, useMemo } from "react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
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
  label,
  onValueChange,
  options,
  size,
  value,
}: SelectFieldProps<Value>) {
  // The select writes the value it has from its items, the menu shut.
  const items = useMemo(() => [...options], [options]);
  // A select is never left with none chosen by a hand: what it reports is a value.
  const choose = useCallback(
    (next: Value | null, details: ChangeDetails<SelectValueChangeReason>) => {
      if (next !== null) {
        onValueChange?.(next, details);
      }
    },
    [onValueChange]
  );
  return (
    <Select<Value>
      defaultValue={defaultValue}
      disabled={disabled}
      items={items}
      onValueChange={choose}
      value={value}
    >
      <SelectTrigger
        aria-label={label}
        className={cn(selectFieldVariants({ size }), className)}
        data-part="select-field"
      >
        <span aria-hidden="true" className="cn-setting-field-label">
          {label}
        </span>
        <span className="cn-select-field-value">
          <SelectValue />
          <GlyphIcon
            aria-hidden="true"
            className="cn-select-field-icon"
            glyph={chevronsUpDown}
          />
        </span>
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

export { selectFieldVariants };
