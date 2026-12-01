import type { Settings } from "@/lab/types";

/** The transport and its bar, as an app would write them for these settings. */
export function transportCode(settings: Settings) {
  const confirm = settings.confirm ? ', confirm: "Changes the tempo"' : "";
  const guard = settings.cancel
    ? `
transport.tempo.guard((value, details) => {
  if (details.source === "agent") {
    details.cancel();
  }
});
`
    : "";
  const head = `const transport = createTransport({ clock: () => context.currentTime${confirm} });
${guard}`;
  if (settings.web && !settings.offscreen) {
    return `import "@ui-sdk/web/number-input";
import { createAgent } from "@ui-sdk/web/agent";
import { createModelAgent } from "@/models/agent";
import { createTransport, watchPosition } from "@/models/transport";
import { bindParameter } from "@/models/web";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(transport);

play.addEventListener("click", () =>
  transport.state().playing ? transport.stop() : transport.play()
);
watchPosition(transport, (text) => {
  position.value = text;
});
bindParameter(document.querySelector("ui-number-input"), transport.tempo, "field");
`;
  }
  const views = settings.offscreen
    ? "  return null;"
    : `  const { state, toggleLoop, togglePlay } = useTransport(transport);
  const { field } = useParameter(transport.tempo);
  const position = useRef<HTMLOutputElement>(null);
  useEffect(
    () => watchPosition(transport, (text) => (position.current.value = text)),
    []
  );
  return (
    <>
      <Button onClick={togglePlay}>{state.playing ? "Stop" : "Play"}</Button>
      <Toggle onPressedChange={toggleLoop} pressed={state.loop.on}>
        Loop
      </Toggle>
      <output ref={position} />
      <ParameterField {...field} />
    </>
  );`;
  return `import { createAgent } from "@ui-sdk/react/agent";
import { useEffect, useRef } from "react";
import { ParameterField } from "@/components/audio-ui/parameter-field/react";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { createModelAgent } from "@/models/agent";
import { useParameter, useTransport } from "@/models/react";
import { createTransport, watchPosition } from "@/models/transport";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(transport);

export function TransportBar() {
${views}
}
`;
}
