import {
  TooltipArrow as TooltipArrowPrimitive,
  TooltipContent as TooltipContentPrimitive,
  Tooltip as TooltipPrimitive,
  TooltipShortcut as TooltipShortcutPrimitive,
  TooltipTrigger as TooltipTriggerPrimitive,
} from "@ui-sdk/react/tooltip";
import { type ComponentProps, useCallback } from "react";
import { cx } from "@/lib/cx";

// Left alone, an agent's `setOpen` opens a `disabled` tooltip: vercel-labs/ui#1656.
const Tooltip = ({
  disabled,
  onOpenChange,
  ...props
}: ComponentProps<typeof TooltipPrimitive>) => {
  const handleOpenChange = useCallback<
    NonNullable<ComponentProps<typeof TooltipPrimitive>["onOpenChange"]>
  >(
    (open, details) => {
      if (disabled === true && open && details.source === "agent") {
        details.cancel();
        return;
      }
      onOpenChange?.(open, details);
    },
    [disabled, onOpenChange]
  );
  return (
    <TooltipPrimitive
      disabled={disabled}
      onOpenChange={handleOpenChange}
      {...props}
    />
  );
};

const TooltipTrigger = ({
  className,
  ...props
}: ComponentProps<typeof TooltipTriggerPrimitive>) => (
  <TooltipTriggerPrimitive
    className={
      props.render
        ? className
        : cx(
            "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-transparent inset-ring bg-clip-padding inset-ring-border bg-background px-2.5 text-sm font-medium transition-[color,background-color,border-color,box-shadow,opacity,translate,scale] select-none hover:bg-muted aria-expanded:bg-muted dark:inset-ring-input dark:bg-input/30 outline-none focus-visible:inset-ring-foreground/50 dark:focus-visible:inset-ring-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
            className
          )
    }
    {...props}
  />
);

const TooltipContent = ({
  className,
  ...props
}: ComponentProps<typeof TooltipContentPrimitive>) => (
  <TooltipContentPrimitive
    className={cx(
      "inline-flex w-fit max-w-xs origin-(--transform-origin) items-center gap-1.5 rounded-md border-0 inset-ring-0 bg-foreground px-3 py-1.5 text-xs text-background",
      className
    )}
    {...props}
  />
);

const TooltipArrow = ({
  className,
  ...props
}: ComponentProps<typeof TooltipArrowPrimitive>) => (
  <TooltipArrowPrimitive
    className={cx("size-2 rotate-45 bg-foreground", className)}
    {...props}
  />
);

const TooltipShortcut = ({
  className,
  ...props
}: ComponentProps<typeof TooltipShortcutPrimitive>) => (
  <TooltipShortcutPrimitive
    className={cx(
      "-my-0.5 ms-0.5 -me-2 inline-flex h-5 min-w-5 shrink-0 rounded-sm items-center justify-center bg-background px-1.5 font-mono text-xs font-medium whitespace-nowrap text-foreground empty:hidden",
      className
    )}
    render={<kbd />}
    {...props}
  />
);

export {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipShortcut,
  TooltipTrigger,
};
