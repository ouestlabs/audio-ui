import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import { Textarea } from "@ui-sdk/react/textarea";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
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
  /** Its name, at the start of the field, or above the text when it has lines: the text's accessible name too. */
  label: string;
  /** Lines of text, as notes or a script: the name above, the text below, growing as it is written. */
  multiline?: boolean;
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
  label,
  multiline = false,
  size,
  ...props
}: TextFieldProps) {
  return (
    <Field
      className={cn(textFieldVariants({ size }), className)}
      data-multiline={multiline ? "" : undefined}
      data-part="text-field"
      disabled={disabled}
    >
      <FieldLabel className="cn-setting-field-label cn-text-field-label">
        {label}
      </FieldLabel>
      {multiline ? (
        <Textarea
          autoComplete="off"
          autoResize
          className="cn-text-field-input"
          rows={2}
          {...props}
        />
      ) : (
        <Input autoComplete="off" className="cn-text-field-input" {...props} />
      )}
    </Field>
  );
}

export { textFieldVariants };
