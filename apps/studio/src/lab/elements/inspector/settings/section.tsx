import type { ReactNode } from "react";
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

/** A section of the settings, with how many of them are on. */
export function Section({
  active,
  children,
  title,
  value,
}: {
  active: number;
  children: ReactNode;
  title: string;
  value: string;
}) {
  return (
    <AccordionItem className="last:border-b" value={value}>
      <AccordionTrigger className="h-8 cursor-pointer items-center gap-2 rounded-none px-3 text-xs hover:bg-muted hover:no-underline focus-visible:ring-inset">
        <span className="flex-1">{title}</span>
        {active > 0 ? (
          <span className="rounded-sm bg-primary px-1 text-primary-foreground tabular-nums">
            {active}
            <span className="sr-only"> active</span>
          </span>
        ) : null}
      </AccordionTrigger>
      <AccordionContent className="flex flex-col gap-2 p-2">
        {children}
      </AccordionContent>
    </AccordionItem>
  );
}
