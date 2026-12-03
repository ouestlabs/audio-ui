import type { Settings } from "@/lab/types";

/** The triggers and their views, as an app would write them for these settings. */
export function triggerCode(settings: Settings) {
  const confirm = settings.confirm ? ', { confirm: "Plays a note" }' : "";
  const guard = settings.cancel
    ? `
keys.guard((target, details) => {
  if (details.source === "agent") {
    details.cancel();
  }
});
`
    : "";
  const head = `const keys = createTrigger(
  { id: "keys", kind: "notes", label: "Keys", min: 60, max: 79 }${confirm}
);
const drums = createTrigger({
  id: "drums",
  kind: "pads",
  label: "Drums",
  pads: [
    { id: "kick", label: "Kick" },
    { id: "snare", label: "Snare" },
  ],
}${confirm});
${guard}
keys.onNote((event) => engine.note(event.type, event.target, event.velocity));
`;
  if (settings.web && !settings.offscreen) {
    return `import "@/components/audio-ui/pad/web";
import "@/components/audio-ui/piano/web";
import { createAgent } from "@ui-sdk/web/agent";
import { createModelAgent } from "@/models/agent";
import { createTrigger } from "@/models/trigger";
import { bindTrigger } from "@/models/web";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(keys);
agent.register(drums);

bindTrigger(document.querySelector("audio-ui-piano"), keys);
bindTrigger(document.querySelector("audio-ui-pad"), drums);
`;
  }
  const views = settings.offscreen
    ? "  return null;"
    : `  const { piano } = useTrigger(keys);
  const { pads } = useTrigger(drums);
  return (
    <>
      <Piano {...piano} />
      <Pad {...pads}>
        <PadItem value="kick">Kick</PadItem>
        <PadItem value="snare">Snare</PadItem>
      </Pad>
    </>
  );`;
  return `import { createAgent } from "@ui-sdk/react/agent";
import { Pad, PadItem } from "@/components/audio-ui/pad/react";
import { Piano } from "@/components/audio-ui/piano/react";
import { createModelAgent } from "@/models/agent";
import { useTrigger } from "@/models/react";
import { createTrigger } from "@/models/trigger";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(keys);
agent.register(drums);

export function Instrument() {
${views}
}
`;
}
