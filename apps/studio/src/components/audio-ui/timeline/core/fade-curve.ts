import type { FadeShape } from "./clip";

export const FADE_SHAPE_LABELS: Record<FadeShape, string> = {
  fast: "Fast",
  linear: "Linear",
  slow: "Slow",
  smooth: "Smooth",
};

/** The classes of a fade's handle, the waveform's: a flat square at the clip's top corner with the fade's curve drawn in it, dragged for its length, clicked for the next curve. */
export const FADE_HANDLE_CLASS =
  "top-(--clip-fade-top) z-20 size-4 cursor-ew-resize bg-background/90 text-muted-foreground outline-none hover:text-foreground data-dragging:text-foreground has-focus-visible:text-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50 after:absolute after:-inset-0.5 pointer-coarse:after:-inset-2 [&>svg]:size-full";
