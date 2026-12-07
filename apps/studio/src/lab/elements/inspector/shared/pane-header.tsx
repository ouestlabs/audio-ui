import type { ReactNode } from "react";

/** The bar of a pane: what it shows, and its actions. */
export function PaneHeader({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) {
  return (
    <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b px-3">
      <h2 className="truncate font-mono text-muted-foreground text-xs">
        {title}
      </h2>
      <div className="flex shrink-0 gap-1">{children}</div>
    </header>
  );
}
