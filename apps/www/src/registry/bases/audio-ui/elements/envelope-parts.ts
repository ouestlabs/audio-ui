/**
 * How each part of the envelope is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the envelope's props: the envelope wears these
 * classes in React, Vue, Svelte and as a custom element, and `registry:build`
 * writes them as plain CSS on the parts for a page without Tailwind. The frame
 * around the envelope carries `data-size`; a point's label, `data-below` when
 * it sits under the point.
 */
export const envelopeParts = Object.freeze({
  "envelope-frame":
    "cn-envelope group/envelope-frame box-border w-full cursor-crosshair touch-none select-none p-3.5 has-data-disabled:pointer-events-none has-data-disabled:opacity-50",
  envelope: "size-full data-disabled:cursor-not-allowed",
  "envelope-graph": "size-full overflow-visible",
  // The curve takes the paint of its svg (the area its fill, the line its stroke): the Vue and Svelte adapters draw it in the current color otherwise.
  "envelope-fill":
    "cn-envelope-fill [&_polyline]:[fill:inherit] [&_polyline]:[stroke:inherit]",
  "envelope-line":
    "cn-envelope-path [stroke-linejoin:round] [&_polyline]:[stroke:inherit]",
  "envelope-segment":
    "cn-envelope-curve group/envelope-segment cursor-ns-resize opacity-0 outline-none after:absolute after:-inset-2 pointer-coarse:opacity-100 pointer-coarse:after:-inset-4 group-focus-within/envelope-frame:opacity-100 group-hover/envelope-frame:opacity-100 data-dragging:opacity-100",
  "envelope-segment-value":
    "cn-envelope-point-value -translate-x-1/2 pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden whitespace-nowrap group-data-dragging/envelope-segment:block",
  "envelope-point":
    "cn-envelope-point group/envelope-point size-4 cursor-grab data-dragging:bg-primary focus-visible:bg-primary touch-none select-none outline-none after:absolute after:-inset-2 pointer-coarse:after:-inset-3.5 active:cursor-grabbing",
  // Near the top the label goes under the point, so it stays inside the page.
  "envelope-point-value":
    "cn-envelope-point-value -translate-x-1/2 pointer-events-none absolute left-1/2 z-10 hidden whitespace-nowrap group-hover/envelope-point:block group-data-dragging/envelope-point:block group-focus-visible/envelope-point:block not-data-below:bottom-full not-data-below:mb-2 data-below:top-full data-below:mt-2",
});

/** The parts whose look changes with the frame's `data-size`, by size. */
export const envelopeSizes = Object.freeze({
  "envelope-frame": Object.freeze({
    default: "cn-envelope-size-default",
    lg: "cn-envelope-size-lg",
    sm: "cn-envelope-size-sm",
  }),
});
