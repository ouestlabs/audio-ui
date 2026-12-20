import {
  ListBulletsIcon,
  TerminalWindowIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useCallback, useState } from "react";
import { Hint } from "@/components/hint";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
          <TabsTrigger value="console">
            <TerminalWindowIcon aria-hidden weight="fill" />
            Console
          </TabsTrigger>
          <TabsTrigger value="journal">
            <ListBulletsIcon aria-hidden weight="fill" />
            Journal ({state.journal.length})
          </TabsTrigger>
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
      <TabsContent
        className="min-h-0 overflow-hidden"
        keepMounted
        value="console"
      >
        <Runner />
      </TabsContent>
      <TabsContent className="min-h-0 overflow-hidden" value="journal">
        <Journal filter={filter} onFilterChange={setFilter} />
      </TabsContent>
    </Tabs>
  );
}
