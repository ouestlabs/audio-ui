import { MagnifyingGlassIcon, WarningIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

/** A page that has nothing to show: what went wrong, under the page's title, and where to go from there. */
export function Message({
  children,
  description,
  kind,
  title,
}: {
  children: ReactNode;
  description: string;
  kind: "error" | "not-found";
  title: ReactNode;
}) {
  return (
    <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            {kind === "error" ? (
              <WarningIcon aria-hidden />
            ) : (
              <MagnifyingGlassIcon aria-hidden />
            )}
          </EmptyMedia>
          <EmptyTitle>
            <h1 className="text-balance text-lg outline-none [overflow-wrap:anywhere]">
              {title}
            </h1>
          </EmptyTitle>
          <EmptyDescription>{description}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="flex-row flex-wrap justify-center">
          {children}
        </EmptyContent>
      </Empty>
    </main>
  );
}
