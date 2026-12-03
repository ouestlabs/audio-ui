import type { Settings } from "@/lab/types";

/** The two parameters and their pad, as an app would write them for these settings. */
export function xyCode(settings: Settings) {
  const confirm = settings.confirm ? ', { confirm: "Moves the filter" }' : "";
  const guard = settings.cancel
    ? `
cutoff.guard((value, details) => {
  if (details.source === "agent") {
    details.cancel();
  }
});
`
    : "";
  const head = `const cutoff = createParameter(
  { default: 1000, id: "cutoff", label: "Cutoff", max: 20_000, min: 20, scale: "log", unit: "Hz" }${confirm}
);
const resonance = createParameter({
  default: 1, id: "resonance", label: "Resonance", max: 20, min: 0.1, scale: "log", step: 0.1, unit: "Q",
});
${guard}`;
  if (settings.web && !settings.offscreen) {
    return `import "@/components/audio-ui/xypad/web";
import { createAgent } from "@ui-sdk/web/agent";
import { createModelAgent } from "@/models/agent";
import { createParameter } from "@/models/parameter";
import { bindXY } from "@/models/web";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(cutoff);
agent.register(resonance);

bindXY(document.querySelector("audio-ui-xypad"), cutoff, resonance);
`;
  }
  const view = settings.offscreen
    ? "  return null;"
    : "  return <XYPad {...useXY(cutoff, resonance)} />;";
  return `import { createAgent } from "@ui-sdk/react/agent";
import { XYPad } from "@/components/audio-ui/xypad/react";
import { createModelAgent } from "@/models/agent";
import { createParameter } from "@/models/parameter";
import { useXY } from "@/models/react";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(cutoff);
agent.register(resonance);

export function FilterPad() {
${view}
}
`;
}
