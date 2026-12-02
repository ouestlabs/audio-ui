import { lazy } from "react";
import { markCode } from "@/lab/experiments/mark/mark.code";
import type { Experiment } from "@/lab/types";

export const mark: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/mark/mark.bench");
    return { default: bench.MarkBench };
  }),
  browserNotes: [
    "The mark turns under a drag and spins on; hovered, it copies the pointer's sideways moves.",
    "Each choice of the look draws at once, in React, Vue and the custom element.",
  ],
  code: markCode,
  confirm: "Changes the look",
  controls: [],
  examples: [],
  id: "mark",
  name: "Mark",
  notes: [
    "audio.js's mark as a primitive on the UI SDK: its parts (a root, a still mark, a canvas), its look as an option, and their drawing and motion underneath.",
    "Pick a signal, a window, a gradient and a print to make the look audio/ui draws its own mark with.",
  ],
};
