import { ORGAN_DRAWBARS } from "@/components/audio-ui/devices/organ/device";
import {
  INSTRUMENT_IDS,
  INSTRUMENTS,
  instrumentOf,
  presetNamesOf,
} from "@/lab/experiments/instrument/instrument.model";
import { choiceOn, chosen, nameOfSetting } from "@/lab/lib/search";
import type { Settings } from "@/lab/types";
import { INIT_PRESET } from "@/lib/models/device/presets";

/** A dash and the letter after it, in an instrument's id. */
const DASHED = /-(\w)/g;

/** An instrument's id as its module names it: `organ` for `organ`, `polySynth` for `poly-synth`. */
const camelOf = (id: string) =>
  id.replace(DASHED, (_, letter: string) => letter.toUpperCase());

/** `text` where `condition` holds, nothing otherwise. */
const when = (condition: unknown, text: string) => (condition ? text : "");

/** A call's options as code: `, { … }` with the ones given, or nothing. */
const optionsOf = (...entries: string[]) => {
  const given = entries.filter(Boolean);
  return when(given.length > 0, `, { ${given.join(", ")} }`);
};

/** Names as a sentence lists them: `a, b and c`. */
const LIST = new Intl.ListFormat("en-GB", { type: "conjunction" });

/** Names in the order an import lists them, case aside, the empty ones left out. */
const sorted = (names: string[]) =>
  names
    .filter(Boolean)
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));

/** The MIDI devices' part of the code for these settings, and its imports: nothing while they are off, the device alone that the settings name. */
function midiCodeOf(settings: Settings) {
  const choice = choiceOn(settings, "midi");
  if (choice === undefined) {
    return { code: "", imports: "" };
  }
  const device = choice === "all" ? undefined : nameOfSetting(choice);
  return {
    code: `
// The page's MIDI devices${when(device, `, ${device} alone (the others switched off, those plugged later too)`)}: their notes on the keys, their sustain pedal on Hold.
const midi = createMidiInput();
await midi.connect();
bindMidiKeys(midi, { ${when(device, `device: ${JSON.stringify(device)}, `)}hold, trigger: keys });
`,
    imports: `
import { bindMidiKeys } from "@/lib/models/trigger/midi-keys";
import { createMidiInput } from "@/lib/engine/midi";`,
  };
}

/** The instrument the settings choose, as its code names it: its device's module and exports, its preset, the kinds of control it has, its controls in no group. */
function chosenOf(settings: Settings) {
  const { device, id, presets } = instrumentOf(
    chosen(settings, "instrument", INSTRUMENT_IDS)
  );
  const name = camelOf(id);
  // The organ's drawbars, in no group, on faders.
  const drawbars = id === "organ";
  const faders = new Set<string>(
    drawbars ? ORGAN_DRAWBARS.map((each) => each.id) : []
  );
  const grouped = new Set([
    ...device.groups.flatMap((group) => group.parameters),
    ...faders,
  ]);
  const kindOf = (each: (typeof device.parameters)[number]) =>
    each.kind ?? "number";
  const first = (kind: string) =>
    device.parameters.find(
      (each) =>
        kindOf(each) === kind && each.id !== "volume" && !faders.has(each.id)
    )?.id;
  const preset = chosen(settings, "preset", presetNamesOf(id));
  const viewed = !settings.offscreen;
  return {
    asks: when(settings.confirm, 'confirm: "Plays and sets the synth"'),
    choice: first("choice"),
    device: `${name}Device`,
    drawbars,
    drawn: viewed && id === "poly-synth",
    id,
    knob: first("number"),
    label: device.name,
    loose: device.parameters
      .filter((each) => !grouped.has(each.id))
      .map((each) => each.label),
    poly: id === "poly-synth",
    preset,
    presetOf: `${name}Preset`,
    presets: when(
      presets.length > 0,
      `${id.toUpperCase().replaceAll("-", "_")}_PRESETS`
    ),
    started: preset !== INIT_PRESET,
    toggle: first("toggle"),
    viewed,
    web: Boolean(settings.web) && viewed,
  };
}

type Chosen = ReturnType<typeof chosenOf>;

/** The models every view binds, the same in React and on the web: the keys, the instrument's controls, its presets and levels, its sound and the agent. */
function headOf(settings: Settings, chosenOne: Chosen) {
  const { asks, label, preset, started } = chosenOne;
  const confirm = optionsOf(asks);
  const others = LIST.format(
    INSTRUMENTS.filter((each) => each.id !== chosenOne.id).map(
      (each) => each.device.name
    )
  );
  const presets = when(
    chosenOne.presets,
    `// Init and the ${label}'s presets${when(started, `, ${preset} loaded`)}: one loaded is one step of undo, which puts its name back too, and a control moved since marks it edited.
const presets = createDevicePresets(synth, ${chosenOne.presets}${optionsOf(asks, "history", when(started, `value: "${preset}"`))});
`
  );
  const envelope = when(
    chosenOne.drawn,
    `
// The envelope drawn from the synth's four stages: a handle at the attack's peak, one at the decay's end, one at the release's start, each time as wide as it lasts on one log scale, on the curves the engine plays.
const envelope = createDeviceEnvelope({
  attack: { constants: 4, parameter: synth.parameter("attack"), seconds: attackSeconds },
  decay: { constants: 3, parameter: synth.parameter("decay"), seconds: decaySeconds },
  release: { constants: 4, parameter: synth.parameter("release"), seconds: releaseSeconds },
  sustain: synth.parameter("sustain"),
});
`
  );
  const guard = when(
    settings.cancel,
    `
for (const model of [keys, ...synth.parameters]) {
  model.guard((target, details) => {
    if (details.source === "agent") {
      details.cancel();
    }
  });
}
`
  );
  return `const keys = createTrigger(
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
// The ${label}'s controls from its description, a parameter each, in its groups${when(started, `, at ${preset}'s sound`)}. The ${others} are built the same way from theirs: the bench's bar switches between them, the keys, the octave and the notes held staying.
const synth = createDeviceControls(${chosenOne.device}${optionsOf(asks, when(started, `state: ${chosenOne.presetOf}("${preset}")`))});
// A control's gesture is one step: history.undo() takes it back.
const history = createModelHistory();
for (const control of synth.parameters) {
  history.track(control);
}
${presets}// The instrument's output as it sounds: each channel's level and peak in dBFS, and its clip, held 3 s.
const levels = createLevels({ id: "output", label: "Output level" });
${envelope}${guard}
// What is struck, heard: a note let go kept while Hold is on.
bindSustain(keys, hold, (note) => engine.play(note));
// What the agent plays, said to a screen reader: a chord at once, "Held C4, E4 and G4".
sayNotes(keys);
// A control moved, heard on the notes sounding and the next.
synth.subscribe((state) => engine.update(state));
// The output measured every animation frame, an analyser per channel, published only when it changes.
levels.listen(engine.output);
${midiCodeOf(settings).code}
const agent = createModelAgent({ page: createAgent() });
for (const model of [keys, octave, velocity, hold, synth.panel, ${when(chosenOne.presets, "presets, ")}levels, ...synth.parameters]) {
  agent.register(model);
}
`;
}

/** The imports of the models the head binds. */
function modelImportsOf(settings: Settings, chosenOne: Chosen) {
  const { drawn, presets, viewed, web } = chosenOne;
  const exported = sorted([
    ...(drawn ? ["attackSeconds", "cutoffHertz", "decaySeconds"] : []),
    when(chosenOne.drawbars && viewed && !web, "ORGAN_DRAWBARS"),
    presets,
    chosenOne.device,
    when(chosenOne.started, chosenOne.presetOf),
    ...(drawn ? ["releaseSeconds", "resonanceDecibels"] : []),
  ]);
  return `import { ${exported.join(", ")} } from "@/components/audio-ui/devices/${chosenOne.id}/device";${when(
    drawn,
    `
import { biquadResponse } from "@/lib/engine/analysis";`
  )}
import { createModelAgent } from "@/lib/models/agent";
import { createDeviceControls } from "@/lib/models/device";${when(
    drawn,
    `
import { createDeviceEnvelope } from "@/lib/models/device/envelope";`
  )}${when(
    presets,
    `
import { createDevicePresets } from "@/lib/models/device/presets";`
  )}
import { createModelHistory } from "@/lib/models/history";
import { createParameter${when(viewed && !web, ", type Parameter")} } from "@/lib/models/parameter";
import { createLevels } from "@/lib/models/signal/levels";
import { createTrigger } from "@/lib/models/trigger";${when(
    viewed,
    `
import { bindComputerKeys } from "@/lib/models/trigger/computer-keys";`
  )}${midiCodeOf(settings).imports}
import { sayNotes } from "@/lib/models/trigger/said";
import { bindSustain } from "@/lib/models/trigger/sustain";`;
}

/** The instrument as an app would write it for these settings: its keys, the instrument's controls and presets, its bar, its sound and its views. */
export function instrumentCode(settings: Settings) {
  const chosenOne = chosenOf(settings);
  const head = headOf(settings, chosenOne);
  const models = modelImportsOf(settings, chosenOne);
  if (chosenOne.web) {
    return webCode(chosenOne, head, models);
  }
  if (!chosenOne.viewed) {
    return `import { createAgent } from "@ui-sdk/react/agent";
${models}

${head}
export function Instrument() {
  return null;
}
`;
  }
  return reactCode(chosenOne, head, models);
}

/** React's components for the instrument's controls: a knob for a number, a choice's knob with a detent per option, a toggle, the organ's drawbars on faders, and the poly synth's filter pad and envelope. */
function reactControlsOf({ drawbars, poly }: Chosen, kinds: Set<string>) {
  const choices = kinds.has("choice");
  const toggles = kinds.has("toggle");
  const several = choices || toggles;
  return `
function ${several ? "NumberControl" : "Control"}({ control }: { control: Parameter }) {
  const { control: knob } = useParameter(control);
  return <Knob {...knob} editableValue />;
}
${when(
  choices,
  `
// A choice on a knob, a detent and a tick per option.
function ChoiceControl({ control }: { control: Parameter }) {
  const { knob } = useChoice(control);
  return <Knob {...knob} editableValue />;
}
`
)}${when(
  toggles,
  `
// A switch on a toggle.
function ToggleControl({ control }: { control: Parameter }) {
  return <Toggle {...useToggle(control)}>{control.label}</Toggle>;
}
`
)}${when(
  several,
  `
function Control({ control }: { control: Parameter }) {
  const { kind } = control.descriptor;${when(
    choices,
    `
  if (kind === "choice") {
    return <ChoiceControl control={control} />;
  }`
  )}${when(
    toggles,
    `
  if (kind === "toggle") {
    return <ToggleControl control={control} />;
  }`
  )}
  return <NumberControl control={control} />;
}
`
)}${when(
  drawbars,
  `
// A drawbar on a fader, bound by its travel.
function FaderControl({ control }: { control: Parameter }) {
  const { travel } = useParameter(control);
  return <Fader {...travel} />;
}
`
)}${when(
  poly,
  `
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
`
)}`;
}

/** The instrument in React. */
function reactCode(chosenOne: Chosen, head: string, models: string) {
  const { drawbars, id, loose, poly, presets } = chosenOne;
  const kinds = new Set(
    instrumentOf(id).device.parameters.map((each) => each.kind ?? "number")
  );
  const hooks = sorted([
    when(kinds.has("choice"), "useChoice"),
    when(poly, "useEnvelope"),
    "useParameter",
    "useToggle",
    "useTrigger",
    when(poly, "useXY"),
  ]);
  const group = poly
    ? `
          {group.parameters.includes(cutoff) ? <Filter /> : null}
          {group.parameters.includes(synth.parameter("attack")) ? <EnvelopeControl /> : null}
          {group.parameters
            .filter((each) => each !== cutoff && each !== resonance)
            .map((each) => (
              <Control control={each} key={each.id} />
            ))}`
    : `
          {group.parameters.map((each) => (
            <Control control={each} key={each.id} />
          ))}`;
  return `import { createAgent } from "@ui-sdk/react/agent";
import { useEffect, useRef${when(presets, ", useSyncExternalStore")} } from "react";
${when(poly, 'import { Envelope } from "@/components/audio-ui/envelope";\n')}${when(drawbars, 'import { Fader } from "@/components/audio-ui/fader";\n')}import { Knob } from "@/components/audio-ui/knob";
import { Meter } from "@/components/audio-ui/meter";
import { ParameterField } from "@/components/audio-ui/parameter-field/react";
import { Piano } from "@/components/audio-ui/piano";
${when(poly, 'import { PlotPrimitive } from "@/components/audio-ui/plot";\nimport { XYPad } from "@/components/audio-ui/xypad";\n')}import { Toggle } from "@/components/ui/toggle";
${models}
import { ${hooks.join(", ")} } from "@/lib/models/react";

${head}${when(
  poly,
  `const cutoff = synth.parameter("cutoff");
const resonance = synth.parameter("resonance");
`
)}${when(
  drawbars,
  `// The drawbars, in no group: a fader each, in a row of their own before the groups.
const drawbars = ORGAN_DRAWBARS.map(({ id }) => synth.parameter(id));
`
)}${when(
  loose.length > 0,
  `// The controls in no group, before the groups: ${loose.join(", ")}.
const grouped = new Set([...synth.groups.flatMap((group) => group.parameters)${when(drawbars, ", ...drawbars")}]);
const others = synth.parameters.filter((control) => !grouped.has(control));
`
)}${reactControlsOf(chosenOne, kinds)}
function OutputMeter() {
  // Beside the volume's knob: each channel's level and peak drawn from the levels' source, never a render, the clip lit.
  return <Meter aria-label={levels.label} max={0} min={-60} source={levels.source} warnThreshold={-6} />;
}

export function Instrument() {
  const { piano } = useTrigger(keys);
  const { field: octaveField } = useParameter(octave);
  const { field: velocityField } = useParameter(velocity);
  const holding = useToggle(hold);${when(
    presets,
    `
  // The preset's name, starred once a control moved since it was loaded.
  const preset = useSyncExternalStore(presets.subscribe, () =>
    presets.edited() ? \`\${presets.get()}*\` : presets.get()
  );`
  )}
  const panel = useRef<HTMLDivElement>(null);
  // The row from A plays an octave, Z and X move it, C and V the velocity.
  useEffect(
    () => bindComputerKeys(panel.current, { octave, trigger: keys, velocity }),
    []
  );
  return (
    <div ref={panel}>${when(presets, "\n      <span>{preset}</span>")}
      <ParameterField {...octaveField} />
      <ParameterField {...velocityField} />
      <Toggle {...holding}>Hold</Toggle>${when(
        drawbars,
        `
      <div aria-label="Drawbars" role="group">
        {drawbars.map((each) => (
          <FaderControl control={each} key={each.id} />
        ))}
      </div>`
      )}${when(
        loose.length > 0,
        `
      {others.map((each) => (
        <Control control={each} key={each.id} />
      ))}`
      )}
      {synth.groups.map((group) => (
        <div aria-label={group.label} key={group.label} role="group">${group}
          {group.parameters.includes(synth.parameter("volume")) ? <OutputMeter /> : null}
        </div>
      ))}
      <Piano {...piano} />
    </div>
  );
}
`;
}

/** The poly synth's filter pad and envelope on the web. */
const WEB_POLY_SYNTH = `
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
bindEnvelope(document.querySelector("audio-ui-envelope"), envelope, history);`;

/** The instrument on the web, its custom elements bound to the same models. */
function webCode(chosenOne: Chosen, head: string, models: string) {
  const { choice, drawbars, knob, poly, toggle } = chosenOne;
  const binds = sorted([
    when(poly, "bindEnvelope"),
    "bindParameter",
    "bindToggle",
    "bindTrigger",
    when(poly, "bindXY"),
  ]);
  const elements = sorted([
    when(poly, "envelope"),
    when(drawbars, "fader"),
    "knob",
    "meter",
    "piano",
    when(poly, "plot"),
    when(poly, "xypad"),
  ]);
  return `import "@ui-sdk/web/toggle";
${elements.map((name) => `import "@/components/audio-ui/${name}/web";`).join("\n")}
import { createAgent } from "@ui-sdk/web/agent";
import { parameterField } from "@/components/audio-ui/parameter-field/web";
${models}
import { ${binds.join(", ")} } from "@/lib/models/web";

${head}${when(
  chosenOne.presets,
  `// The preset's name in the bar, starred once a control moved since it was loaded.
const presetName = document.querySelector("#preset");
presets.subscribe(() => {
  presetName.textContent = presets.edited() ? \`\${presets.get()}*\` : presets.get();
});
`
)}const octaveField = parameterField("Octave");
const velocityField = parameterField("Velocity");
document.querySelector(".bar").append(octaveField, velocityField);
bindParameter(octaveField, octave, "field");
bindParameter(velocityField, velocity, "field");
bindToggle(document.querySelector("#hold"), hold);

// The panel: an <audio-ui-knob editable data-control="${knob}"> for each number.
for (const knob of document.querySelectorAll("[data-control]")) {
  bindParameter(knob, synth.parameter(knob.dataset.control));
}${when(
    choice,
    `
// A choice on a knob by its place, <audio-ui-knob data-choice="${choice}">, a detent and a tick per option.
for (const knob of document.querySelectorAll("[data-choice]")) {
  bindParameter(knob, synth.parameter(knob.dataset.choice), "travel");
}`
  )}${when(
    toggle,
    `
// A switch on a <ui-toggle data-toggle="${toggle}">.
for (const button of document.querySelectorAll("[data-toggle]")) {
  bindToggle(button, synth.parameter(button.dataset.toggle));
}`
  )}${when(
    drawbars,
    `
// The drawbars: an <audio-ui-fader data-drawbar="${ORGAN_DRAWBARS[0].id}"> each, bound by its travel, in a row of their own before the groups.
for (const fader of document.querySelectorAll("[data-drawbar]")) {
  bindParameter(fader, synth.parameter(fader.dataset.drawbar), "travel");
}`
  )}${when(poly, WEB_POLY_SYNTH)}
// The output: an <audio-ui-meter max="0" min="-60" scale="iec" warn-threshold="-6"> beside the volume's knob, drawn from the levels' source, never a render.
document.querySelector("audio-ui-meter").source = levels.source;
bindTrigger(document.querySelector("audio-ui-piano"), keys);

// The row from A plays an octave, Z and X move it, C and V the velocity.
bindComputerKeys(document.body, { octave, trigger: keys, velocity });
`;
}
