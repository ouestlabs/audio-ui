import { POLY_SYNTH_PRESETS } from "@/components/audio-ui/devices/poly-synth/device";
import { choiceOn, chosen, nameOfSetting } from "@/lab/lib/search";
import type { Settings } from "@/lab/types";
import { INIT_PRESET } from "@/models/device/presets";

/** A call's options as code: `, { … }` with the ones given, or nothing. */
const optionsOf = (...entries: string[]) => {
  const given = entries.filter(Boolean);
  return given.length > 0 ? `, { ${given.join(", ")} }` : "";
};

/** The MIDI devices' part of the code for these settings, and its imports: nothing while they are off, the device alone that the settings name. */
function midiCodeOf(settings: Settings) {
  const choice = choiceOn(settings, "midi");
  if (choice === undefined) {
    return { code: "", imports: "" };
  }
  const device = choice === "all" ? undefined : nameOfSetting(choice);
  return {
    code: `
// The page's MIDI devices${device ? `, ${device} alone (the others switched off, those plugged later too)` : ""}: their notes on the keys, their sustain pedal on Hold.
const midi = createMidiInput();
await midi.connect();
bindMidiKeys(midi, { ${device ? `device: ${JSON.stringify(device)}, ` : ""}hold, trigger: keys });
`,
    imports: `
import { bindMidiKeys } from "@/models/trigger/midi-keys";
import { createMidiInput } from "@/lib/engine/midi";`,
  };
}

/** The instrument as an app would write it for these settings: its keys, the synth's controls and presets, its bar, its sound and its views. */
export function instrumentCode(settings: Settings) {
  const viewed = !settings.offscreen;
  const web = settings.web && viewed;
  const asks = settings.confirm ? 'confirm: "Plays and sets the synth"' : "";
  const confirm = optionsOf(asks);
  const preset = chosen(settings, "preset", [
    INIT_PRESET,
    ...POLY_SYNTH_PRESETS.map((each) => each.name),
  ]);
  const started = preset !== INIT_PRESET;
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
  const midi = midiCodeOf(settings);
  const drawn = viewed
    ? `
// The envelope drawn from the synth's four stages: a handle at the attack's peak, one at the decay's end, one at the release's start, each time as wide as it lasts on one log scale, on the curves the engine plays.
const envelope = createDeviceEnvelope({
  attack: { constants: 4, parameter: synth.parameter("attack"), seconds: attackSeconds },
  decay: { constants: 3, parameter: synth.parameter("decay"), seconds: decaySeconds },
  release: { constants: 4, parameter: synth.parameter("release"), seconds: releaseSeconds },
  sustain: synth.parameter("sustain"),
});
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
// The synth's controls from its description, a parameter each, in its groups${started ? `, at ${preset}'s sound` : ""}.
const synth = createDeviceControls(polySynthDevice${optionsOf(asks, started ? `state: polySynthPreset("${preset}")` : "")});
const chorus = synth.parameter("chorus");
// A control's gesture is one step: history.undo() takes it back.
const history = createModelHistory();
for (const control of synth.parameters) {
  history.track(control);
}
// Init and the synth's eight presets${started ? `, ${preset} loaded` : ""}: one loaded is one step of undo, which puts its name back too, and a control moved since marks it edited.
const presets = createDevicePresets(synth, POLY_SYNTH_PRESETS${optionsOf(asks, "history", started ? `value: "${preset}"` : "")});
// The synth's output as it sounds: each channel's level and peak in dBFS, and its clip, held 3 s.
const levels = createLevels({ id: "output", label: "Output level" });
${drawn}${guard}
// What is struck, heard: a note let go kept while Hold is on.
bindSustain(keys, hold, (note) => engine.play(note));
// A control moved, heard on the notes sounding and the next.
synth.subscribe((state) => engine.update(state));
// The output measured every animation frame, an analyser per channel, published only when it changes.
levels.listen(engine.output);
${midi.code}
const agent = createModelAgent({ page: createAgent() });
for (const model of [keys, octave, velocity, hold, synth.panel, presets, levels, ...synth.parameters]) {
  agent.register(model);
}
`;
  const models = `import { ${viewed ? "attackSeconds, cutoffHertz, decaySeconds, " : ""}POLY_SYNTH_PRESETS, polySynthDevice${started ? ", polySynthPreset" : ""}${viewed ? ", releaseSeconds, resonanceDecibels" : ""} } from "@/components/audio-ui/devices/poly-synth/device";${
    viewed
      ? `
import { biquadResponse } from "@/lib/engine/analysis";`
      : ""
  }
import { createModelAgent } from "@/models/agent";
import { createDeviceControls } from "@/models/device";${
    viewed
      ? `
import { createDeviceEnvelope } from "@/models/device/envelope";`
      : ""
  }
import { createDevicePresets } from "@/models/device/presets";
import { createModelHistory } from "@/models/history";
import { createParameter${viewed && !web ? ", type Parameter" : ""} } from "@/models/parameter";
import { createLevels } from "@/models/signal/levels";
import { createTrigger } from "@/models/trigger";${
    viewed
      ? `
import { bindComputerKeys } from "@/models/trigger/computer-keys";`
      : ""
  }${midi.imports}
import { bindSustain } from "@/models/trigger/sustain";`;

  if (web) {
    return `import "@ui-sdk/web/toggle";
import "@/components/audio-ui/envelope/web";
import "@/components/audio-ui/fader/web";
import "@/components/audio-ui/knob/web";
import "@/components/audio-ui/meter/web";
import "@/components/audio-ui/piano/web";
import "@/components/audio-ui/plot/web";
import "@/components/audio-ui/xypad/web";
import { createAgent } from "@ui-sdk/web/agent";
import { parameterField } from "@/components/audio-ui/parameter-field/web";
${models}
import { bindEnvelope, bindParameter, bindToggle, bindTrigger, bindXY } from "@/models/web";

${head}
// The preset's name in the bar, starred once a control moved since it was loaded.
const presetName = document.querySelector("#preset");
presets.subscribe(() => {
  presetName.textContent = presets.edited() ? \`\${presets.get()}*\` : presets.get();
});
const octaveField = parameterField("Octave");
const velocityField = parameterField("Velocity");
document.querySelector(".bar").append(octaveField, velocityField);
bindParameter(octaveField, octave, "field");
bindParameter(velocityField, velocity, "field");
bindToggle(document.querySelector("ui-toggle"), hold);

// The panel: an <audio-ui-knob editable data-control="saw"> for each number, and the chorus's by its place, a detent and a tick per option.
for (const knob of document.querySelectorAll("[data-control]")) {
  bindParameter(knob, synth.parameter(knob.dataset.control));
}
bindParameter(document.querySelector("#chorus"), chorus, "travel");
// The filter: an <audio-ui-xypad> over the top two thirds of an <audio-ui-plot> of its response, from 40 Hz to 12 kHz and -7 to 14 dB, the cutoff across, the resonance up. A drag is one gesture of both, and one step of undo.
const cutoff = synth.parameter("cutoff");
const resonance = synth.parameter("resonance");
bindXY(document.querySelector("audio-ui-xypad"), cutoff, resonance, history);
// The response as the synth plays it: a low-pass at the cutoff, as loud there as the resonance.
const drawResponse = (state) => {
  const fn = biquadResponse({
    frequency: cutoffHertz(state.cutoff),
    q: 10 ** (resonanceDecibels(state.resonance) / 20),
    type: "highcut",
  });
  for (const curve of document.querySelectorAll("audio-ui-plot-curve")) {
    curve.fn = fn;
  }
};
drawResponse(synth.state());
synth.subscribe(drawResponse);
// The envelope: an <audio-ui-envelope> before the envelope's knobs. A drag sets its point's stages in one gesture, and one step of undo.
bindEnvelope(document.querySelector("audio-ui-envelope"), envelope, history);
// The output: an <audio-ui-meter max="0" min="-60" scale="iec" warn-threshold="-6"> drawn from the levels' source, never a render, and the volume on an <audio-ui-fader> beside it, by its travel.
document.querySelector("audio-ui-meter").source = levels.source;
bindParameter(document.querySelector("audio-ui-fader"), synth.parameter("volume"), "travel");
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
import { useEffect, useRef, useSyncExternalStore } from "react";
import { Envelope } from "@/components/audio-ui/envelope/react";
import { Fader } from "@/components/audio-ui/fader/react";
import { Knob } from "@/components/audio-ui/knob/react";
import { Meter } from "@/components/audio-ui/meter/react";
import { ParameterField } from "@/components/audio-ui/parameter-field/react";
import { Piano } from "@/components/audio-ui/piano/react";
import { PlotPrimitive } from "@/components/audio-ui/plot/react";
import { XYPad } from "@/components/audio-ui/xypad/react";
import { Toggle } from "@/components/ui/toggle";
${models}
import { useChoice, useEnvelope, useParameter, useToggle, useTrigger, useXY } from "@/models/react";

${head}
const cutoff = synth.parameter("cutoff");
const resonance = synth.parameter("resonance");
const volume = synth.parameter("volume");

function Control({ control }: { control: Parameter }) {
  const { control: knob } = useParameter(control);
  return <Knob {...knob} editableValue />;
}

function Filter() {
  // The cutoff across, the resonance up: a drag is one gesture of both, and one step of undo.
  const { values, ...pad } = useXY(cutoff, resonance, history);
  // The response as the synth plays it: a low-pass at the cutoff, as loud there as the resonance.
  const response = biquadResponse({
    frequency: cutoffHertz(Number(values.x)),
    q: 10 ** (resonanceDecibels(Number(values.y)) / 20),
    type: "highcut",
  });
  return (
    <div className="relative h-16">
      <PlotPrimitive.Root aria-hidden="true" className="size-full" maxX={12_000} maxY={14} minX={40} minY={-7} scaleX="log">
        <PlotPrimitive.Curve fillTo={-7} fn={response} />
        <PlotPrimitive.Curve fn={response} />
      </PlotPrimitive.Root>
      {/* The pad over the part above 0 dB, where the peak goes. */}
      <div className="absolute inset-x-0 top-0 h-2/3">
        <XYPad {...pad} valueDisplay="hidden" />
      </div>
    </div>
  );
}

function EnvelopeControl() {
  // A drag sets its point's stages in one gesture, and one step of undo; the knobs and the agent move the points.
  return <Envelope {...useEnvelope(envelope, history)} />;
}

function Output() {
  // The volume on a fader, by its travel, beside the output's meter: each channel's level and peak drawn from the levels' source, never a render, the clip lit.
  const { travel } = useParameter(volume);
  return (
    <div className="flex h-16 gap-2">
      <Meter aria-label={levels.label} max={0} min={-60} source={levels.source} warnThreshold={-6} />
      <Fader {...travel} />
    </div>
  );
}

export function Instrument() {
  const { piano } = useTrigger(keys);
  const { field: octaveField } = useParameter(octave);
  const { field: velocityField } = useParameter(velocity);
  const holding = useToggle(hold);
  // The preset's name, starred once a control moved since it was loaded.
  const preset = useSyncExternalStore(presets.subscribe, () =>
    presets.edited() ? \`\${presets.get()}*\` : presets.get()
  );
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
      <span>{preset}</span>
      <ParameterField {...octaveField} />
      <ParameterField {...velocityField} />
      <Toggle {...holding}>Hold</Toggle>
      <Knob {...chorusKnob} editableValue />
      {synth.groups.map((group) => (
        <div aria-label={group.label} key={group.label} role="group">
          {group.parameters.includes(cutoff) ? <Filter /> : null}
          {group.parameters.includes(synth.parameter("attack")) ? <EnvelopeControl /> : null}
          {group.parameters
            .filter((each) => each !== cutoff && each !== resonance && each !== volume)
            .map((each) => (
              <Control control={each} key={each.id} />
            ))}
          {group.parameters.includes(volume) ? <Output /> : null}
        </div>
      ))}
      <Piano {...piano} />
    </div>
  );
}
`;
}
