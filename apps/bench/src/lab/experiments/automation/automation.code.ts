import type { Settings } from "@/lab/types";

/** The point sequence and its envelope, as an app would write them for these settings. */
export function automationCode(settings: Settings) {
  const confirm = settings.confirm
    ? ', { confirm: "Edits the automation" }'
    : "";
  const guard = settings.cancel
    ? `
automation.guard((edits, details) => {
  if (details.source === "agent") {
    details.cancel();
  }
});
`
    : "";
  const head = `const automation = createSequence(
  {
    id: "cutoff-automation",
    kind: "points",
    label: "Cutoff automation",
    length: 16,
    range: { min: 20, max: 20_000 },
    scale: "log",
    step: 0.25,
  }${confirm}
);
${guard}`;
  if (settings.web && !settings.offscreen) {
    return `import "@/components/audio-ui/envelope/web";
import { createAgent } from "@ui-sdk/web/agent";
import { createModelAgent } from "@/models/agent";
import { createSequence } from "@/models/sequence";
import { bindSequence } from "@/models/web";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(automation);

bindSequence(document.querySelector("audio-ui-envelope"), automation);
`;
  }
  const views = settings.offscreen
    ? "  return null;"
    : `  const { envelope } = useSequence(automation);
  return <Envelope {...envelope} />;`;
  return `import { createAgent } from "@ui-sdk/react/agent";
import { Envelope } from "@/components/audio-ui/envelope/react";
import { createModelAgent } from "@/models/agent";
import { useSequence } from "@/models/react";
import { createSequence } from "@/models/sequence";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(automation);

export function CutoffAutomation() {
${views}
}
`;
}
