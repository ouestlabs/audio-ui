export const xypadParts = Object.freeze({
  xypad:
    "data-disabled:cursor-not-allowed data-fill:flex data-fill:min-h-0 data-fill:grow data-fill:flex-col",
  // Filling, it takes the room it is given, down to a strip, rather than a size's height.
  "xypad-control":
    "rounded-xl border border-transparent bg-card ring-1 ring-foreground/10 transition-[color,border-color,box-shadow,opacity] duration-150 ease-out hover:ring-3 hover:ring-ring/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 active:ring-3 active:ring-ring/50 has-focus-visible:border-ring active:border-ring motion-reduce:transition-none relative block w-full cursor-crosshair touch-none select-none overflow-hidden data-disabled:pointer-events-none data-disabled:opacity-50 in-data-fill:min-h-16 in-data-fill:grow in-data-fill:basis-0",
  "xypad-grid": "pointer-events-none absolute inset-0",
  "xypad-grid-line":
    "bg-border opacity-30 absolute data-[orientation=horizontal]:inset-x-0 data-[orientation=vertical]:inset-y-0 data-[orientation=horizontal]:h-px data-[orientation=vertical]:w-px",
  "xypad-crosshair":
    "bg-primary opacity-50 pointer-events-none absolute data-[orientation=horizontal]:inset-x-0 data-[orientation=vertical]:inset-y-0 data-[orientation=vertical]:left-(--xy-pad-x) data-[orientation=horizontal]:top-(--xy-pad-y) data-[orientation=horizontal]:h-px data-[orientation=vertical]:w-px",
  "xypad-thumb": "pointer-events-none absolute size-5 outline-none",
  "xypad-cursor-glow":
    "rounded-full bg-primary opacity-20 blur-sm absolute inset-0 transition-opacity duration-200 motion-reduce:transition-none",
  "xypad-cursor-dot":
    "rounded-[min(var(--radius-md),4px)] bg-primary shadow-sm absolute inset-1",
  "xypad-cursor-highlight":
    "rounded-full bg-primary-foreground opacity-30 absolute inset-2",
  "xypad-value":
    "rounded-[min(var(--radius-md),10px)] bg-background/90 px-2 py-1 font-mono text-muted-foreground text-xs ring-1 ring-foreground/10 backdrop-blur-md absolute top-2.5 right-2.5 z-10",
});

/** The parts whose look changes with the pad's `data-size`, by size. */
export const xypadSizes = Object.freeze({
  "xypad-control": Object.freeze({
    default: "h-48",
    lg: "h-64",
    sm: "h-40",
    xl: "h-96",
  }),
});
