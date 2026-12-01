import {
  FieldControl as FieldControlPrimitive,
  FieldDescription as FieldDescriptionPrimitive,
  FieldError as FieldErrorPrimitive,
  FieldGroup as FieldGroupPrimitive,
  FieldLabel as FieldLabelPrimitive,
  FieldLegend as FieldLegendPrimitive,
  Field as FieldPrimitive,
  FieldSet as FieldSetPrimitive,
} from "@ui-sdk/react/field";
import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

const Field = ({
  className,
  ...props
}: ComponentProps<typeof FieldPrimitive>) => (
  <FieldPrimitive
    className={cx("group/field flex w-full flex-col gap-2", className)}
    {...props}
  />
);

const FieldLabel = ({
  className,
  ...props
}: ComponentProps<typeof FieldLabelPrimitive>) => (
  <FieldLabelPrimitive
    className={cx(
      "flex items-center gap-2 text-sm leading-none font-medium select-none data-disabled:opacity-50 group-data-invalid/field:text-destructive",
      className
    )}
    {...props}
  />
);

const FieldDescription = ({
  className,
  ...props
}: ComponentProps<typeof FieldDescriptionPrimitive>) => (
  <FieldDescriptionPrimitive
    className={cx("text-sm text-muted-foreground", className)}
    {...props}
  />
);

const FieldError = ({
  className,
  ...props
}: ComponentProps<typeof FieldErrorPrimitive>) => (
  <FieldErrorPrimitive
    className={cx("text-sm text-destructive", className)}
    {...props}
  />
);

const FieldControl = ({
  className,
  ...props
}: ComponentProps<typeof FieldControlPrimitive>) => (
  <FieldControlPrimitive
    className={cx(
      "h-8 w-full min-w-0 rounded-lg border border-transparent inset-ring bg-clip-padding inset-ring-transparent bg-input/50 px-2.5 py-1 text-base transition-colors placeholder:text-foreground/60 md:text-sm outline-none focus-visible:inset-ring-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:inset-ring-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-invalid:inset-ring-destructive data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50",
      className
    )}
    {...props}
  />
);

const FieldGroup = ({
  className,
  ...props
}: ComponentProps<typeof FieldGroupPrimitive>) => (
  <FieldGroupPrimitive
    className={cx("flex w-full flex-col gap-5", className)}
    {...props}
  />
);

const FieldSet = ({
  className,
  ...props
}: ComponentProps<typeof FieldSetPrimitive>) => (
  <FieldSetPrimitive
    className={cx("flex flex-col gap-4", className)}
    {...props}
  />
);

const FieldLegend = ({
  className,
  ...props
}: ComponentProps<typeof FieldLegendPrimitive>) => (
  <FieldLegendPrimitive
    className={cx("mb-1.5 text-base font-medium", className)}
    {...props}
  />
);

export {
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
};
