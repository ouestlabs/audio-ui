export const envelopeParts = Object.freeze({
  "envelope-frame":
    "rounded-xl border border-transparent bg-card ring-1 ring-foreground/10 transition-[color,border-color,box-shadow,opacity] duration-150 ease-out hover:ring-3 hover:ring-ring/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 active:ring-3 active:ring-ring/50 has-focus-visible:border-ring active:border-ring motion-reduce:transition-none data-blocked:animate-[envelope-shake_280ms_linear] motion-reduce:data-blocked:animate-none [&_svg[data-blocked]]:animate-[envelope-shake_280ms_linear] motion-reduce:[&_svg[data-blocked]]:animate-none group/envelope-frame box-border w-full cursor-crosshair touch-none select-none p-3.5 has-data-disabled:pointer-events-none has-data-disabled:opacity-50",
  envelope: "size-full data-disabled:cursor-not-allowed",
  "envelope-graph": "size-full overflow-visible",
  // The curve takes the paint of its svg (the area its fill, the line its stroke): the Vue and Svelte adapters draw it in the current color otherwise.
  "envelope-fill":
    "fill-primary/15 stroke-none [&_polyline]:[fill:inherit] [&_polyline]:[stroke:inherit]",
  "envelope-line":
    "stroke-primary stroke-2 [stroke-linejoin:round] [&_polyline]:[stroke:inherit]",
  "envelope-segment":
    "size-3 rounded-full border border-primary bg-background shadow-xs transition-[box-shadow,opacity] hover:ring-4 hover:ring-ring/30 focus-visible:ring-3 focus-visible:ring-ring/50 data-dragging:ring-4 data-dragging:ring-ring/30 data-flat:hidden motion-reduce:transition-none group/envelope-segment cursor-ns-resize opacity-0 outline-none after:absolute after:-inset-2 pointer-coarse:opacity-100 pointer-coarse:after:-inset-4 group-focus-within/envelope-frame:opacity-100 group-hover/envelope-frame:opacity-100 data-dragging:opacity-100",
  "envelope-segment-value":
    "rounded-full bg-popover px-1.5 py-0.5 font-mono text-[10px] text-popover-foreground shadow-md ring-1 ring-foreground/10 -translate-x-1/2 pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden whitespace-nowrap group-data-dragging/envelope-segment:block",
  "envelope-point":
    "rounded-full border-2 border-primary bg-background shadow-xs data-[selected]:bg-primary transition-[box-shadow] duration-150 ease-out hover:ring-4 hover:ring-ring/30 focus-within:ring-3 focus-within:ring-ring/50 data-dragging:ring-4 data-dragging:ring-ring/30 motion-reduce:transition-none data-blocked:animate-[envelope-shake_280ms_linear] motion-reduce:data-blocked:animate-none group/envelope-point size-4 cursor-grab data-dragging:bg-primary focus-visible:bg-primary touch-none select-none outline-none after:absolute after:-inset-2 pointer-coarse:after:-inset-3.5 active:cursor-grabbing",
  // Near the top the label goes under the point, so it stays inside the page.
  "envelope-point-value":
    "rounded-full bg-popover px-1.5 py-0.5 font-mono text-[10px] text-popover-foreground shadow-md ring-1 ring-foreground/10 -translate-x-1/2 pointer-events-none absolute left-1/2 z-10 hidden whitespace-nowrap group-hover/envelope-point:block group-data-dragging/envelope-point:block group-focus-visible/envelope-point:block not-data-below:bottom-full not-data-below:mb-2 data-below:top-full data-below:mt-2",
});

/** The parts whose look changes with the frame's `data-size`, by size. */
export const envelopeSizes = Object.freeze({
  "envelope-frame": Object.freeze({
    default: "h-48",
    lg: "h-64",
    sm: "h-32",
  }),
});
