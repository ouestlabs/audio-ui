import { Link } from "@tanstack/react-router";
import { Brand } from "@/components/brand";
import { Sidebar, SidebarHeader } from "@/components/sidebar";
import { Button } from "@/components/ui/button";
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaViewport,
} from "@/components/ui/scroll-area";
import { AudioJsMark } from "@/lab/brand/audiojs-mark";
import { experiments } from "@/lab/experiments";

/** The left sidebar: every experiment, with the one on the bench marked as the current page. */
export function Explorer({ current }: { current: string }) {
  return (
    <Sidebar data-agent-hidden title="Experiments">
      <SidebarHeader className="px-2">
        <Brand />
      </SidebarHeader>
      <ScrollArea className="min-h-0 flex-1">
        <ScrollAreaViewport
          aria-label="Experiments"
          className="scroll-fade-y scrollbar-none"
          render={<nav />}
        >
          <ScrollAreaContent className="flex flex-col gap-1 p-3">
            {experiments.map((item) => (
              <Button
                className="justify-start"
                key={item.id}
                render={
                  <Link
                    aria-current={item.id === current ? "page" : undefined}
                    params={{ component: item.id }}
                    to="/lab/$component"
                  />
                }
                variant={item.id === current ? "secondary" : "ghost"}
              >
                {item.name}
              </Button>
            ))}
          </ScrollAreaContent>
        </ScrollAreaViewport>
      </ScrollArea>
      <div className="flex items-center gap-2 border-t px-5 py-3 text-muted-foreground text-xs">
        Built on
        <AudioJsMark />
      </div>
    </Sidebar>
  );
}
