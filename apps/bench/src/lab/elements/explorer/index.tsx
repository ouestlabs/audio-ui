import { Link } from "@tanstack/react-router";
import { Brand } from "@/components/brand";
import { ScrollPane } from "@/components/scroll-pane";
import { Sidebar, SidebarHeader } from "@/components/sidebar";
import { Button } from "@/components/ui/button";
import { experiments } from "@/lab/experiments";

/** The left sidebar: every experiment, with the one on the bench marked as the current page. */
export function Explorer({ current }: { current: string }) {
  return (
    <Sidebar data-agent-hidden title="Experiments">
      <SidebarHeader className="px-2">
        <Brand />
      </SidebarHeader>
      <ScrollPane
        contentClassName="flex flex-col gap-1 p-2"
        label="Experiments"
        render={<nav />}
      >
        {experiments.map((item) => (
          <Button
            className="justify-start"
            key={item.id}
            nativeButton={false}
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
      </ScrollPane>
    </Sidebar>
  );
}
