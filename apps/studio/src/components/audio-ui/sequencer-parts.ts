export const sequencerParts = Object.freeze({
  // Labelled rows share one label column, as wide as the longest label.
  sequencer:
    "[--sequencer-off:var(--muted)] flex w-full min-w-0 select-none flex-col gap-1.5 data-disabled:opacity-50 data-labels:grid data-labels:grid-cols-[auto_minmax(0,1fr)] data-labels:gap-x-2 data-labels:gap-y-1.5",
  "sequencer-row":
    "flex items-center in-data-labels:col-span-2 in-data-labels:grid in-data-labels:grid-cols-subgrid",
  "sequencer-row-label": "max-w-24 truncate text-muted-foreground text-xs",
  "sequencer-steps": "flex min-w-0 flex-1 flex-col gap-1",
  "sequencer-cells": "grid auto-cols-fr grid-flow-col gap-1",
  "sequencer-cell":
    "rounded-[min(var(--radius-sm),6px)] border bg-muted/60 transition-[background-color,transform] duration-100 ease-out hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95 aria-pressed:border-primary aria-pressed:bg-primary data-current:ring-2 data-current:ring-foreground/40 data-disabled:pointer-events-none motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:border-ring data-[selected]:ring-2 data-[selected]:ring-ring/60 data-[selected]:not-aria-pressed:bg-ring/20 flex h-9 min-w-0 cursor-pointer touch-none items-center justify-center font-medium text-[9px] tabular-nums outline-none aria-pressed:text-primary-foreground in-data-[size=sm]:h-6 in-data-shaded:aria-pressed:opacity-(--sequencer-cell-level) data-outside:cursor-default data-outside:opacity-25",
  "sequencer-cell[data-beat]": "not-aria-pressed:bg-muted",
  "sequencer-velocity":
    "overflow-hidden rounded-[min(var(--radius-sm),6px)] bg-muted/40 focus-within:ring-3 focus-within:ring-ring/50 data-disabled:pointer-events-none group/sequencer-velocity relative h-8 min-w-0 cursor-ns-resize touch-none outline-none in-data-[size=sm]:h-3 data-outside:invisible",
  "sequencer-velocity-fill":
    "bg-primary/30 transition-[background-color] duration-100 ease-out motion-reduce:transition-none group-data-on/sequencer-velocity:bg-primary absolute inset-x-0 bottom-0 h-[calc(var(--sequencer-velocity)*100%)]",
});
