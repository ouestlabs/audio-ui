import { createParts } from "@ui-sdk/svelte/primitive";
import { timeline } from "@/primitives/timeline";

/** Which element each part is. */
export const parts = createParts(timeline, {
  "bar-ticks": "div",
  clip: "div",
  "clip-fade-in": "svg",
  "clip-fade-in-handle": "div",
  "clip-fade-in-input": "input",
  "clip-fade-out": "svg",
  "clip-fade-out-handle": "div",
  "clip-fade-out-input": "input",
  "clip-header": "div",
  "clip-input": "input",
  "clip-trim-end": "div",
  "clip-trim-end-input": "input",
  "clip-trim-start": "div",
  "clip-trim-start-input": "input",
  lane: "div",
  mark: "div",
  playhead: "div",
  region: "div",
  "region-end": "div",
  "region-end-input": "input",
  "region-input": "input",
  "region-start": "div",
  "region-start-input": "input",
  root: "div",
  ruler: "div",
  "ruler-input": "input",
  "scroll-input": "input",
  "scroll-thumb": "div",
  scrollbar: "div",
  "time-ticks": "div",
  track: "div",
  "track-header": "div",
  "track-resize-handle": "div",
  "track-resize-input": "input",
  "track-scrollbar": "div",
  viewport: "div",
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
