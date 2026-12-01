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
      <Knob {...control} />
      <Fader {...travel} />
      <ParameterField {...field} />
    </>
  );`;
  return `import { createAgent } from "@ui-sdk/react/agent";
import { Fader } from "@/components/audio-ui/fader";
import { Knob } from "@/components/audio-ui/knob";
import { ParameterField } from "@/components/audio-ui/parameter-field";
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
