import type { ReactNode } from "react";
import { CopyButton } from "@/components/code/copy-button";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const FLAG = "chrome://flags/#enable-webmcp-testing";

const TOOLS = [
  { description: "Lists the components on the page.", name: "snapshot" },
  { description: "Finds components and reads them.", name: "query" },
  { description: "Runs steps on them.", name: "act" },
];

function Badge({
  active = false,
  children,
  className,
  description,
  title,
}: {
  active?: boolean;
  children: ReactNode;
  className: string;
  description: string;
  title: string;
}) {
  return (
    <Popover openOnHover>
      <PopoverTrigger
        render={
          <Button
            className={cn(
              "hidden h-8 items-center gap-2 px-2.5 font-normal text-xs",
              className
            )}
            variant="secondary"
          />
        }
      >
        <span
          aria-hidden
          className="size-1.5 rounded-full bg-current text-destructive data-active:text-success"
          data-active={active ? "" : undefined}
        />
        {active ? "WebMCP" : "No WebMCP"}
      </PopoverTrigger>
      <PopoverContent className="w-100 gap-3 p-3" data-agent-hidden>
        <PopoverTitle>{title}</PopoverTitle>
        <PopoverDescription className="text-xs">
          {description}
        </PopoverDescription>
        {children}
      </PopoverContent>
    </Popover>
  );
}

/**
 * Whether the browser hands the page's tools to an agent (WebMCP), and how
 * to turn it on when it doesn't. Before the page is hydrated, `active` is
 * `null`: both badges render, and the page's `data-webmcp` shows the right one.
 */
export function WebMcpBadge({ active }: { active: boolean | null }) {
  return (
    <>
      {active === false ? null : (
        <Badge
          active
          className={
            active === null
              ? "@min-[38rem]/header:in-data-webmcp:flex"
              : "@min-[38rem]/header:flex"
          }
          description="This browser can give the page's tools to an agent."
          title="WebMCP is on"
        >
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-xs">
            {TOOLS.map((tool) => (
              <div className="contents" key={tool.name}>
                <dt>
                  <code>{tool.name}</code>
                </dt>
                <dd className="text-muted-foreground">{tool.description}</dd>
              </div>
            ))}
          </dl>
          <p className="text-muted-foreground text-xs">
            “Agent steps” in the settings allows each step, asks you first or
            refuses it.
          </p>
        </Badge>
      )}
      {active === true ? null : (
        <Badge
          className={
            active === null
              ? "@min-[38rem]/header:not-in-data-webmcp:flex"
              : "@min-[38rem]/header:flex"
          }
          description="This browser can't give the page's tools to an agent. Chrome can, behind a flag."
          title="Turn on WebMCP"
        >
          <ol className="flex list-decimal flex-col gap-2 ps-5 text-xs">
            <li>
              Open this address in Chrome:
              <span className="mt-1 flex items-center justify-between gap-1 rounded-md bg-muted ps-2">
                <code className="min-w-0 [overflow-wrap:anywhere]">{FLAG}</code>
                <CopyButton
                  className="shrink-0"
                  iconOnly
                  label="Copy the address"
                  text={FLAG}
                />
              </span>
            </li>
            <li>Set “WebMCP for testing” to Enabled.</li>
            <li>Relaunch Chrome and come back to this page.</li>
          </ol>
        </Badge>
      )}
    </>
  );
}
