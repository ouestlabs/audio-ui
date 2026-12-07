import {
  ListBulletsIcon,
  TerminalWindowIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useCallback, useState } from "react";
import { Hint } from "@/components/hint";
import { Button } from "@/components/ui/button";
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
  TabsTabIcon,
} from "@/components/ui/tabs";
import { useLab } from "@/lab/context";
import { type Filter, Journal } from "@/lab/elements/console/journal";
import { Runner } from "@/lab/elements/console/runner";
import { isPanel } from "@/lab/lib/search";

/** The bottom panel: the console, which runs `act()` and `query()`, and the journal of every change. */
export function Console() {
  const { actions, state } = useLab();
  const [filter, setFilter] = useState<Filter>("all");
  const { setView } = actions;
  const choose = useCallback(
    (value: unknown) => {
      if (isPanel(value)) {
        setView({ panel: value });
      }
    },
    [setView]
  );
  return (
    <Tabs
      aria-label="Panel"
      className="h-full gap-0 bg-sidebar text-sidebar-foreground"
      data-agent-hidden
      onValueChange={choose}
      render={<section />}
      value={state.panel}
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b px-3 py-1.5">
        <TabsList aria-label="Panel">
          <TabsTab value="console">
            <TabsTabIcon>
              <TerminalWindowIcon weight="fill" />
            </TabsTabIcon>
            Console
          </TabsTab>
          <TabsTab value="journal">
            <TabsTabIcon>
              <ListBulletsIcon weight="fill" />
            </TabsTabIcon>
            Journal ({state.journal.length})
          </TabsTab>
        </TabsList>
        <Hint label="Close panel" shortcut="mod+j">
          <Button
            aria-label="Close panel"
            onClick={actions.closePanel}
            size="icon"
            variant="ghost"
          >
            <XIcon aria-hidden />
          </Button>
        </Hint>
      </div>
      <TabsPanel
        className="min-h-0 overflow-hidden"
        keepMounted
        value="console"
      >
        <Runner />
      </TabsPanel>
      <TabsPanel className="min-h-0 overflow-hidden" value="journal">
        <Journal filter={filter} onFilterChange={setFilter} />
      </TabsPanel>
    </Tabs>
  );
}
