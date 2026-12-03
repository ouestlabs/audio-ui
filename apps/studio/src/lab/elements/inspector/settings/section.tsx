import type { ReactNode } from "react";
import {
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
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
      <AccordionHeader>
        <AccordionTrigger className="cursor-pointer" variant="section">
          <span className="flex-1">{title}</span>
          {active > 0 ? (
            <span className="rounded-sm bg-primary px-1 text-primary-foreground tabular-nums">
              {active}
              <span className="sr-only"> active</span>
            </span>
          ) : null}
        </AccordionTrigger>
      </AccordionHeader>
      <AccordionPanel className="mx-0 *:flex *:flex-col *:gap-2 *:p-2">
        {children}
      </AccordionPanel>
    </AccordionItem>
  );
}
