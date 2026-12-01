import type { Settings } from "@/lab/types";

/** The signal and its meter, as an app would write them for these settings. */
export function signalCode(settings: Settings) {
  const head = `const levels = createSource({ levels: [-60, -60] });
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
import { createSource } from "@/components/audio-ui/primitive";
import { createAgent } from "@ui-sdk/web/agent";
import { createModelAgent } from "@/models/agent";
import { createSignal, readLevels } from "@/models/signal";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(master);

document.querySelector("audio-ui-meter").source = master.source;
`;
  }
  const view = settings.offscreen
    ? "  return null;"
    : "  return <Meter aria-label={master.label} source={master.source} />;";
  return `import { createAgent } from "@ui-sdk/react/agent";
import { Meter } from "@/components/audio-ui/meter";
import { createSource } from "@/components/audio-ui/primitive";
import { createModelAgent } from "@/models/agent";
import { createSignal, readLevels } from "@/models/signal";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(master);

export function MasterMeter() {
${view}
}
`;
}
