/**
 * How each part of the XY pad is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the pad's props: the pad wears these classes in
 * React, Vue, Svelte and as a custom element, and `registry:build` writes them
 * as plain CSS on the parts for a page without Tailwind. The root carries
 * `data-size` and, when it fills a column, `data-fill`; a line of the grid or
 * of the crosshair carries its `data-orientation`.
 */
export const xypadParts = Object.freeze({
  xypad:
    "data-disabled:cursor-not-allowed data-fill:flex data-fill:min-h-0 data-fill:grow data-fill:flex-col",
  // Filling, it takes the room it is given, down to a strip, rather than a size's height.
  "xypad-control":
    "cn-xypad relative block w-full cursor-crosshair touch-none select-none overflow-hidden data-disabled:pointer-events-none data-disabled:opacity-50 in-data-fill:min-h-16 in-data-fill:grow in-data-fill:basis-0",
  "xypad-grid": "pointer-events-none absolute inset-0",
  "xypad-grid-line":
    "cn-xypad-grid-line absolute data-[orientation=horizontal]:inset-x-0 data-[orientation=vertical]:inset-y-0 data-[orientation=horizontal]:h-px data-[orientation=vertical]:w-px",
  "xypad-crosshair":
    "cn-xypad-crosshair pointer-events-none absolute data-[orientation=horizontal]:inset-x-0 data-[orientation=vertical]:inset-y-0 data-[orientation=vertical]:left-(--xy-pad-x) data-[orientation=horizontal]:top-(--xy-pad-y) data-[orientation=horizontal]:h-px data-[orientation=vertical]:w-px",
  "xypad-thumb": "pointer-events-none absolute size-5 outline-none",
  "xypad-cursor-glow":
    "cn-xypad-cursor-glow absolute inset-0 transition-opacity duration-200 motion-reduce:transition-none",
  "xypad-cursor-dot": "cn-xypad-cursor-dot absolute inset-1",
  "xypad-cursor-highlight": "cn-xypad-cursor-highlight absolute inset-2",
  "xypad-value": "cn-xypad-value absolute top-2.5 right-2.5 z-10",
});

/** The parts whose look changes with the pad's `data-size`, by size. */
export const xypadSizes = Object.freeze({
  "xypad-control": Object.freeze({
    default: "cn-xypad-size-default",
    lg: "cn-xypad-size-lg",
    sm: "cn-xypad-size-sm",
    xl: "cn-xypad-size-xl",
  }),
});
