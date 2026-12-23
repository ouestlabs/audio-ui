import {
  INSTRUMENT_IDS,
  presetNamesOf,
} from "@/lab/experiments/instrument/instrument.model";
import { choiceOn, chosen, nameOfSetting } from "@/lab/lib/search";
import type { Settings } from "@/lab/types";
import { INSTRUMENT } from "@/lib/instrument-controls";
import { INIT_PRESET } from "@/lib/models/device/presets";

/** The confirm of the bench, as its code gives it. */
const CONFIRM = '"Plays and sets the synth"';

/** The MIDI devices' part of the code for these settings, and its imports: nothing while they are off, the device alone that the settings name. */
function midiCodeOf(settings: Settings) {
  const choice = choiceOn(settings, "midi");
  if (choice === undefined) {
    return { code: "", imports: "" };
  }
  const device = choice === "all" ? undefined : nameOfSetting(choice);
  const alone = device
    ? `, ${device} alone (the others switched off, those plugged later too)`
    : "";
  const named = device ? `device: ${JSON.stringify(device)}, ` : "";
  return {
    code: `
// The page's MIDI devices${alone}: their notes on the keys, their sustain pedal on Hold.
const midi = createMidiInput();
await midi.connect();
bindMidiKeys(midi, { ${named}hold, trigger: keys });
`,
    imports: `
import { createMidiInput } from "@/lib/engine/midi";
import { bindMidiKeys } from "@/lib/models/trigger/midi-keys";`,
  };
}

/** The arguments the bench's models are made with: the confirm, the instrument playing and its preset, the ones at their defaults left out. */
function argumentsOf(settings: Settings) {
  const id = chosen(settings, "instrument", INSTRUMENT_IDS);
  const preset = chosen(settings, "preset", presetNamesOf(id));
  const confirm = settings.confirm ? CONFIRM : "undefined";
  let playing = settings.confirm ? CONFIRM : "";
  if (id !== INSTRUMENT.default) {
    playing = `${confirm}, "${id}"`;
  }
  const loaded = preset === INIT_PRESET ? "" : `, ${JSON.stringify(preset)}`;
  return { playing, synths: `${confirm}, "${id}"${loaded}` };
}

/** The models every view binds, the same in React and on the web: what is played, the instruments' controls, their sound and the agent. */
function headOf(settings: Settings) {
  const { playing, synths } = argumentsOf(settings);
  const refused = settings.cancel
    ? `
// The agent's strikes and changes, refused: nothing sounds or moves.
const refuse = (_, details) => {
  if (details.source === "agent") {
    details.cancel();
  }
};
keys.guard(refuse);
instrument.guard(refuse);
followInstrument(instrument, synths, ({ controls }) => {
  const stops = controls.parameters.map((parameter) => parameter.guard(refuse));
  return () => stops.forEach((stop) => stop());
});
`
    : "";
  return `// What is played, and with what: the instrument chosen of the five, its keys, the octave and the velocity of the computer's keys, and Hold.
const { hold, instrument, keys, octave, velocity } = createPlaying(${playing});
// Each instrument's controls, presets and undo, made the first time it is chosen and kept.
const synths = createSynths(${synths});
// The output as it sounds: each channel's level and peak in dBFS, and its clip, held 3 s.
const levels = createLevels({ id: "output", label: "Output level" });
const sound = createInstrumentSound(levels, () => webAudio.getContext());
// What is struck, heard: a note let go kept while Hold is on.
bindSustain(keys, hold, sound.play);
// What the agent plays, said to a screen reader: a chord at once, "Held C4, E4 and G4".
sayNotes(keys);
// The instrument chosen plays at once, the notes sounding going on it; a control moved is heard on them and the next.
followInstrument(instrument, synths, (synth) => {
  sound.use(synth.id, synth.controls.state());
  return synth.controls.subscribe(sound.update);
});
${midiCodeOf(settings).code}${refused}
const agent = createModelAgent({ page: createAgent() });
for (const model of [instrument, keys, octave, velocity, hold, levels]) {
  agent.register(model);
}
// The panel, the presets and the controls of the instrument playing, the next's as soon as it is chosen.
followInstrument(instrument, synths, ({ controls, presets }) => {
  const stops = [controls.panel, presets, ...controls.parameters].map((model) =>
    agent.register(model)
  );
  return () => stops.forEach((stop) => stop());
});
`;
}

/** The imports of the models the head binds, `more` from the instrument's controls beside its own. */
function modelImportsOf(settings: Settings, more: readonly string[] = []) {
  const controls = [
    "createPlaying",
    "createSynths",
    "followInstrument",
    ...more,
  ];
  const keys = settings.offscreen
    ? ""
    : `
import { bindComputerKeys } from "@/lib/models/trigger/computer-keys";`;
  return `import { ${controls.join(", ")} } from "@/lib/instrument-controls";
import { createInstrumentSound } from "@/lib/instrument-sound";
import { createModelAgent } from "@/lib/models/agent";
import { createLevels } from "@/lib/models/signal/levels";${keys}${midiCodeOf(settings).imports}
import { sayNotes } from "@/lib/models/trigger/said";
import { bindSustain } from "@/lib/models/trigger/sustain";
import { webAudio } from "@/lib/web-audio";`;
}

/** The instrument as an app would write it for these settings: its keys, the instruments' controls and presets, its sound, its bar and its views. */
export function instrumentCode(settings: Settings) {
  if (settings.offscreen) {
    return `import { createAgent } from "@ui-sdk/react/agent";
${modelImportsOf(settings)}

${headOf(settings)}
export function Instrument() {
  return null;
}
`;
  }
  return settings.web ? webCode(settings) : reactCode(settings);
}

/** The instrument in React. */
function reactCode(settings: Settings) {
  return `import { createAgent } from "@ui-sdk/react/agent";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { ChoiceMenu } from "@/components/audio-ui/choice-menu";
import { HistoryButtons } from "@/components/audio-ui/history-buttons";
import { InstrumentPanel } from "@/components/audio-ui/instrument-panel";
import { ParameterField } from "@/components/audio-ui/parameter-field";
import { Piano } from "@/components/audio-ui/piano";
import { Toggle } from "@/components/ui/toggle";
${modelImportsOf(settings)}
import { useParameter, useToggle, useTrigger } from "@/lib/models/react";

${headOf(settings)}
// The preset's name, starred once a control moved since it was loaded.
function PresetName({ presets }) {
  const preset = useSyncExternalStore(presets.subscribe, () =>
    presets.edited() ? \`\${presets.get()}*\` : presets.get()
  );
  return <span>{preset}</span>;
}

export function Instrument() {
  const { piano } = useTrigger(keys);
  const { field: octaveField } = useParameter(octave);
  const { field: velocityField } = useParameter(velocity);
  const holding = useToggle(hold);
  // The instrument playing: its panel, its presets and its undo.
  const id = useSyncExternalStore(instrument.subscribe, instrument.get);
  const synth = synths.get(String(id));
  const panel = useRef<HTMLDivElement>(null);
  // The row from A plays an octave, Z and X move it, C and V the velocity.
  useEffect(
    () => bindComputerKeys(panel.current, { octave, trigger: keys, velocity }),
    []
  );
  return (
    <div ref={panel}>
      <ChoiceMenu parameter={instrument} />
      <PresetName presets={synth.presets} />
      <ParameterField {...octaveField} />
      <ParameterField {...velocityField} />
      <Toggle {...holding}>Hold</Toggle>
      <HistoryButtons history={synth.history} />
      {/* Its sections from its description: the poly synth's filter pad and envelope, the organ's drawbars on faders, a knob per other control, the output's meter beside the volume's. */}
      <InstrumentPanel levels={levels} synth={synth} />
      <Piano {...piano} />
    </div>
  );
}
`;
}

/** The instrument on the web, its custom elements bound to the same models. */
function webCode(settings: Settings) {
  return `import "@ui-sdk/web/toggle";
import "@/components/audio-ui/envelope/web";
import "@/components/audio-ui/fader/web";
import "@/components/audio-ui/knob/web";
import "@/components/audio-ui/meter/web";
import "@/components/audio-ui/parameter-field/element";
import "@/components/audio-ui/piano/web";
import "@/components/audio-ui/plot/web";
import "@/components/audio-ui/xypad/web";
import { createAgent } from "@ui-sdk/web/agent";
${modelImportsOf(settings, ["filterResponse", "RESPONSE_AXES", "sectionsOf"])}
import { bindEnvelope, bindParameter, bindToggle, bindTrigger, bindXY } from "@/lib/models/web";

${headOf(settings)}
const [octaveField, velocityField] = ["Octave", "Velocity"].map((label) => {
  const field = document.createElement("audio-ui-parameter-field");
  field.setAttribute("label", label);
  return field;
});
document.querySelector(".bar").append(octaveField, velocityField);
bindParameter(octaveField, octave, "field");
bindParameter(velocityField, velocity, "field");
bindToggle(document.querySelector("#hold"), hold);
bindTrigger(document.querySelector("audio-ui-piano"), keys);

// A control by its kind: a switch on a toggle, a choice on a knob by its place, a detent and a tick per option, a number on a knob.
const controlOf = (parameter) => {
  const { kind } = parameter.descriptor;
  if (kind === "toggle") {
    const toggle = document.createElement("ui-toggle");
    return [toggle, bindToggle(toggle, parameter)];
  }
  const knob = document.createElement("audio-ui-knob");
  knob.editable = true;
  return [knob, bindParameter(knob, parameter, kind === "choice" ? "travel" : "control")];
};
// An organ's drawbar on a fader, bound by its travel.
const faderOf = (parameter) => {
  const fader = document.createElement("audio-ui-fader");
  return [fader, bindParameter(fader, parameter, "travel")];
};
// The poly synth's filter: the cutoff across, the resonance up, a drag one gesture of both and one step of undo, over its response as the synth plays it.
const filterOf = ({ cutoff, resonance }, history) => {
  const plot = document.createElement("audio-ui-plot");
  const curve = document.createElement("audio-ui-plot-curve");
  Object.assign(plot, RESPONSE_AXES);
  plot.append(curve);
  const pad = document.createElement("audio-ui-xypad");
  const draw = () => {
    curve.fn = filterResponse(cutoff.get(), resonance.get());
  };
  draw();
  const frame = document.createElement("div");
  frame.append(plot, pad);
  const stops = [bindXY(pad, cutoff, resonance, history), cutoff.subscribe(draw), resonance.subscribe(draw)];
  return [frame, () => stops.forEach((stop) => stop())];
};
// Its envelope: a drag sets its point's stages in one gesture, and one step of undo.
const envelopeOf = (envelope, history) => {
  const element = document.createElement("audio-ui-envelope");
  return [element, bindEnvelope(element, envelope, history)];
};
// The output's meter beside the volume's knob, drawn from the levels' source, never a render.
const meterOf = () => {
  const meter = document.createElement("audio-ui-meter");
  Object.assign(meter, { max: 0, min: -60, scale: "iec", source: levels.source, warnThreshold: -6 });
  return [meter, () => undefined];
};

// The panel of the instrument playing, drawn from its sections.
const panel = document.querySelector("#panel");
followInstrument(instrument, synths, (synth) => {
  const drawn = sectionsOf(synth).map((section) => {
    const group = document.createElement("div");
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", section.label);
    const parts = [
      ...(section.pad ? [filterOf(section.pad, synth.history)] : []),
      ...(section.envelope ? [envelopeOf(section.envelope, synth.history)] : []),
      ...(section.faders ?? []).map(faderOf),
      ...section.parameters.map(controlOf),
      ...(section.volume ? [controlOf(section.volume), meterOf()] : []),
    ];
    group.append(...parts.map(([element]) => element));
    return { group, stops: parts.map(([, stop]) => stop) };
  });
  panel.replaceChildren(...drawn.map(({ group }) => group));
  return () => drawn.flatMap(({ stops }) => stops).forEach((stop) => stop());
});
// The preset's name in the bar, starred once a control moved since it was loaded.
const presetName = document.querySelector("#preset");
followInstrument(instrument, synths, ({ presets }) => {
  const show = () => {
    presetName.textContent = presets.edited() ? \`\${presets.get()}*\` : presets.get();
  };
  show();
  return presets.subscribe(show);
});

// The row from A plays an octave, Z and X move it, C and V the velocity.
bindComputerKeys(document.body, { octave, trigger: keys, velocity });
`;
}
