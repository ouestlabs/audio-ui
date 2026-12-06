import type { Settings } from "@/lab/types";

/** The instrument as an app would write it for these settings: its keys, its bar, its sound and its views. */
export function instrumentCode(settings: Settings) {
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
  const midi = settings.midi
    ? `
// The page's MIDI devices: their notes on the keys, their sustain pedal on Hold.
const midi = createMidiInput();
await midi.connect();
bindMidiKeys(midi, { hold, trigger: keys });
`
    : "";
  const head = `const keys = createTrigger(
  { id: "keys", kind: "notes", label: "Keys", min: 36, max: 84 }${confirm}
);
const octave = createParameter(
  { id: "octave", label: "Octave", min: 2, max: 5, step: 1, default: 4 }${confirm}
);
const velocity = createParameter(
  { id: "velocity", label: "Velocity", min: 1, max: 127, step: 1, default: 100 }${confirm}
);
const hold = createParameter(
  { id: "hold", kind: "toggle", label: "Hold", default: false }${confirm}
);
${guard}
// What is struck, heard: a note let go kept while Hold is on.
bindSustain(keys, hold, (note) => engine.play(note));
${midi}
const agent = createModelAgent({ page: createAgent() });
for (const model of [keys, octave, velocity, hold]) {
  agent.register(model);
}
`;
  const models = `import { createModelAgent } from "@/models/agent";
import { createParameter } from "@/models/parameter";
import { createTrigger } from "@/models/trigger";
import { bindComputerKeys } from "@/models/trigger/computer-keys";${
    settings.midi
      ? `
import { bindMidiKeys } from "@/models/trigger/midi-keys";
import { createMidiInput } from "@/lib/engine/midi";`
      : ""
  }
import { bindSustain } from "@/models/trigger/sustain";`;

  if (settings.web && !settings.offscreen) {
    return `import "@ui-sdk/web/toggle";
import "@/components/audio-ui/piano/web";
import { createAgent } from "@ui-sdk/web/agent";
import { parameterField } from "@/components/audio-ui/parameter-field/web";
${models}
import { bindParameter, bindToggle, bindTrigger } from "@/models/web";

${head}
const octaveField = parameterField("Octave");
const velocityField = parameterField("Velocity");
document.querySelector(".bar").append(octaveField, velocityField);
bindParameter(octaveField, octave, "field");
bindParameter(velocityField, velocity, "field");
bindToggle(document.querySelector("ui-toggle"), hold);
bindTrigger(document.querySelector("audio-ui-piano"), keys);

// The row from A plays an octave, Z and X move it, C and V the velocity.
bindComputerKeys(document.body, { octave, trigger: keys, velocity });
`;
  }
  const views = settings.offscreen
    ? "  return null;"
    : `  const { piano } = useTrigger(keys);
  const { field: octaveField } = useParameter(octave);
  const { field: velocityField } = useParameter(velocity);
  const holding = useToggle(hold);
  const panel = useRef<HTMLDivElement>(null);
  // The row from A plays an octave, Z and X move it, C and V the velocity.
  useEffect(
    () => bindComputerKeys(panel.current, { octave, trigger: keys, velocity }),
    []
  );
  return (
    <div ref={panel}>
      <ParameterField {...octaveField} />
      <ParameterField {...velocityField} />
      <Toggle {...holding}>Hold</Toggle>
      <Piano {...piano} />
    </div>
  );`;
  return `import { createAgent } from "@ui-sdk/react/agent";
import { useEffect, useRef } from "react";
import { ParameterField } from "@/components/audio-ui/parameter-field/react";
import { Piano } from "@/components/audio-ui/piano/react";
import { Toggle } from "@/components/ui/toggle";
${models}
import { useParameter, useToggle, useTrigger } from "@/models/react";

${head}
export function Instrument() {
${views}
}
`;
}
