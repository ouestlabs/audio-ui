import type { ReactNode } from "react";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { cx } from "@/lib/cx";

/** A setting's pill: a wash of the text colour, a hairline of a little more, a little more again under the pointer or the keys. The row is the control, as settings-panel's studio has it. */
export const ROW =
  "relative flex min-h-9 w-full flex-row min-w-0 items-center gap-3 rounded-lg bg-foreground/[0.04] px-3 text-[0.8125rem] inset-ring inset-ring-foreground/[0.04] transition-colors hover:bg-foreground/[0.08] focus-within:bg-foreground/[0.08]";

/** A setting's name: a step back from its value. */
export const LABEL =
  "min-w-0 max-w-[55%] truncate font-medium text-[0.8125rem] text-foreground/70";

/** One setting on one line: its name at the start, its control at the end; what it does read with the control, and in the row's title. */
export function Row({
  children,
  className,
  description,
  label,
  labelClassName,
}: {
  children: ReactNode;
  className?: string;
  description?: string;
  label: string;
  labelClassName?: string;
}) {
  return (
    <Field className={cx(ROW, className)} title={description}>
      <FieldLabel className={cx(`${LABEL} leading-none`, labelClassName)}>
        {label}
      </FieldLabel>
      <div className="ms-auto flex min-w-0 items-center">{children}</div>
      {description ? (
        <FieldDescription className="sr-only">{description}</FieldDescription>
      ) : null}
    </Field>
  );
}
