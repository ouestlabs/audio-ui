import type { Settings } from "@/lab/types";

/** The instrument as an app would write it for these settings: its keys, the synth's controls, its bar, its sound and its views. */
export function instrumentCode(settings: Settings) {
  const viewed = !settings.offscreen;
  const web = settings.web && viewed;
  const confirm = settings.confirm
    ? ', { confirm: "Plays and sets the synth" }'
    : "";
  const guard = settings.cancel
    ? `
for (const model of [keys, ...synth.parameters]) {
  model.guard((target, details) => {
    if (details.source === "agent") {
      details.cancel();
    }
  });
}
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
// The synth's controls from its description, a parameter each, in its groups.
const synth = createDeviceControls(polySynthDevice${confirm});
const chorus = synth.parameter("chorus");
// A control's gesture is one step: history.undo() takes it back.
const history = createModelHistory();
for (const control of synth.parameters) {
  history.track(control);
}
${guard}
// What is struck, heard: a note let go kept while Hold is on.
bindSustain(keys, hold, (note) => engine.play(note));
// A control moved, heard on the notes sounding and the next.
synth.subscribe((state) => engine.update(state));
${midi}
const agent = createModelAgent({ page: createAgent() });
for (const model of [keys, octave, velocity, hold, synth.panel, ...synth.parameters]) {
  agent.register(model);
}
`;
  const models = `import { polySynthDevice } from "@/components/audio-ui/devices/poly-synth/device";
import { createModelAgent } from "@/models/agent";
import { createDeviceControls } from "@/models/device";
import { createModelHistory } from "@/models/history";
import { createParameter${viewed && !web ? ", type Parameter" : ""} } from "@/models/parameter";
import { createTrigger } from "@/models/trigger";${
    viewed
      ? `
import { bindComputerKeys } from "@/models/trigger/computer-keys";`
      : ""
  }${
    settings.midi
      ? `
import { bindMidiKeys } from "@/models/trigger/midi-keys";
import { createMidiInput } from "@/lib/engine/midi";`
      : ""
  }
import { bindSustain } from "@/models/trigger/sustain";`;

  if (web) {
    return `import "@ui-sdk/web/toggle";
import "@/components/audio-ui/knob/web";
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

// The panel: an <audio-ui-knob editable data-control="cutoff"> for each number, and the chorus's by its place, a detent and a tick per option.
for (const knob of document.querySelectorAll("[data-control]")) {
  bindParameter(knob, synth.parameter(knob.dataset.control));
}
bindParameter(document.querySelector("#chorus"), chorus, "travel");
bindTrigger(document.querySelector("audio-ui-piano"), keys);

// The row from A plays an octave, Z and X move it, C and V the velocity.
bindComputerKeys(document.body, { octave, trigger: keys, velocity });
`;
  }
  if (!viewed) {
    return `import { createAgent } from "@ui-sdk/react/agent";
${models}

${head}
export function Instrument() {
  return null;
}
`;
  }
  return `import { createAgent } from "@ui-sdk/react/agent";
import { useEffect, useRef } from "react";
import { Knob } from "@/components/audio-ui/knob/react";
import { ParameterField } from "@/components/audio-ui/parameter-field/react";
import { Piano } from "@/components/audio-ui/piano/react";
import { Toggle } from "@/components/ui/toggle";
${models}
import { useChoice, useParameter, useToggle, useTrigger } from "@/models/react";

${head}
function Control({ control }: { control: Parameter }) {
  const { control: knob } = useParameter(control);
  return <Knob {...knob} editableValue />;
}

export function Instrument() {
  const { piano } = useTrigger(keys);
  const { field: octaveField } = useParameter(octave);
  const { field: velocityField } = useParameter(velocity);
  const holding = useToggle(hold);
  // The chorus on a knob, a detent and a tick per option.
  const { knob: chorusKnob } = useChoice(chorus);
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
      <Knob {...chorusKnob} editableValue />
      {synth.groups.map((group) => (
        <div aria-label={group.label} key={group.label} role="group">
          {group.parameters.map((each) => (
            <Control control={each} key={each.id} />
          ))}
        </div>
      ))}
      <Piano {...piano} />
    </div>
  );
}
`;
}
