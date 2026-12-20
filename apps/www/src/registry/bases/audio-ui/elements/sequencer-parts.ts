/**
 * How each part of the sequencer is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the sequencer's props: the sequencer wears
 * these classes in React, Vue, Svelte and as a custom element, and
 * `registry:build` writes them as plain CSS on the parts for a page without
 * Tailwind. The root carries `data-size`, and `data-labels` when its rows are
 * named beside them, `data-shaded` when a step plays fainter the softer it
 * plays; a step on the beat carries `data-beat`, and a step past a shorter
 * row's end `data-outside`, drawn faint, its velocity bar hidden.
 */
export const sequencerParts = Object.freeze({
  // Labelled rows share one label column, as wide as the longest label.
  sequencer:
    "cn-sequencer flex w-full min-w-0 select-none flex-col gap-1.5 data-disabled:opacity-50 data-labels:grid data-labels:grid-cols-[auto_minmax(0,1fr)] data-labels:gap-x-2 data-labels:gap-y-1.5",
  "sequencer-row":
    "flex items-center in-data-labels:col-span-2 in-data-labels:grid in-data-labels:grid-cols-subgrid",
  "sequencer-row-label": "max-w-24 truncate text-muted-foreground text-xs",
  "sequencer-steps": "flex min-w-0 flex-1 flex-col gap-1",
  "sequencer-cells": "grid auto-cols-fr grid-flow-col gap-1",
  "sequencer-cell":
    "cn-sequencer-cell data-[selected]:ring-2 data-[selected]:ring-ring/60 data-[selected]:not-aria-pressed:bg-ring/20 flex h-9 min-w-0 cursor-pointer touch-none items-center justify-center font-medium text-[9px] tabular-nums outline-none aria-pressed:text-primary-foreground in-data-[size=sm]:h-6 in-data-shaded:aria-pressed:opacity-(--sequencer-cell-level) data-outside:cursor-default data-outside:opacity-25",
  "sequencer-cell[data-beat]": "cn-sequencer-cell-beat",
  "sequencer-velocity":
    "cn-sequencer-velocity group/sequencer-velocity relative h-8 min-w-0 cursor-ns-resize touch-none outline-none in-data-[size=sm]:h-3 data-outside:invisible",
  "sequencer-velocity-fill":
    "cn-sequencer-velocity-fill absolute inset-x-0 bottom-0 h-[calc(var(--sequencer-velocity)*100%)]",
});
