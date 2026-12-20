export const NOTE_HANDLE =
  "transition-colors hover:bg-foreground/30 motion-reduce:transition-none absolute inset-y-0 w-[min(0.375rem,25%)] cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0";
export const STRETCH_HANDLE =
  "rounded-[min(var(--radius-sm),2px)] opacity-70 transition-opacity hover:opacity-100 motion-reduce:transition-none z-10 w-2 cursor-ew-resize bg-primary data-[edge=end]:translate-x-1/2 data-[edge=start]:-translate-x-1/2";
const SIZED = (part: string) => ({
  [`${part}:where(:not([data-size]),[data-size=default])`]:
    "min-h-[calc(var(--piano-roll-rows)*0.75rem)]",
  [`${part}[data-size=lg]`]: "min-h-[calc(var(--piano-roll-rows)*1rem)]",
  [`${part}[data-size=sm]`]: "min-h-[calc(var(--piano-roll-rows)*0.5rem)]",
});

/**
 * How each part of the piano roll is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the props: the React roll applies these
 * classes, and `registry:build` writes them as plain CSS on the parts for
 * every other framework, where the parts are composed as here and laid out by
 * their author. The keys and the grid carry `data-size`; a key's label,
 * `data-octave` on a C, which names its octave.
 */
export const pianoRollParts = Object.freeze({
  "piano-roll":
    "rounded-xl border bg-background group/piano-roll flex min-h-0 w-full min-w-0 flex-col overflow-hidden [--piano-roll-keys-width:3.5rem] data-disabled:opacity-50",
  "piano-roll-keys": "bg-background flex-1 touch-none select-none",
  ...SIZED("piano-roll-keys"),
  "piano-roll-keys piano-key":
    "border-border/60 border-b bg-background text-muted-foreground transition-colors duration-100 ease-out last:border-b-0 hover:bg-muted focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset motion-reduce:transition-none data-[color=black]:bg-foreground/85 data-[color=black]:text-background data-[color=black]:not-data-[selected]:hover:bg-foreground/70 data-[selected]:data-[color]:bg-primary data-[selected]:data-[color]:text-primary-foreground inset-x-0 flex cursor-pointer items-center justify-end pe-1.5 text-[10px] outline-none",
  // Only C names its row, where octaves are counted from; folded, every row does.
  "piano-roll-keys piano-label": "hidden group-data-folded/piano-roll:inline",
  "piano-roll-keys piano-label[data-octave]": "inline",
  "piano-roll-grid":
    "focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2 flex-1 touch-none select-none outline-none data-[mode=draw]:cursor-cell",
  ...SIZED("piano-roll-grid"),
  "piano-roll-row":
    "data-[color=black]:bg-foreground/13 data-folded:border-t data-folded:border-foreground/25 data-octave:border-t data-octave:border-foreground/25 data-[selected]:bg-primary/10 data-out-of-scale:bg-foreground/13 data-in-scale:data-[color=black]:bg-transparent data-scale-root:bg-linear-to-r data-scale-root:from-primary/8 data-scale-root:to-primary/8 data-scale-root:shadow-[inset_3px_0_0_var(--primary)] data-in-scale:data-scale-root:border-t data-in-scale:data-scale-root:border-primary/60",
  "piano-roll-note":
    "rounded-[min(var(--radius-sm),3px)] transition-[border-color,background-color] duration-100 ease-out focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:pointer-events-none motion-reduce:transition-none cursor-grab touch-none select-none border border-primary bg-[color-mix(in_oklab,var(--primary)_calc(30%_+_var(--piano-roll-velocity)_*_60%),transparent)] opacity-[calc(0.4+var(--piano-roll-chance)*0.6)] outline-none active:cursor-grabbing data-muted:border-muted-foreground data-muted:bg-muted data-[selected]:border-foreground data-[selected]:bg-primary data-[selected]:ring-1 data-[selected]:ring-foreground data-muted:data-[selected]:bg-muted-foreground/40",
  "piano-roll-note-start": NOTE_HANDLE,
  "piano-roll-note-end": NOTE_HANDLE,
  "piano-roll-marquee": "border border-primary bg-primary/15 z-10",
  "piano-roll-selection-span": "bg-primary/10",
  "piano-roll-velocity-resize-handle":
    "absolute inset-x-0 -top-1 z-10 h-2 cursor-ns-resize outline-none transition-colors hover:bg-primary/30 focus-visible:bg-ring/50 data-resizing:bg-primary/30",
  "piano-roll-velocity-scale":
    "relative my-1.5 flex-1 text-[10px] text-muted-foreground tabular-nums leading-none",
  "piano-roll-velocity-scale-mark":
    "absolute end-1.5 flex translate-y-1/2 items-center gap-1",
  "piano-roll-velocity-scale-tick": "h-px w-1 bg-muted-foreground",
  "piano-roll-velocity-lane":
    "bg-background touch-none select-none data-[mode=draw]:cursor-crosshair",
  "piano-roll-velocity":
    "rounded-t-[min(var(--radius-sm),2px)] bg-primary opacity-60 transition-opacity duration-150 ease-out hover:opacity-100 has-focus-visible:opacity-100 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 data-[selected]:opacity-100 group-data-has-selection/piano-roll:not-data-[selected]:opacity-25 data-muted:bg-muted-foreground motion-reduce:transition-none w-1.5 cursor-ns-resize after:absolute after:-inset-x-1 after:inset-y-0 group-data-[mode=draw]/piano-roll:cursor-crosshair",
  "piano-roll-stretch-start": STRETCH_HANDLE,
  "piano-roll-stretch-end": STRETCH_HANDLE,
});

/** How the roll lays out what it holds: the viewport that scrolls it, the strips that line it up on the keys' column, the lanes stuck under the grid, and the lines on a lane. */
export const pianoRollLayout = Object.freeze({
  /** A lane's lines, under its rows, on a layer the lane stretches through a zoom as it does its notes. */
  lines: "pointer-events-none absolute inset-0 -z-10 origin-top-left",
  lanes: "sticky bottom-0 z-30 mt-auto flex min-w-full flex-col",
  /** The keys' column of a strip, stuck to the left edge as the roll scrolls. */
  lead: "sticky left-0 z-20 flex w-(--piano-roll-keys-width) shrink-0 flex-col border-e bg-background",
  /** The lanes' column of a strip, beside the keys'. */
  side: "flex flex-1 flex-col",
  strip: "flex min-w-full",
  "strip-bottom": "sticky bottom-0 z-30 mt-auto",
  "strip-top": "sticky top-0 z-30",
  viewport:
    "relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain scrollbar-none [&::-webkit-scrollbar]:hidden",
  /** As wide as the lanes, so the sticky keys stay put however far the viewport scrolls. */
  wide: "flex min-h-full w-max min-w-full shrink-0 grow flex-col",
});

/** The classes of the keys' and the grid's size, by the size the React roll's `size` gives. */
export const pianoRollSizes = Object.freeze({
  default: "min-h-[calc(var(--piano-roll-rows)*0.75rem)]",
  lg: "min-h-[calc(var(--piano-roll-rows)*1rem)]",
  sm: "min-h-[calc(var(--piano-roll-rows)*0.5rem)]",
});
