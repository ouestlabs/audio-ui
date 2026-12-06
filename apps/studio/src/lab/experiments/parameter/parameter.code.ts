import type { Settings } from "@/lab/types";

/** The parameter and its views, as an app would write them for these settings. */
export function parameterCode(settings: Settings) {
  const confirm = settings.confirm ? ', { confirm: "Sets the cutoff" }' : "";
  const guard = settings.cancel
    ? `
cutoff.guard((value, details) => {
  if (details.source === "agent") {
    details.cancel();
  }
});
`
    : "";
  const views = settings.offscreen
    ? "  return null;"
    : `  const { control, field, travel } = useParameter(cutoff);
  return (
    <>
      <Knob {...control} editableValue />
      <Fader {...travel} editableValue />
      <ParameterField {...field} />
    </>
  );`;
  if (settings.web && !settings.offscreen) {
    return `import "@/components/audio-ui/fader/web";
import "@/components/audio-ui/knob/web";
import "@ui-sdk/web/number-input";
import { createAgent } from "@ui-sdk/web/agent";
import { createModelAgent } from "@/models/agent";
import { createParameter } from "@/models/parameter";
import { bindParameter } from "@/models/web";

const cutoff = createParameter({
  default: 1000,
  id: "cutoff",
  label: "Cutoff",
  max: 20_000,
  min: 20,
  scale: "log",
  unit: "Hz",
}${confirm});
${guard}
const agent = createModelAgent({ page: createAgent() });
agent.register(cutoff);

// <audio-ui-knob editable>, <audio-ui-fader editable> and <ui-number-input> are on the page.
bindParameter(document.querySelector("audio-ui-knob"), cutoff);
bindParameter(document.querySelector("audio-ui-fader"), cutoff, "travel");
bindParameter(document.querySelector("ui-number-input"), cutoff, "field");
`;
  }
  return `import { createAgent } from "@ui-sdk/react/agent";
import { Fader } from "@/components/audio-ui/fader/react";
import { Knob } from "@/components/audio-ui/knob/react";
import { ParameterField } from "@/components/audio-ui/parameter-field/react";
import { createModelAgent } from "@/models/agent";
import { createParameter } from "@/models/parameter";
import { useParameter } from "@/models/react";

const cutoff = createParameter({
  default: 1000,
  id: "cutoff",
  label: "Cutoff",
  max: 20_000,
  min: 20,
  scale: "log",
  unit: "Hz",
}${confirm});
${guard}
const agent = createModelAgent({ page: createAgent() });
agent.register(cutoff);

export function FilterCutoff() {
${views}
}
`;
}
