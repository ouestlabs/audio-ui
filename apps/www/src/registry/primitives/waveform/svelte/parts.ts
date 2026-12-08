import { createParts } from "@ui-sdk/svelte/primitive";
import { waveform } from "@/primitives/waveform";

/** Which element each part is. */
export const parts = createParts(waveform, {
  control: "div",
  warp: "div",
  "warp-input": "input",
  box: "div",
  "box-input": "input",
  cues: "div",
  edit: "div",
  "fade-in": "div",
  "fade-in-input": "input",
  "fade-out": "div",
  "fade-out-input": "input",
  gain: "div",
  "gain-input": "input",
  "gain-line": "div",
  "gain-line-input": "input",
  move: "div",
  "move-input": "input",
  measure: "div",
  others: "div",
  gaps: "div",
  clipping: "div",
  edges: "div",
  grid: "div",
  guides: "div",
  snap: "div",
  hover: "div",
  input: "input",
  "level-input": "input",
  "level-lines": "div",
  "level-ruler": "div",
  marker: "div",
  "marker-lines": "div",
  markers: "div",
  "markers-input": "input",
  playhead: "div",
  region: "div",
  "region-end": "div",
  "region-end-input": "input",
  "region-start": "div",
  "region-start-input": "input",
  root: "div",
  ruler: "div",
  selection: "div",
  "selection-end": "div",
  "selection-end-input": "input",
  "selection-start": "div",
  "selection-start-input": "input",
  "scroll-input": "input",
  "scroll-thumb": "div",
  scrollbar: "div",
  thumb: "div",
  "track-foot": "div",
  "track-head": "button",
  "track-lock": "button",
  "track-mute": "button",
  "track-scrollbar": "div",
  "track-solo": "button",
  spectrogram: "canvas",
  notes: "canvas",
  take: "canvas",
  wave: "canvas",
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
