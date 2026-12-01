import {
  TabsIndicator as TabsIndicatorPrimitive,
  TabsList as TabsListPrimitive,
  TabsPanel as TabsPanelPrimitive,
  Tabs as TabsPrimitive,
  TabsTabIcon as TabsTabIconPrimitive,
  TabsTab as TabsTabPrimitive,
} from "@ui-sdk/react/tabs";
import type { VariantProps } from "class-variance-authority";
import { cva } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

const Tabs = ({
  className,
  ...props
}: ComponentProps<typeof TabsPrimitive>) => (
  <TabsPrimitive
    className={cx(
      "flex flex-col gap-2 data-[orientation=vertical]:flex-row",
      className
    )}
    {...props}
  />
);

const tabsListVariants = cva(
  "group/tabs-list relative isolate inline-flex w-fit items-center rounded-lg bg-muted p-0.75 text-foreground/60 data-[orientation=vertical]:h-auto data-[orientation=vertical]:flex-col",
  {
    defaultVariants: { size: "default" },
    variants: {
      size: { default: "h-8", sm: "h-7" },
    },
  }
);

const TabsList = ({
  className,
  children,
  size = "default",
  ...props
}: ComponentProps<typeof TabsListPrimitive> &
  VariantProps<typeof tabsListVariants>) => (
  <TabsListPrimitive
    className={cx(tabsListVariants({ size }), className)}
    data-size={size}
    {...props}
  >
    {typeof children === "function" ? (
      children
    ) : (
      <>
        <TabsIndicator />
        {children}
      </>
    )}
  </TabsListPrimitive>
);

const TabsIndicator = ({
  className,
  ...props
}: ComponentProps<typeof TabsIndicatorPrimitive>) => (
  <TabsIndicatorPrimitive
    className={cx(
      "not-data-visible:hidden absolute top-(--active-tab-top) left-(--active-tab-left) -z-10 h-(--active-tab-height) w-(--active-tab-width) rounded-[calc(var(--radius)-3px)] border-b-2 border-foreground bg-background shadow-sm ring-1 ring-foreground/5 transition-[top,left,width,height] duration-200 ease-out data-[activation-direction=none]:transition-none motion-reduce:transition-none dark:bg-input dark:ring-foreground/10",
      className
    )}
    {...props}
  />
);

const TabsTab = ({
  className,
  ...props
}: ComponentProps<typeof TabsTabPrimitive>) => (
  <TabsTabPrimitive
    className={cx(
      "relative before:absolute before:-inset-px before:-z-10 before:hidden before:rounded-[calc(var(--radius)-3px)] before:border-b-2 before:border-foreground before:bg-background before:shadow-sm before:ring-1 before:ring-foreground/5 dark:before:bg-input dark:before:ring-foreground/10 group-has-[>[data-slot=tabs-indicator]:not([data-visible])]/tabs-list:data-selected:before:block inline-flex h-full items-center justify-center gap-1.5 rounded-[calc(var(--radius)-3px)] px-2 py-0.5 text-sm in-data-[size=sm]:text-xs font-medium whitespace-nowrap hover:text-foreground data-selected:text-foreground data-[orientation=vertical]:w-full outline-none transition-colors border border-transparent inset-ring inset-ring-transparent bg-clip-padding focus-visible:inset-ring-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
      className
    )}
    {...props}
  />
);

const TabsTabIcon = ({
  className,
  ...props
}: ComponentProps<typeof TabsTabIconPrimitive>) => (
  <TabsTabIconPrimitive className={cx("", className)} {...props} />
);

const TabsPanel = ({
  className,
  ...props
}: ComponentProps<typeof TabsPanelPrimitive>) => (
  <TabsPanelPrimitive
    className={cx("flex-1 text-sm outline-none", className)}
    {...props}
  />
);

export { Tabs, TabsList, TabsPanel, TabsTab, TabsTabIcon, tabsListVariants };
