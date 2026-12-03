import { type FadeShape, fadeGain } from "./clip";

/** The shapes a drag on the curve's middle picks from, by how high the curve is there: low is slow, middle is linear, high is fast. */
export const MIDDLE_SHAPES: readonly FadeShape[] = ["slow", "linear", "fast"];

export const FADE_SHAPE_LABELS: Record<FadeShape, string> = {
  fast: "Fast",
  linear: "Linear",
  slow: "Slow",
  smooth: "Smooth",
};

/** The shape whose curve is nearest `gain` at its middle. */
export function shapeAt(gain: number): FadeShape {
  let nearest: FadeShape = "linear";
  let gap = Number.POSITIVE_INFINITY;
  for (const shape of MIDDLE_SHAPES) {
    const distance = Math.abs(fadeGain(shape, 0.5) - gain);
    if (distance < gap) {
      gap = distance;
      nearest = shape;
    }
  }
  return nearest;
}

/** The index of `shape` among the shapes a drag on the curve picks from. */
export const shapeIndex = (shape: FadeShape = "linear") =>
  Math.max(0, MIDDLE_SHAPES.indexOf(shape));

/** The classes of a fade's handle, the waveform's: a flat square at the clip's top corner with the fade's curve drawn in it, dragged for its length, clicked for the next curve. */
export const FADE_HANDLE_CLASS =
  "top-(--clip-fade-top) z-20 size-4 cursor-ew-resize bg-background/90 text-muted-foreground outline-none hover:text-foreground data-dragging:text-foreground has-focus-visible:text-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50 after:absolute after:-inset-0.5 pointer-coarse:after:-inset-2 [&>svg]:size-full";

/** The classes of the handle on a fade's middle. */
export const FADE_CURVE_CLASS =
  "-translate-x-1/2 -translate-y-1/2 absolute z-20 size-2 cursor-ns-resize touch-none rounded-full border border-ring bg-card opacity-0 outline-none transition-opacity focus-visible:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/50 group-hover/clip:opacity-100 group-data-selected/clip:opacity-100 pointer-coarse:opacity-100 after:absolute after:-inset-1.5";
