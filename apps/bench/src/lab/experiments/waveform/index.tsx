import { lazy } from "react";
import { waveformCode } from "@/lab/experiments/waveform/waveform.code";
import type { Experiment } from "@/lab/types";

const working = { disabled: false, playhead: false };

export const waveform: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/waveform/waveform.bench");
    return { default: bench.WaveformBench };
  }),
  browserNotes: [],
  code: waveformCode,
  confirm: "Seeks the track",
  controls: [
    {
      description: "The position shows as a playhead over the shape.",
      key: "playhead",
      label: 'variant="playhead"',
    },
    {
      description: "Can't be seeked or focused.",
      key: "disabled",
      label: "disabled",
    },
  ],
  examples: [
    {
      description:
        "Refused: the waveform takes no action, though it declares one.",
      label: "Seek",
      settings: working,
      steps: [{ action: "setValue", args: [12], ref: "Track" }],
    },
    {
      description: "Reads the waveform and its position.",
      label: "Read the waveform",
      query: { kind: "waveform" },
    },
    {
      description: "Finds the last position the app was told.",
      label: "Read the position",
      query: { text: "Position" },
    },
  ],
  id: "waveform",
  name: "Waveform",
  notes: [
    "An agent sees one component named by `aria-label` with its position as `value`, and no action: the primitive names `setValue` in its `agent` key, but has no such method. A step that uses it fails.",
    "A person seeks by a press or a drag, or with the arrow keys on the position's slider, and the app hears each position with who set it.",
    "The waveform draws the shape with the `values` and `playhead` shows the position over it.",
  ],
};
