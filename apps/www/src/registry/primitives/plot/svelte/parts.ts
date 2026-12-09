import { createParts } from "@ui-sdk/svelte/primitive";
import { plot } from "@/primitives/plot";

/** Which element each part is. */
export const parts = createParts(plot, {
  band: "svg",
  curve: "svg",
  cursor: "div",
  "cursor-readout": "div",
  dot: "div",
  grid: "div",
  handle: "div",
  "input-x": "input",
  "input-y": "input",
  line: "svg",
  mark: "div",
  root: "div",
  trace: "svg",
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
