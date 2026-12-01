import { CheckIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { formatShortcut } from "@ui-sdk/react/shortcuts";
import { useCallback, useState } from "react";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandItemText,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogShortcut,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
      <DialogTrigger shortcut={SHORTCUT}>
        {experiment === null ? (
          "Choose a component"
        ) : (
          <>
            <span className="text-muted-foreground max-sm:sr-only">
              Component:
            </span>
            {experiment.name}
          </>
        )}
        <DialogShortcut className="ps-2 max-sm:hidden">
          <span className="in-data-apple:hidden">
            {formatShortcut(SHORTCUT, false)}
          </span>
          <span className="not-in-data-apple:hidden">
            {formatShortcut(SHORTCUT, true)}
          </span>
        </DialogShortcut>
      </DialogTrigger>
      <DialogBackdrop />
      <DialogContent
        className="grid-rows-[minmax(0,1fr)] gap-0 overflow-hidden p-1"
        data-agent-hidden
      >
        <DialogTitle className="sr-only">Switch component</DialogTitle>
        <Command
          autoHighlight
          className="min-h-0 shadow-none ring-0"
          filter={score}
          onAction={run}
        >
          <div className="relative shrink-0">
            <MagnifyingGlassIcon
              aria-hidden
              className="pointer-events-none absolute inset-s-2.5 top-1/2 size-4 -translate-y-1/2 text-foreground/60"
            />
            <CommandInput
              aria-label="Search components"
              className="ps-8"
              placeholder="Search a component"
            />
          </div>
          <CommandEmpty>No component matches.</CommandEmpty>
          <CommandList className="scroll-fade-y my-1 max-h-80 min-h-0 flex-1 pb-1 scrollbar-none">
            {experiments.map((item) => (
              <CommandItem
                key={item.id}
                keywords={keywords[item.id]}
                value={item.id}
              >
                <CommandItemText className="[&_mark]:bg-transparent [&_mark]:text-foreground [&_mark]:underline [&_mark]:underline-offset-4">
                  {item.name}
                </CommandItemText>
                <span className="ms-auto ps-4 text-foreground/60 text-xs max-sm:hidden">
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
            className="flex shrink-0 gap-4 border-t px-1.5 pt-2 pb-1 text-foreground/60 text-xs pointer-coarse:hidden"
          >
            {HINTS.map(([keys, label]) => (
              <span className="flex items-center gap-1.5" key={keys}>
                <kbd className="font-mono text-foreground">{keys}</kbd>
                {label}
              </span>
            ))}
          </p>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
