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
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@/components/ui/segmented-control";
import type { Entry } from "@/lab/agent/use-bridge";
import { useLab } from "@/lab/context";

/** Whose changes the journal shows. */
export type Filter = "agent" | "all" | "app" | "person";

const FILTERS: { label: string; value: Filter }[] = [
  { label: "All", value: "all" },
  { label: "Person", value: "person" },
  { label: "Agent", value: "agent" },
  { label: "App", value: "app" },
];

const isFilter = (value: unknown): value is Filter =>
  FILTERS.some((filter) => filter.value === value);

/** Who a change's source stands for: the agent, the app (and the lab), or a person with a mouse, a finger or keys. */
function actor(source: string) {
  if (source === "agent") {
    return "agent";
  }
  return ["app", "lab", "programmatic"].includes(source) ? "app" : "person";
}

function describe({ change, source, text, time }: Entry) {
  return change === undefined
    ? `${time} ${source} ${text}`
    : `${time} ${source} ${change.component} ${change.key}: ${change.previous} → ${change.value} (${change.reason})`;
}

function Row({ entry }: { entry: Entry }) {
  const { change } = entry;
  return (
    <tr className="border-b align-top hover:bg-muted/60">
      <td className="whitespace-nowrap py-1.5 ps-3 pe-3 text-muted-foreground tabular-nums">
        {entry.time}
      </td>
      <td className="py-1 pe-3">
        <span
          className="inline-block whitespace-nowrap rounded-md bg-muted px-1.5 py-0.5 data-[actor=agent]:bg-primary data-[actor=agent]:text-primary-foreground"
          data-actor={actor(entry.source)}
        >
          {entry.source}
        </span>
      </td>
      {change === undefined ? (
        <td className="py-1.5 pe-3 [overflow-wrap:anywhere]" colSpan={3}>
          {entry.text}
        </td>
      ) : (
        <>
          <td className="whitespace-nowrap py-1.5 pe-3">
            {change.component}{" "}
            <span className="text-muted-foreground">{change.key}</span>
          </td>
          <td className="w-full py-1.5 pe-3 [overflow-wrap:anywhere]">
            <span className="text-muted-foreground">{change.previous}</span>
            <span aria-hidden> → </span>
            <span className="sr-only"> became </span>
            <span className="font-semibold">{change.value}</span>
          </td>
          <td className="whitespace-nowrap py-1.5 pe-3 text-muted-foreground">
            {change.reason}
          </td>
        </>
      )}
    </tr>
  );
}

/** Every change to a component, newest first, with who made it: a person, the agent or the app. */
export function Journal({
  filter,
  onFilterChange,
}: {
  filter: Filter;
  onFilterChange: (filter: Filter) => void;
}) {
  const { actions, state } = useLab();
  const { journal } = state;
  const shown = journal.filter(
    (entry) => filter === "all" || actor(entry.source) === filter
  );
  const choose = useCallback(
    (value: unknown) => {
      if (isFilter(value)) {
        onFilterChange(value);
      }
    },
    [onFilterChange]
  );

  return (
    <div className="flex h-full flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <ScrollAreaViewport aria-label="Changes" render={<section />}>
          <ScrollAreaContent>
            {shown.length === 0 ? (
              <p className="p-3 text-muted-foreground text-xs">
                {journal.length === 0
                  ? "No changes yet. Use the component, or run a step."
                  : "Nothing from this source yet."}
              </p>
            ) : (
              <table className="w-full text-start font-mono text-xs">
                <thead className="sr-only">
                  <tr>
                    {["Time", "Source", "Component", "Change", "Reason"].map(
                      (name) => (
                        <th key={name} scope="col">
                          {name}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((entry) => (
                    <Row entry={entry} key={entry.id} />
                  ))}
                </tbody>
              </table>
            )}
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
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-3 py-1.5">
        <SegmentedControl
          aria-label="Show changes from"
          onValueChange={choose}
          value={filter}
        >
          <SegmentedControlIndicator />
          {FILTERS.map((item) => (
            <SegmentedControlItem key={item.value} value={item.value}>
              {item.label}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
        <div className="flex items-center gap-1">
          <CopyButton
            label="Copy the entries shown"
            text={shown.map(describe).join("\n")}
          />
          <Hint label="Empty the journal">
            <Button
              aria-disabled={journal.length === 0 ? "true" : undefined}
              className="aria-disabled:opacity-50"
              onClick={actions.clearJournal}
              variant="ghost"
            >
              Clear
            </Button>
          </Hint>
        </div>
      </div>
    </div>
  );
}
