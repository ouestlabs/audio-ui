import { XIcon } from "@phosphor-icons/react";
import {
  InputClear as InputClearPrimitive,
  InputGroup as InputGroupPrimitive,
  Input as InputPrimitive,
} from "@ui-sdk/react/input";
import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

/** A number is written as its text: the registry's items give some fields one, like a tuner's reference. */
const Input = ({
  className,
  value,
  ...props
}: Omit<ComponentProps<typeof InputPrimitive>, "value"> & {
  value?: number | string;
}) => (
  <InputPrimitive
    className={cx(
      "h-8 w-full min-w-0 rounded-lg border border-transparent inset-ring bg-clip-padding inset-ring-transparent bg-input/50 px-2.5 py-1 text-base transition-colors placeholder:text-foreground/60 md:text-sm outline-none focus-visible:inset-ring-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:inset-ring-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-invalid:inset-ring-destructive data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 in-data-[slot=input-group]:h-full in-data-[slot=input-group]:flex-1 in-data-[slot=input-group]:border-0 in-data-[slot=input-group]:inset-ring-0 in-data-[slot=input-group]:bg-transparent in-data-[slot=input-group]:text-foreground in-data-[slot=input-group]:px-0 in-data-[slot=input-group]:focus-visible:ring-0 in-data-[slot=input-group]:aria-invalid:ring-0 in-data-[slot=input-group]:data-disabled:opacity-100 in-data-[slot=input-group]:disabled:opacity-100",
      className
    )}
    value={typeof value === "number" ? String(value) : value}
    {...props}
  />
);

const InputGroup = ({
  className,
  ...props
}: ComponentProps<typeof InputGroupPrimitive>) => (
  <InputGroupPrimitive
    className={cx(
      "flex h-8 w-full items-center gap-1.5 rounded-lg border border-transparent inset-ring bg-clip-padding inset-ring-transparent bg-input/50 px-2.5 text-base text-foreground/60 transition-colors md:text-sm has-[input:focus-visible]:inset-ring-foreground/50 has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50 has-[input[aria-invalid=true]]:inset-ring-destructive has-[input[aria-invalid=true]]:ring-3 has-[input[aria-invalid=true]]:ring-destructive/20 has-[input:disabled]:opacity-50 has-[input:disabled]:pointer-events-none [&>span]:shrink-0 [&>span]:select-none",
      className
    )}
    {...props}
  />
);

const InputClear = ({
  className,
  children,
  ...props
}: ComponentProps<typeof InputClearPrimitive>) => (
  <InputClearPrimitive
    className={cx(
      "-me-1.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-transparent inset-ring inset-ring-transparent bg-clip-padding text-muted-foreground transition-colors hover:bg-muted hover:text-foreground outline-none focus-visible:inset-ring-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
      className
    )}
    {...props}
  >
    {children ?? <XIcon aria-hidden />}
  </InputClearPrimitive>
);

export { Input, InputClear, InputGroup };
