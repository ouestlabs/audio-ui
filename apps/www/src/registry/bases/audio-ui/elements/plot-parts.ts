/**
 * How each part of the plot is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the plot's props: the React plot applies these
 * classes, and `registry:build` writes them as plain CSS on the parts for
 * every other framework. A curve or a trace given `fillTo` carries
 * `data-fill`, an area; a mark its `data-axis`; a line of the cursor its
 * `data-orientation`.
 */
export const plotParts = Object.freeze({
  plot: "cn-plot relative h-48 w-full touch-none select-none data-disabled:opacity-50",
  "plot-graph":
    "cn-plot-graph absolute inset-0 overflow-hidden! rounded-[inherit]",
  // The lines at the edges (0 dB, the dry sound) follow the rounded corners of the frame. A halo in the surface colour keeps a label readable over the curve without hiding any of it.
  "plot-grid":
    "cn-plot-grid rounded-[inherit] text-[10px] text-muted-foreground tabular-nums leading-none [&>svg]:overflow-hidden! [&>svg]:rounded-[inherit] [&_[data-part=line]]:stroke-border [&_[data-part=line][data-zero]]:stroke-foreground/30 [&_[data-part=label]]:z-1 [&_[data-part=label]]:px-0.5 [&_[data-part=label]]:[text-shadow:0_0_2px_var(--card),0_0_2px_var(--card),0_0_4px_var(--card)] [&_[data-part=label][data-axis=x]]:-translate-x-1/2 [&_[data-part=label][data-axis=x]]:bottom-1.5 [&_[data-part=label][data-axis=y]]:-translate-y-1/2 [&_[data-part=label][data-axis=y]]:left-2",
  "plot-curve":
    "cn-plot-curve fill-none [stroke-linecap:round] [stroke-linejoin:round]",
  "plot-curve[data-fill]": "cn-plot-area stroke-none",
  "plot-trace":
    "cn-plot-trace fill-none [stroke-linecap:round] [stroke-linejoin:round]",
  "plot-trace[data-fill]": "cn-plot-trace-area stroke-none",
  "plot-dot": "cn-plot-dot size-2.5 rounded-full",
  "plot-line": "cn-plot-line",
  "plot-band": "cn-plot-band",
  "plot-mark":
    "cn-plot-mark text-[10px] tabular-nums leading-none data-[axis=x]:bottom-1.5 data-[axis=y]:left-2 data-[axis=x]:-translate-x-1/2 data-[axis=y]:-translate-y-1/2",
  "plot-handle":
    "cn-plot-handle size-4 cursor-grab outline-none after:absolute after:-inset-2 pointer-coarse:after:-inset-3.5 data-dragging:cursor-grabbing data-disabled:pointer-events-none",
  "plot-cursor": "group/plot-cursor",
  "plot-cursor-line":
    "cn-plot-cursor-line absolute opacity-0 data-[orientation=horizontal]:inset-x-0 data-[orientation=vertical]:inset-y-0 data-[orientation=horizontal]:top-(--plot-cursor-y) data-[orientation=vertical]:left-(--plot-cursor-x) data-[orientation=horizontal]:h-px data-[orientation=vertical]:w-px group-data-[selected]/plot-cursor:opacity-100",
  "plot-cursor-readout":
    "cn-plot-cursor-readout top-1.5! right-2 left-auto! tabular-nums opacity-0 group-data-[selected]/plot-cursor:opacity-100",
});

const { "plot-curve": curve, "plot-trace": trace, ...rest } = plotParts;

/** The same classes, for `dress`: an area wears its own classes in place of a line's, as the React plot draws it. */
export const plotDress = Object.freeze({
  ...rest,
  "plot-curve:not([data-fill])": curve,
  "plot-trace:not([data-fill])": trace,
});
