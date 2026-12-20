/**
 * How each part of the keyboard is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the keyboard's props: the piano wears these
 * classes in React, Vue, Svelte and as a custom element, and `registry:build`
 * writes them as plain CSS on the parts for a page without Tailwind. The root
 * carries `data-size`; a key, its `data-color` and `data-selected`.
 */
export const pianoParts = Object.freeze({
  piano:
    "cn-piano w-full touch-none select-none overflow-hidden data-disabled:pointer-events-none data-disabled:opacity-50",
  "piano-key": "cn-piano-key cursor-pointer",
});

/** The parts whose look changes with the keyboard's `data-size`, by size. */
export const pianoSizes = Object.freeze({
  piano: Object.freeze({
    default: "cn-piano-size-default",
    lg: "cn-piano-size-lg",
    sm: "cn-piano-size-sm",
  }),
});
