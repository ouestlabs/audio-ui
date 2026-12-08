import { createParts } from "@ui-sdk/svelte/primitive";
import { pianoRoll } from "@/primitives/piano-roll";

/** Which element each part is. */
export const parts = createParts(pianoRoll, {
  grid: "div",
  keys: "div",
  marquee: "div",
  note: "div",
  "note-end": "div",
  "note-start": "div",
  notes: "div",
  root: "div",
  row: "div",
  rows: "div",
  "selection-span": "div",
  "stretch-end": "div",
  "stretch-start": "div",
  velocity: "div",
  "velocity-input": "input",
  "velocity-lane": "div",
  "velocity-resize-handle": "button",
});

/** The props a part names, without the open index signature that would turn them into `unknown` under `Omit`. */
export type Known<T> = {
  [K in keyof T as string extends K
    ? never
    : number extends K
      ? never
      : symbol extends K
        ? never
        : K]: T[K];
};
