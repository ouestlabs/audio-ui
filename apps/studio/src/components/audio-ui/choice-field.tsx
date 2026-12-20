import type { Glyph } from "@audio-ui/icons";
import { info } from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import type { ChangeDetails } from "@ui-sdk/core";
import {
  Radio,
  RadioGroup,
  type RadioGroupValueChangeReason,
} from "@ui-sdk/react/radio";
import { cva, type VariantProps } from "class-variance-authority";
import { type ComponentProps, useCallback, useId } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const choiceFieldVariants = cva(
  "relative flex w-full min-w-0 items-center justify-between gap-3 overflow-hidden text-xs h-8 rounded-lg px-2.5 bg-foreground/5 inset-ring inset-ring-foreground/5 has-[:focus-visible:not([data-part=setting-field-hint])]:ring-3 has-[:focus-visible:not([data-part=setting-field-hint])]:ring-ring/50 data-disabled:opacity-50",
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

/** One of a choice field's values: what it is, and how the field writes it. */
export interface ChoiceFieldOption<Value extends string = string> {
  /** A glyph in place of its text, which stays its accessible name. */
  icon?: Glyph;
  label: string;
  value: Value;
}

/** What a choice field takes: its name, its values, the radio group's options (`value`, `defaultValue`, `onValueChange`, `disabled`), and its size. */
export interface ChoiceFieldProps<Value extends string = string>
  extends Omit<
      ComponentProps<typeof RadioGroup<Value>>,
      "children" | "className" | "onValueChange"
    >,
    VariantProps<typeof choiceFieldVariants> {
  className?: string;
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** Its name, at the start of the field: the group's accessible name too. */
  label: string;
  /** A value chosen, by a press or the arrows. */
  onValueChange?: (
    value: Value,
    details: ChangeDetails<RadioGroupValueChangeReason>
  ) => void;
  /** Its values, in the order the field shows them. */
  options: readonly ChoiceFieldOption<Value>[];
}

/**
 * A setting with a few values as a field: its name at the start, its values
 * at the end, the one it has pressed in. A press chooses another, the arrows
 * go from one to the next, as a radio group's, one tab stop for them all.
 * Shaped as the style's input, as a slider field is, so that a panel of both
 * is one column of fields.
 */
export function ChoiceField<Value extends string = string>({
  className,
  hint,
  icon,
  label,
  onValueChange,
  options,
  size,
  ...props
}: ChoiceFieldProps<Value>) {
  const id = useId();
  // A radio group is never left with none chosen by a hand: what it reports is a value.
  const choose = useCallback(
    (
      next: Value | null,
      details: ChangeDetails<RadioGroupValueChangeReason>
    ) => {
      if (next !== null) {
        onValueChange?.(next, details);
      }
    },
    [onValueChange]
  );
  return (
    <div
      className={cn(choiceFieldVariants({ size }), className)}
      data-disabled={props.disabled ? "" : undefined}
      data-part="choice-field"
      data-size={size ?? "default"}
    >
      <span
        className="pointer-events-none relative z-1 min-w-0 truncate font-medium text-foreground/70"
        id={id}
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
      <RadioGroup<Value>
        aria-labelledby={id}
        className="relative z-1 -me-1 flex shrink-0 items-center gap-0.5"
        onValueChange={choose}
        {...props}
      >
        {options.map((option) => (
          <Radio
            aria-label={option.icon ? option.label : undefined}
            className="min-w-6 px-1.5 font-mono text-muted-foreground outline-none transition-[color,background-color,box-shadow] duration-100 disabled:pointer-events-none motion-reduce:transition-none h-6 rounded-md in-data-[size=sm]:h-5 aria-checked:bg-background aria-checked:text-foreground aria-checked:shadow-sm"
            key={option.value}
            value={option.value}
          >
            {option.icon ? (
              <GlyphIcon
                aria-hidden="true"
                className="size-4 shrink-0 in-data-[size=sm]:size-3.5"
                glyph={option.icon}
              />
            ) : (
              option.label
            )}
          </Radio>
        ))}
      </RadioGroup>
    </div>
  );
}

export { choiceFieldVariants };
