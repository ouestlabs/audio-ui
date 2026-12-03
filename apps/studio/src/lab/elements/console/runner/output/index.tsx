import { BracketsCurlyIcon, ClockIcon, TrashIcon } from "@phosphor-icons/react";
import { useCallback } from "react";
import { CopyButton } from "@/components/code/copy-button";
import { Hint } from "@/components/hint";
import { Button } from "@/components/ui/button";
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaCorner,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from "@/components/ui/scroll-area";
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
  TabsTabIcon,
} from "@/components/ui/tabs";
import { useRunner } from "@/lab/elements/console/runner/context";
import { History } from "@/lab/elements/console/runner/output/history";
import { RunResult } from "@/lab/elements/console/runner/output/run-result";
import { isOutput } from "@/lab/elements/console/runner/transitions";

/** The right of the console: the run shown, or the past runs. */
export function Output() {
  const { actions, state } = useRunner();
  const { output, running, runs, shown } = state;
  const { clear, setOutput } = actions;
  const choose = useCallback(
    (value: unknown) => {
      if (isOutput(value)) {
        setOutput(value);
      }
    },
    [setOutput]
  );
  return (
    <Tabs
      className="relative h-full gap-0"
      onValueChange={choose}
      value={output}
    >
      <TabsList aria-label="Output" className="m-1 shrink-0">
        <TabsTab value="result">
          <TabsTabIcon>
            <BracketsCurlyIcon weight="fill" />
          </TabsTabIcon>
          Result
        </TabsTab>
        <TabsTab value="history">
          <TabsTabIcon>
            <ClockIcon weight="fill" />
          </TabsTabIcon>
          History ({runs.length})
        </TabsTab>
      </TabsList>
      {output === "result" && shown !== null && !running ? (
        <CopyButton
          className="absolute inset-e-1 top-1"
          iconOnly
          label="Copy the result"
          text={JSON.stringify(shown.result, null, 2)}
        />
      ) : null}
      {output === "history" && runs.length > 0 ? (
        <Hint label="Forget every past run">
          <Button
            aria-label="Clear history"
            className="absolute inset-e-1 top-1"
            onClick={clear}
            size="icon"
            variant="ghost"
          >
            <TrashIcon aria-hidden />
          </Button>
        </Hint>
      ) : null}
      <TabsPanel
        className="flex min-h-0 flex-col not-data-selected:hidden"
        keepMounted
        value="result"
      >
        <RunResult />
      </TabsPanel>
      <TabsPanel className="flex min-h-0 flex-col border-t" value="history">
        <ScrollArea className="min-h-0 flex-1">
          <ScrollAreaViewport aria-label="Runs" render={<section />}>
            <ScrollAreaContent>
              <History />
            </ScrollAreaContent>
          </ScrollAreaViewport>
          <ScrollAreaScrollbar orientation="vertical">
            <ScrollAreaThumb />
          </ScrollAreaScrollbar>
          <ScrollAreaScrollbar orientation="horizontal">
            <ScrollAreaThumb />
          </ScrollAreaScrollbar>
          <ScrollAreaCorner />
        </ScrollArea>
      </TabsPanel>
    </Tabs>
  );
}
