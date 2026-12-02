import { type FadeShape, fadeGain } from "./clip";

/** The shapes a drag on the curve's middle picks from, by how high the curve is there: low is slow, middle is linear, high is fast. */
export const MIDDLE_SHAPES = ["slow", "linear", "fast"] as const;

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

export type ShapeChange = (
  shape: FadeShape,
  details: { source: "keyboard" | "mouse" }
) => void;

/** The classes of the handle on a fade's middle. */
export const FADE_CURVE_CLASS =
  "-translate-x-1/2 -translate-y-1/2 absolute z-20 size-2 cursor-ns-resize touch-none rounded-full border border-ring bg-card opacity-0 outline-none transition-opacity focus-visible:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/50 group-hover/clip:opacity-100 group-data-selected/clip:opacity-100 pointer-coarse:opacity-100 after:absolute after:-inset-1.5";

/** What the handle on a fade's middle shows for a shape: its place, and what it says. */
export function fadeCurveView(edge: "in" | "out", shape: FadeShape) {
  const index = Math.max(0, MIDDLE_SHAPES.indexOf(shape as never));
  const lengthVar = edge === "in" ? "--clip-fade-in" : "--clip-fade-out";
  const side =
    edge === "in"
      ? {
          "inset-inline-start": `calc(var(--clip-unit) * var(${lengthVar}) / 2)`,
        }
      : {
          "inset-inline-end": `calc(var(--clip-unit) * var(${lengthVar}) / 2)`,
        };
  return {
    attrs: {
      "aria-valuemax": "2",
      "aria-valuemin": "0",
      "aria-valuenow": String(index),
      "aria-valuetext": FADE_SHAPE_LABELS[shape],
      class: FADE_CURVE_CLASS,
      "data-edge": edge,
      "data-slot": "timeline-clip-fade-curve",
      role: "slider",
      tabindex: "0",
    },
    index,
    style: {
      ...side,
      top: `calc(var(--clip-fade-top) + (100% - var(--clip-fade-top)) * ${1 - fadeGain(shape, 0.5)})`,
    },
  };
}

/** A press on the handle: a drag up picks a faster fade, down a slower one, by where the pointer is under the header. */
export function fadeCurvePointerDown(
  event: PointerEvent,
  shape: FadeShape,
  onShape: ShapeChange
) {
  if (event.button !== 0) {
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  const handle = event.currentTarget as HTMLElement;
  handle.setPointerCapture(event.pointerId);
  handle.focus({ preventScroll: true });
  const clip = handle.closest<HTMLElement>('[data-slot="timeline-clip"]');
  const header = clip?.querySelector<HTMLElement>(
    '[data-slot="timeline-clip-header"]'
  );
  if (!(clip && header)) {
    return;
  }
  const box = clip.getBoundingClientRect();
  const top = box.top + header.offsetHeight;
  const room = Math.max(1, box.height - header.offsetHeight);
  let last = shape;
  const move = (at: PointerEvent) => {
    const next = shapeAt(1 - (at.clientY - top) / room);
    if (next !== last) {
      last = next;
      onShape(next, { source: "mouse" });
    }
  };
  const end = () => {
    handle.removeEventListener("pointermove", move);
    handle.removeEventListener("pointerup", end);
    handle.removeEventListener("pointercancel", end);
  };
  handle.addEventListener("pointermove", move);
  handle.addEventListener("pointerup", end);
  handle.addEventListener("pointercancel", end);
}

/** A key on the handle: the arrows step the shape, Home and End go to the ends. */
export function fadeCurveKeyDown(
  event: KeyboardEvent,
  shape: FadeShape,
  onShape: ShapeChange
) {
  const index = Math.max(0, MIDDLE_SHAPES.indexOf(shape as never));
  const step =
    { ArrowDown: -1, ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1 }[event.key] ?? 0;
  const jump = { End: 2, Home: 0 }[event.key as "End" | "Home"];
  const to = jump ?? index + step;
  if (to === index || to < 0 || to > 2) {
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  onShape(MIDDLE_SHAPES[to] as FadeShape, { source: "keyboard" });
}
