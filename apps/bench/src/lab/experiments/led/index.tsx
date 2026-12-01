import { lazy } from "react";
import { ledCode } from "@/lab/experiments/led/led.code";
import type { Experiment } from "@/lab/types";

export const led: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/led/led.bench");
    return { default: bench.RecordLightBench };
  }),
  browserNotes: [],
  code: ledCode,
  confirm: "Reads the led",
  controls: [
    {
      description: "The light blinks while it is on.",
      key: "blink",
      label: "blink",
    },
    { description: "The light is off.", key: "off", label: "on={false}" },
  ],
  examples: [
    {
      description: "Finds nothing: the light isn't a component.",
      label: "Read the light",
      query: { text: "Recording" },
    },
  ],
  id: "led",
  name: "LED",
  notes: [
    "An agent doesn't see the light: it isn't a ui-sdk component.",
    "A screen reader finds an image named by `label`. Whether it is on is in its name only as the page writes it.",
  ],
};
