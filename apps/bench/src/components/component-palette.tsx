import { CheckIcon } from "@phosphor-icons/react";
import { CommandItemText } from "@ui-sdk/react/command";
import { DialogShortcut } from "@ui-sdk/react/dialog";
import { formatShortcut } from "@ui-sdk/react/shortcuts";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { experiments } from "@/lab/experiments";
import type { Experiment } from "@/lab/types";
import { keywords } from "@/lib/site/keywords";

const SHORTCUT = "mod+k";

const HINTS = [
  ["↑↓", "Move"],
  ["↵", "Open"],
  ["Esc", "Close"],
];

function inOrder(text: string, query: string) {
  let at = 0;
  for (const letter of query) {
    at = text.indexOf(letter, at) + 1;
    if (at === 0) {
      return false;
    }
  }
  return true;
}

/** How well a component matches what was typed: its name's start, its name, another word for it, then its letters in order. */
function score(item: { keywords?: string[]; label: string }, query: string) {
  const needle = query.trim().toLowerCase();
  if (needle === "") {
    return 1;
  }
  const label = item.label.toLowerCase();
  if (label.startsWith(needle)) {
    return 4;
  }
  if (label.includes(needle)) {
    return 3;
  }
  if (
    item.keywords?.some((word) => word.toLowerCase().startsWith(needle)) ===
    true
  ) {
    return 2;
  }
  return inOrder(label, needle) ? 1 : 0;
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

/** The component on the bench, as a button that opens the list of the others, with `mod+k`. */
export function ComponentPalette({
  experiment,
  onPick,
}: {
  experiment: Experiment | null;
  onPick: (id: string) => Promise<void> | void;
}) {
  const [open, setOpen] = useState(false);
  const run = useCallback(
    async (id: string) => {
      setOpen(false);
      if (id !== experiment?.id) {
        await onPick(id);
      }
    },
    [experiment, onPick]
  );
  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger
        render={<Button className="min-w-0" variant="outline" />}
        shortcut={SHORTCUT}
      >
        {experiment === null ? (
          "Choose a component"
        ) : (
          <>
            <span className="text-muted-foreground max-sm:sr-only">
              Component:
            </span>
            <span className="truncate">{experiment.name}</span>
          </>
        )}
        <DialogShortcut className="ps-2 text-muted-foreground max-sm:hidden">
          <span className="in-data-apple:hidden">
            {formatShortcut(SHORTCUT, false)}
          </span>
          <span className="not-in-data-apple:hidden">
            {formatShortcut(SHORTCUT, true)}
          </span>
        </DialogShortcut>
      </DialogTrigger>
      <DialogContent
        className="top-1/3 translate-y-0 gap-0 overflow-hidden p-1"
        data-agent-hidden
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">Switch component</DialogTitle>
        <Command autoHighlight filter={score} onAction={run}>
          <CommandInput
            aria-label="Search components"
            placeholder="Search a component"
          />
          <CommandList className="my-1 max-h-80">
            <CommandEmpty>No component matches.</CommandEmpty>
            {experiments.map((item) => (
              <CommandItem
                key={item.id}
                keywords={keywords[item.id]}
                value={item.id}
              >
                <CommandItemText className="[&_mark]:bg-transparent [&_mark]:text-foreground [&_mark]:underline [&_mark]:underline-offset-4">
                  {item.name}
                </CommandItemText>
                <span className="ms-auto ps-4 text-muted-foreground text-xs max-sm:hidden">
                  {count(item.controls.length, "setting")} ·{" "}
                  {count(item.examples.length, "example")}
                </span>
                {item.id === experiment?.id ? (
                  <>
                    <CheckIcon aria-hidden className="max-sm:ms-auto" />
                    <span className="sr-only">(shown now)</span>
                  </>
                ) : (
                  <span aria-hidden className="size-4 shrink-0 max-sm:hidden" />
                )}
              </CommandItem>
            ))}
          </CommandList>
          <p
            aria-hidden
            className="flex shrink-0 gap-4 border-t px-1.5 pt-2 pb-1 text-muted-foreground text-xs pointer-coarse:hidden"
          >
            {HINTS.map(([keys, label]) => (
              <span className="flex items-center gap-1.5" key={keys}>
                <Kbd>{keys}</Kbd>
                {label}
              </span>
            ))}
          </p>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
