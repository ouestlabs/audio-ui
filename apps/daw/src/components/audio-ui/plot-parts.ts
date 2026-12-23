export const plotParts = Object.freeze({
  plot: "rounded-none border bg-card relative h-48 w-full touch-none select-none data-disabled:opacity-50",
  "plot-graph":
    "text-primary absolute inset-0 overflow-hidden! rounded-[inherit]",
  // The lines at the edges (0 dB, the dry sound) follow the rounded corners of the frame. A halo in the surface colour keeps a label readable over the curve without hiding any of it.
  "plot-grid":
    "text-muted-foreground rounded-[inherit] text-[10px] text-muted-foreground tabular-nums leading-none [&>svg]:overflow-hidden! [&>svg]:rounded-[inherit] [&_[data-part=line]]:stroke-border [&_[data-part=line][data-zero]]:stroke-foreground/30 [&_[data-part=label]]:z-1 [&_[data-part=label]]:px-0.5 [&_[data-part=label]]:[text-shadow:0_0_2px_var(--card),0_0_2px_var(--card),0_0_4px_var(--card)] [&_[data-part=label][data-axis=x]]:-translate-x-1/2 [&_[data-part=label][data-axis=x]]:bottom-1.5 [&_[data-part=label][data-axis=y]]:-translate-y-1/2 [&_[data-part=label][data-axis=y]]:left-2",
  "plot-curve":
    "stroke-primary stroke-[1.5px] fill-none [stroke-linecap:round] [stroke-linejoin:round]",
  "plot-curve[data-fill]": "fill-primary/15 stroke-none",
  "plot-trace":
    "stroke-primary/40 stroke-1 fill-none [stroke-linecap:round] [stroke-linejoin:round]",
  "plot-trace[data-fill]": "fill-primary/10 stroke-none",
  "plot-dot": "rounded-none bg-primary ring-4 ring-primary/25 size-2.5 rounded-full",
  "plot-line": "stroke-border",
  "plot-band": "fill-foreground/5",
  "plot-mark":
    "bg-card/80 px-0.5 text-muted-foreground text-[10px] tabular-nums leading-none data-[axis=x]:bottom-1.5 data-[axis=y]:left-2 data-[axis=x]:-translate-x-1/2 data-[axis=y]:-translate-y-1/2",
  "plot-handle":
    "rounded-none border-2 border-primary bg-background shadow-xs data-[selected]:bg-primary transition-[box-shadow] duration-150 ease-out hover:ring-4 hover:ring-ring/30 focus-within:ring-3 focus-within:ring-ring/50 data-dragging:ring-4 data-dragging:ring-ring/30 motion-reduce:transition-none size-4 cursor-grab outline-none after:absolute after:-inset-2 pointer-coarse:after:-inset-3.5 data-dragging:cursor-grabbing data-disabled:pointer-events-none",
  "plot-cursor": "group/plot-cursor",
  "plot-cursor-line":
    "bg-foreground/25 absolute opacity-0 data-[orientation=horizontal]:inset-x-0 data-[orientation=vertical]:inset-y-0 data-[orientation=horizontal]:top-(--plot-cursor-y) data-[orientation=vertical]:left-(--plot-cursor-x) data-[orientation=horizontal]:h-px data-[orientation=vertical]:w-px group-data-[selected]/plot-cursor:opacity-100",
  "plot-cursor-readout":
    "rounded-sm bg-card/80 px-1 font-mono text-[10px] text-muted-foreground top-1.5! right-2 left-auto! tabular-nums opacity-0 group-data-[selected]/plot-cursor:opacity-100",
});

const { "plot-curve": curve, "plot-trace": trace, ...rest } = plotParts;

/** The same classes, for `dress`: an area wears its own classes in place of a line's, as the React plot draws it. */
export const plotDress = Object.freeze({
  ...rest,
  "plot-curve:not([data-fill])": curve,
  "plot-trace:not([data-fill])": trace,
});