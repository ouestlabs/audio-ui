import { createParts } from "@ui-sdk/svelte/primitive";
import { transport } from "@/primitives/transport";

/** Which element each part is. */
export const parts = createParts(transport, {
  "automation-arm": "button",
  "count-in": "button",
  loop: "button",
  metronome: "button",
  play: "button",
  position: "output",
  "punch-in": "button",
  "punch-out": "button",
  record: "button",
  rewind: "button",
  root: "div",
  seek: "input",
  time: "output",
});
