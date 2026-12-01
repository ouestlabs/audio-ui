import { Button as ButtonPrimitive } from "@ui-sdk/react/button";
import {
  ScrollAreaContent as ScrollAreaContentPrimitive,
  ScrollAreaCorner as ScrollAreaCornerPrimitive,
  ScrollArea as ScrollAreaPrimitive,
  ScrollAreaScrollbar as ScrollAreaScrollbarPrimitive,
  ScrollAreaScrollToEnd as ScrollAreaScrollToEndPrimitive,
  ScrollAreaThumb as ScrollAreaThumbPrimitive,
  ScrollAreaViewport as ScrollAreaViewportPrimitive,
} from "@ui-sdk/react/scroll-area";
import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

const ScrollArea = ({
  className,
  ...props
}: ComponentProps<typeof ScrollAreaPrimitive>) => (
  <ScrollAreaPrimitive
    className={cx("relative overflow-hidden", className)}
    {...props}
  />
);

const ScrollAreaViewport = ({
  className,
  ...props
}: ComponentProps<typeof ScrollAreaViewportPrimitive>) => (
  <ScrollAreaViewportPrimitive
    className={cx(
      "relative size-full rounded-[inherit] outline-none focus-visible:inset-ring focus-visible:inset-ring-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50",
      className
    )}
    {...props}
  />
);

const ScrollAreaContent = ({
  className,
  ...props
}: ComponentProps<typeof ScrollAreaContentPrimitive>) => (
  <ScrollAreaContentPrimitive className={cx("", className)} {...props} />
);

const ScrollAreaScrollbar = ({
  className,
  ...props
}: ComponentProps<typeof ScrollAreaScrollbarPrimitive>) => (
  <ScrollAreaScrollbarPrimitive
    className={cx(
      "flex touch-none p-px opacity-0 transition-opacity select-none data-visible:opacity-100 data-[orientation=horizontal]:h-2.5 data-[orientation=horizontal]:flex-col data-[orientation=vertical]:w-2.5",
      className
    )}
    {...props}
  />
);

const ScrollAreaThumb = ({
  className,
  ...props
}: ComponentProps<typeof ScrollAreaThumbPrimitive>) => (
  <ScrollAreaThumbPrimitive
    className={cx("relative flex-1 rounded-full bg-foreground/45", className)}
    {...props}
  />
);

const ScrollAreaCorner = ({
  className,
  ...props
}: ComponentProps<typeof ScrollAreaCornerPrimitive>) => (
  <ScrollAreaCornerPrimitive className={cx("", className)} {...props} />
);

// Left alone, an agent can't press a `ScrollAreaScrollToEnd`: vercel-labs/ui#1655.
const ScrollAreaScrollToEnd = ({
  className,
  ...props
}: ComponentProps<typeof ScrollAreaScrollToEndPrimitive>) => (
  <ButtonPrimitive
    render={
      <ScrollAreaScrollToEndPrimitive
        className={cx(
          "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-transparent inset-ring bg-clip-padding inset-ring-border bg-background px-2.5 text-sm font-medium transition-[color,background-color,box-shadow] ease-out select-none motion-reduce:transition-none hover:bg-muted aria-expanded:bg-muted dark:inset-ring-input dark:focus-visible:inset-ring-foreground/50 outline-none focus-visible:inset-ring focus-visible:inset-ring-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
          className
        )}
        {...props}
      />
    }
  />
);

export { createScrollAreaController } from "@ui-sdk/react/scroll-area";

export {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaCorner,
  ScrollAreaScrollbar,
  ScrollAreaScrollToEnd,
  ScrollAreaThumb,
  ScrollAreaViewport,
};
