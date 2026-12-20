/**
 * How each part of the pads is drawn, by its `data-slot`. A part's look follows
 * its attributes, never the props: the pads wear these classes in React, Vue,
 * Svelte and as a custom element, and `registry:build` writes them as plain CSS
 * on the parts for a page without Tailwind. The root reads its columns from
 * `--pad-columns`.
 */
export const padParts = Object.freeze({
  pad: "grid w-full select-none grid-cols-[repeat(var(--pad-columns),minmax(0,1fr))] gap-2 data-disabled:opacity-50",
  "pad-item":
    "cn-pad-item flex aspect-square min-w-0 cursor-pointer items-end justify-start p-2 text-left font-medium text-xs data-disabled:pointer-events-none",
});
