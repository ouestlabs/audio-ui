import type { ReactNode } from "react";

/** A page that has nothing to show: its title, what went wrong, and where to go from there. */
export function Message({
  children,
  description,
  title,
}: {
  children: ReactNode;
  description: string;
  title: ReactNode;
}) {
  return (
    <main className="flex min-h-0 flex-1 flex-col justify-end overflow-y-auto">
      <div className="flex shrink-0 flex-col gap-6 border-t px-6 py-8 lg:px-12 lg:py-12">
        <div className="flex flex-col gap-3">
          <h1 className="text-balance font-heading font-medium text-2xl leading-[1.2] tracking-[-0.02em] outline-none [overflow-wrap:anywhere] lg:text-3xl">
            {title}
          </h1>
          <p className="max-w-prose text-pretty text-muted-foreground text-sm">
            {description}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">{children}</div>
      </div>
    </main>
  );
}
