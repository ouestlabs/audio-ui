import { createParts } from "@ui-sdk/svelte/primitive";
import { xypad } from "@/primitives/xypad";

/** Which element each part is. The thumb is the pad's one focusable part: a slider of two axes. */
export const parts = createParts(xypad, {
  control: "div",
  label: "div",
  root: "div",
  thumb: "div",
  value: "output",
});
