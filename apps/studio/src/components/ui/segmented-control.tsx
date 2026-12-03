import {
  SegmentedControlIndicator as SegmentedControlIndicatorPrimitive,
  SegmentedControlItem as SegmentedControlItemPrimitive,
  SegmentedControl as SegmentedControlPrimitive,
} from "@ui-sdk/react/segmented-control";
import type { VariantProps } from "class-variance-authority";
import { cva } from "class-variance-authority";
import { type ComponentProps, useCallback } from "react";
import { cx } from "@/lib/cx";

const segmentedControlVariants = cva(
  "group/segmented relative isolate inline-flex w-fit items-center rounded-lg bg-muted p-0.75 data-[orientation=vertical]:h-auto data-[orientation=vertical]:flex-col data-[orientation=vertical]:items-stretch",
  {
    defaultVariants: { size: "default" },
    variants: {
      size: { default: "h-8", sm: "h-7 p-0.5" },
    },
  }
);

const SegmentedControl = ({
  className,
  size = "default",
  onValueChange,
  ...props
}: ComponentProps<typeof SegmentedControlPrimitive> &
  VariantProps<typeof segmentedControlVariants>) => {
  const handleValueChange = useCallback<
    NonNullable<
      ComponentProps<typeof SegmentedControlPrimitive>["onValueChange"]
    >
  >(
    (value, details) => {
      if (details.source === "agent" && value === null) {
        details.cancel();
        return;
      }
      onValueChange?.(value, details);
    },
    [onValueChange]
  );
  return (
    <SegmentedControlPrimitive
      className={cx(segmentedControlVariants({ size }), className)}
      data-size={size}
      onValueChange={handleValueChange}
      {...props}
    />
  );
};

const SegmentedControlIndicator = ({
  className,
  ...props
}: ComponentProps<typeof SegmentedControlIndicatorPrimitive>) => (
  <SegmentedControlIndicatorPrimitive
    className={cx(
      "not-data-visible:hidden absolute top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) -z-10 h-(--segmented-control-indicator-height) w-(--segmented-control-indicator-width) rounded-[calc(var(--radius)-3px)] bg-background shadow-sm inset-ring inset-ring-foreground/50 transition-[top,left,width,height] duration-200 ease-out data-[activation-direction=none]:transition-none motion-reduce:transition-none dark:bg-input",
      className
    )}
    {...props}
  />
);

const SegmentedControlItem = ({
  className,
  ...props
}: ComponentProps<typeof SegmentedControlItemPrimitive>) => (
  <SegmentedControlItemPrimitive
    className={cx(
      "relative before:absolute before:inset-0 before:-z-10 before:hidden before:rounded-[calc(var(--radius)-3px)] before:bg-background before:shadow-sm before:inset-ring before:inset-ring-foreground/50 dark:before:bg-input group-has-[>[data-slot=segmented-control-indicator]:not([data-visible])]/segmented:data-checked:before:block inline-flex h-full group-data-[orientation=vertical]/segmented:h-6.5 group-data-[orientation=vertical]/segmented:group-data-[size=sm]/segmented:h-6 group-data-[orientation=vertical]/segmented:justify-start items-center justify-center gap-1.5 rounded-[calc(var(--radius)-3px)] px-2 text-sm in-data-[size=sm]:text-xs font-medium text-foreground/60 data-checked:text-foreground transition-[color,box-shadow] ease-out motion-reduce:transition-none outline-none hover:text-foreground focus-visible:inset-ring focus-visible:inset-ring-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
      className
    )}
    {...props}
  />
);

export {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
  segmentedControlVariants,
};
