/** The look of the drum machine's bench beyond what its kit is: the classes its React, its Vue and its web views share. */

/** The transport in the bar: what the history's buttons leave of it, the transport folding into its ⋯ what has no room. */
export const TRANSPORT_AREA_CLASS = "min-w-0 flex-1";

/** The column of the pads and the pad's panel, at the bench's left: as wide as three pads a person strikes with a finger each, the longest name clear of its key's letter, scrolled where the bench is too short for both. */
export const PADS_AREA_CLASS =
  "flex w-76 shrink-0 flex-col overflow-y-auto border-e";

/** The pads in their column: square while the bench has room, shorter while the panel under them needs it. */
export const PADS_CLASS = "min-h-32 shrink basis-76 p-3";

/** The pads' grid, three rows filling the room the column leaves them. */
export const PAD_GRID_CLASS = "h-full grid-rows-3";

/** The pad's panel under the pads: its controls in rows of four, a hairline over them, a value written in the muted ink, without the readout's badge. */
export const PAD_PANEL_CLASS =
  "flex shrink-0 flex-wrap justify-around gap-x-1 gap-y-2 border-t px-2 py-2.5 [--audio-readout-ink:var(--muted-foreground)] [--audio-readout:transparent] [&_[data-slot$=-value]]:shadow-none";

/** A group of the pad's panel: its controls among the others', the group named for a screen reader. */
export const PAD_GROUP_CLASS = "contents";

/** A pad's look beyond the Pad's own: as tall as its row, the letter of the computer's key that strikes it at its top right, in the pad's ink, and its edge in the foreground's while it is the pad chosen. */
export const PAD_CLASS =
  "relative aspect-auto after:pointer-events-none after:absolute after:end-2 after:top-2 after:font-mono after:text-[0.625rem] after:opacity-70 after:content-[attr(data-computer-key)] data-chosen:not-data-selected:border-foreground/50";

/** The pattern's grid, beside the pads: what the pads leave of the bench. */
export const GRID_AREA_CLASS = "min-w-0 flex-1 overflow-auto p-3";

/** The pattern's head over the grid: its length, the lengths at hand, its swing and the velocity the computer's keys strike at, on one row while the bench has room. */
export const PATTERN_HEAD_CLASS =
  "flex flex-wrap items-center gap-x-3 gap-y-2 pb-3";

/** A field in the pattern's head, the length, the swing or the keys' velocity, at its width whatever the head's. */
export const FIELD_AREA_CLASS = "w-32 shrink-0";

/** The length's indicator in Vue and on the web, as React's ui draws it (`SegmentedControlIndicator`). */
export const SEGMENT_INDICATOR_CLASS =
  "not-data-visible:hidden absolute top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) -z-10 h-(--segmented-control-indicator-height) w-(--segmented-control-indicator-width) rounded-[calc(var(--radius)-3px)] bg-background shadow-sm inset-ring inset-ring-foreground/50 transition-[top,left,width,height] duration-200 ease-out data-[activation-direction=none]:transition-none motion-reduce:transition-none dark:bg-input";

/** A length in Vue and on the web, as React's ui draws it (`SegmentedControlItem`). */
export const SEGMENT_CLASS =
  "relative before:absolute before:inset-0 before:-z-10 before:hidden before:rounded-[calc(var(--radius)-3px)] before:bg-background before:shadow-sm before:inset-ring before:inset-ring-foreground/50 dark:before:bg-input group-has-[>[data-slot=segmented-control-indicator]:not([data-visible])]/segmented:data-checked:before:block inline-flex h-full group-data-[orientation=vertical]/segmented:h-6.5 group-data-[orientation=vertical]/segmented:group-data-[size=sm]/segmented:h-6 group-data-[orientation=vertical]/segmented:justify-start items-center justify-center gap-1.5 rounded-[calc(var(--radius)-3px)] px-2 text-sm in-data-[size=sm]:text-xs font-medium text-foreground/60 data-checked:text-foreground transition-[color,box-shadow] ease-out motion-reduce:transition-none outline-none hover:text-foreground focus-visible:inset-ring focus-visible:inset-ring-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4";

/** The grid's look beyond the Sequencer's own: its one row of velocities as tall as a step, so an accent reads, and a step being recorded in the recording colour. */
export const GRID_CLASS =
  "[&_[data-slot=sequencer-velocity]]:h-6 [&_[data-recorded]]:bg-destructive/70!";
