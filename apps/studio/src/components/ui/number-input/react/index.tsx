import { MinusIcon, PlusIcon } from "@phosphor-icons/react";
import {
  NumberInputControl as NumberInputControlPrimitive,
  NumberInputDecrement as NumberInputDecrementPrimitive,
  NumberInputGroup as NumberInputGroupPrimitive,
  NumberInputIncrement as NumberInputIncrementPrimitive,
  NumberInput as NumberInputPrimitive,
  NumberInputScrubAreaCursor as NumberInputScrubAreaCursorPrimitive,
  NumberInputScrubArea as NumberInputScrubAreaPrimitive,
} from "@ui-sdk/react/number-input";
import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

/** How the parts of the number input are drawn: what the React parts below and the custom element of a page both wear. */
const numberInputParts = Object.freeze({
  root: "flex w-full flex-col gap-2",
  control:
    "h-full w-full min-w-0 flex-1 border-0 inset-ring-0 bg-transparent px-1 text-center text-base tabular-nums outline-none placeholder:text-foreground/60 md:text-sm",
  group:
    "flex h-8 w-full items-center gap-0.5 rounded-lg border border-transparent inset-ring bg-clip-padding inset-ring-transparent bg-input/50 px-0.5 transition-colors has-[input:focus-visible]:inset-ring-foreground/50 has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50 has-[input[aria-invalid=true]]:inset-ring-destructive has-[input:disabled]:opacity-50",
  scrubArea: "cursor-ew-resize text-sm font-medium select-none",
});

const NumberInput = ({
  className,
  ...props
}: ComponentProps<typeof NumberInputPrimitive>) => (
  <NumberInputPrimitive
    className={cx(numberInputParts.root, className)}
    {...props}
  />
);

const NumberInputGroup = ({
  className,
  ...props
}: ComponentProps<typeof NumberInputGroupPrimitive>) => (
  <NumberInputGroupPrimitive
    className={cx(numberInputParts.group, className)}
    {...props}
  />
);

const NumberInputControl = ({
  className,
  ...props
}: ComponentProps<typeof NumberInputControlPrimitive>) => (
  <NumberInputControlPrimitive
    className={cx(numberInputParts.control, className)}
    {...props}
  />
);

const NumberInputDecrement = ({
  className,
  children,
  ...props
}: ComponentProps<typeof NumberInputDecrementPrimitive>) => (
  <NumberInputDecrementPrimitive
    className={cx(
      "inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none select-none hover:bg-muted hover:text-foreground border border-transparent inset-ring inset-ring-transparent bg-clip-padding focus-visible:inset-ring-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-3.5 [&_svg]:shrink-0",
      className
    )}
    {...props}
  >
    {children ?? <MinusIcon aria-hidden />}
  </NumberInputDecrementPrimitive>
);

const NumberInputIncrement = ({
  className,
  children,
  ...props
}: ComponentProps<typeof NumberInputIncrementPrimitive>) => (
  <NumberInputIncrementPrimitive
    className={cx(
      "inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none select-none hover:bg-muted hover:text-foreground border border-transparent inset-ring inset-ring-transparent bg-clip-padding focus-visible:inset-ring-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-3.5 [&_svg]:shrink-0",
      className
    )}
    {...props}
  >
    {children ?? <PlusIcon aria-hidden />}
  </NumberInputIncrementPrimitive>
);

const NumberInputScrubArea = ({
  className,
  ...props
}: ComponentProps<typeof NumberInputScrubAreaPrimitive>) => (
  <NumberInputScrubAreaPrimitive
    className={cx(numberInputParts.scrubArea, className)}
    {...props}
  />
);

const NumberInputScrubAreaCursor = ({
  className,
  ...props
}: ComponentProps<typeof NumberInputScrubAreaCursorPrimitive>) => (
  <NumberInputScrubAreaCursorPrimitive
    className={cx("", className)}
    {...props}
  />
);

export {
  NumberInput,
  NumberInputControl,
  NumberInputDecrement,
  NumberInputGroup,
  NumberInputIncrement,
  NumberInputScrubArea,
  NumberInputScrubAreaCursor,
  numberInputParts,
};
