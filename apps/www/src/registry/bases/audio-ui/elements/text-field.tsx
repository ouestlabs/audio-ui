import type { Glyph } from "@audio-ui/icons";
import { info } from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import { Textarea } from "@ui-sdk/react/textarea";
import { cva, type VariantProps } from "class-variance-authority";
import {
  type ComponentProps,
  type FocusEvent,
  type KeyboardEvent,
  useCallback,
  useRef,
} from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/registry/lib/utils";

const textFieldVariants = cva("cn-setting-field cn-text-field", {
  defaultVariants: { size: "default" },
  variants: {
    size: {
      default: "",
      sm: "cn-setting-field-size-sm",
    },
  },
});

/** What a text field takes: its name, the text it has or starts at, each change, and its size. */
export interface TextFieldProps
  extends Pick<
      ComponentProps<typeof Input>,
      | "defaultValue"
      | "maxLength"
      | "onValueChange"
      | "placeholder"
      | "readOnly"
      | "value"
    >,
    VariantProps<typeof textFieldVariants> {
  className?: string;
  disabled?: boolean;
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** Its name, at the start of the field, or above the text when it has lines: the text's accessible name too. */
  label: string;
  /** Lines of text, as notes or a script: the name above, the text below, growing as it is written. */
  multiline?: boolean;
  /** The text is done: the field left, or Enter on a single line, once it changed. */
  onValueCommit?: (value: string) => void;
}

/**
 * A setting that is text, a name or a note, as a field: its name at the start
 * and the text at the end, edited in place. ui-sdk's field ties the name to
 * the text, and a press anywhere in the field puts the caret in it. With
 * `multiline`, its name goes above and the text below, growing with what is
 * written. Shaped as the style's input, as a slider field is, so that a
 * panel of both is one column of fields.
 */
export function TextField({
  className,
  disabled,
  hint,
  icon,
  label,
  multiline = false,
  onValueCommit,
  size,
  ...props
}: TextFieldProps) {
  // The text as it was last committed, or as the field was entered: a commit says a change, once.
  const committed = useRef<string | null>(null);
  const enter = useCallback(
    (event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      committed.current = event.currentTarget.value;
    },
    []
  );
  const leave = useCallback(
    (event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const text = event.currentTarget.value;
      if (text !== committed.current) {
        committed.current = text;
        onValueCommit?.(text);
      }
    },
    [onValueCommit]
  );
  const press = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      const text = event.currentTarget.value;
      if (event.key === "Enter" && text !== committed.current) {
        committed.current = text;
        onValueCommit?.(text);
      }
    },
    [onValueCommit]
  );
  return (
    <Field
      className={cn(textFieldVariants({ size }), className)}
      data-multiline={multiline ? "" : undefined}
      data-part="text-field"
      disabled={disabled}
    >
      <FieldLabel className="cn-setting-field-label cn-text-field-label">
        {icon ? (
          <GlyphIcon
            aria-hidden="true"
            className="cn-setting-field-icon"
            glyph={icon}
          />
        ) : null}
        {label}
      </FieldLabel>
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
      {multiline ? (
        <Textarea
          autoComplete="off"
          autoResize
          className="cn-text-field-input"
          onBlur={leave}
          onFocus={enter}
          rows={2}
          {...props}
        />
      ) : (
        <Input
          autoComplete="off"
          className="cn-text-field-input"
          onBlur={leave}
          onFocus={enter}
          onKeyDown={press}
          {...props}
        />
      )}
    </Field>
  );
}

export { textFieldVariants };
