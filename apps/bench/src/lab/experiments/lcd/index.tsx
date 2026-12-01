import { lazy } from "react";
import { lcdCode } from "@/lab/experiments/lcd/lcd.code";
import type { Experiment } from "@/lab/types";

export const lcd: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/lcd/lcd.bench");
    return { default: bench.PresetScreenBench };
  }),
  browserNotes: [],
  code: lcdCode,
  confirm: "Reads the lcd",
  controls: [
    {
      description: "A screen reader hears the reading when it changes.",
      key: "live",
      label: "live",
    },
    { description: "A smaller screen.", key: "sm", label: 'size="sm"' },
  ],
  examples: [
    {
      description: "Finds nothing: the screen isn't a component.",
      label: "Read the screen",
      query: { text: "Preset" },
    },
  ],
  id: "lcd",
  name: "LCD",
  notes: [
    "An agent doesn't see the screen: it isn't a ui-sdk component.",
    "With `live`, a screen reader hears the reading when it changes. Without it, the screen is read only when reached.",
  ],
};
