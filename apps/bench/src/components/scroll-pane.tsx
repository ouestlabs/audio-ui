import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaCorner,
  ScrollAreaViewport,
} from "@ui-sdk/react/scroll-area";
import type { ReactElement, ReactNode } from "react";
import { ScrollBar } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

/**
 * A scrolling region with a name: its viewport takes focus when it scrolls,
 * so it says what it holds, and it can be a landmark, like a `<nav>`.
 * `ScrollArea` from the ui components keeps its viewport to itself.
 */
export function ScrollPane({
  children,
  className,
  content,
  contentClassName,
  horizontal = false,
  label,
  render,
}: {
  children: ReactNode;
  className?: string;
  /** The element that holds the children, like a `<pre>`. */
  content?: ReactElement;
  contentClassName?: string;
  /** Also scrolls sideways, with its own bar. */
  horizontal?: boolean;
  label?: string;
  /** The viewport's element, like a `<nav>` or a `<section>`. */
  render?: ReactElement;
}) {
  return (
    <ScrollArea className={cn("relative min-h-0 flex-1", className)}>
      <ScrollAreaViewport
        aria-label={label}
        className="size-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
        render={render}
      >
        <ScrollAreaContent className={contentClassName} render={content}>
          {children}
        </ScrollAreaContent>
      </ScrollAreaViewport>
      <ScrollBar />
      {horizontal ? <ScrollBar orientation="horizontal" /> : null}
      <ScrollAreaCorner />
    </ScrollArea>
  );
}
