import type { Settings } from "@/lab/types";

/** The sequence and its grid, as an app would write them for these settings. */
export function sequenceCode(settings: Settings) {
  const confirm = settings.confirm ? ', { confirm: "Edits the pattern" }' : "";
  const guard = settings.cancel
    ? `
pattern.guard((edits, details) => {
  if (details.source === "agent") {
    details.cancel();
  }
});
`
    : "";
  const head = `const pattern = createSequence(
  {
    id: "pattern",
    kind: "steps",
    label: "Pattern",
    lanes: [
      { id: "kick", label: "Kick" },
      { id: "snare", label: "Snare" },
      { id: "hat", label: "Hat" },
    ],
    length: 4,
    step: 0.25,
  }${confirm}
);
${guard}`;
  if (settings.web && !settings.offscreen) {
    return `import "@/components/audio-ui/sequencer/web";
import { createAgent } from "@ui-sdk/web/agent";
import { createModelAgent } from "@/models/agent";
import { createSequence } from "@/models/sequence";
import { bindSequence } from "@/models/web";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(pattern);

bindSequence(document.querySelector("audio-ui-sequencer"), pattern);
`;
  }
  const views = settings.offscreen
    ? "  return null;"
    : `  const { sequencer } = useSequence(pattern);
  return <Sequencer {...sequencer} beatEvery={4} />;`;
  return `import { createAgent } from "@ui-sdk/react/agent";
import { Sequencer } from "@/components/audio-ui/sequencer/react";
import { createModelAgent } from "@/models/agent";
import { useSequence } from "@/models/react";
import { createSequence } from "@/models/sequence";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(pattern);

export function DrumPattern() {
${views}
}
`;
}
