import type { Settings } from "@/lab/types";

/** The signal and its meter, as an app would write them for these settings. */
export function signalCode(settings: Settings) {
  const head = `// The meter's marks are the graduations of its range, from the value axis.
const marks = createValueAxis({ min: -60, max: 0, unit: "dB" })
  .ticks(190, 30)
  .map((tick) => tick.value);

const levels = createSource({ levels: [-60, -60] });
// The engine publishes a frame of levels: levels.set({ levels, peaks }).

const master = createSignal({
  id: "master",
  kind: "levels",
  label: "Master",
  read: readLevels(),
  source: levels,
});
`;
  if (settings.web && !settings.offscreen) {
    return `import "@/components/audio-ui/meter/web";
import { createSource } from "@/components/audio-ui/source";
import { createAgent } from "@ui-sdk/web/agent";
import { createModelAgent } from "@/models/agent";
import { createValueAxis } from "@/models/plane";
import { createSignal, readLevels } from "@/models/signal";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(master);

const meter = document.querySelector("audio-ui-meter");
meter.source = master.source;
meter.marks = marks;
`;
  }
  const view = settings.offscreen
    ? "  return null;"
    : `  return (
    <Meter
      aria-label={master.label}
      marks={marks}
      max={0}
      min={-60}
      source={master.source}
    />
  );`;
  return `import { createAgent } from "@ui-sdk/react/agent";
import { Meter } from "@/components/audio-ui/meter/react";
import { createSource } from "@/components/audio-ui/source";
import { createModelAgent } from "@/models/agent";
import { createValueAxis } from "@/models/plane";
import { createSignal, readLevels } from "@/models/signal";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(master);

export function MasterMeter() {
${view}
}
`;
}
