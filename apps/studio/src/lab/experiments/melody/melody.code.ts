import type { Settings } from "@/lab/types";

/** The note sequence and its piano roll, as an app would write them for these settings. */
export function melodyCode(settings: Settings) {
  const confirm = settings.confirm ? ', { confirm: "Edits the melody" }' : "";
  const guard = settings.cancel
    ? `
melody.guard((edits, details) => {
  if (details.source === "agent") {
    details.cancel();
  }
});
`
    : "";
  const head = `const melody = createSequence(
  {
    id: "melody",
    kind: "notes",
    label: "Melody",
    length: 16,
    range: { min: 60, max: 72 },
    step: 0.25,
  }${confirm}
);
${guard}`;
  if (settings.web && !settings.offscreen) {
    return `import "@/components/audio-ui/piano-roll/web";
import { createAgent } from "@ui-sdk/web/agent";
import { createModelAgent } from "@/models/agent";
import { createSequence } from "@/models/sequence";
import { bindSequence } from "@/models/web";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(melody);

bindSequence(document.querySelector("audio-ui-piano-roll"), melody);
`;
  }
  const views = settings.offscreen
    ? "  return null;"
    : `  const { pianoRoll, timeline } = useSequence(melody);
  return (
    <Timeline {...timeline}>
      <PianoRoll {...pianoRoll}>
        <PianoRollViewport className="overflow-y-hidden">
          <PianoRollStrip lead={<PianoRollKeys />}>
            <PianoRollGrid aria-label="Notes" />
          </PianoRollStrip>
        </PianoRollViewport>
      </PianoRoll>
    </Timeline>
  );`;
  return `import { createAgent } from "@ui-sdk/react/agent";
import {
  PianoRoll,
  PianoRollGrid,
  PianoRollKeys,
  PianoRollStrip,
  PianoRollViewport,
} from "@/components/audio-ui/piano-roll/react";
import { Timeline } from "@/components/audio-ui/timeline/react/styled";
import { createModelAgent } from "@/models/agent";
import { useSequence } from "@/models/react";
import { createSequence } from "@/models/sequence";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(melody);

export function MelodyEditor() {
${views}
}
`;
}
