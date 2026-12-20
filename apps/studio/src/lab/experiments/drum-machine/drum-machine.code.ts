import { choiceOn, nameOfSetting } from "@/lab/lib/search";
import type { Settings } from "@/lab/types";

/** `text` where `condition` holds, nothing otherwise. */
const when = (condition: unknown, text: string) => (condition ? text : "");

/** The kit, its pads, how they sound, the pattern, its length and its swing, the transport playing it, the recording of the pads into it and the panel of the pad chosen, as an app would write them for these settings. */
export function drumMachineCode(settings: Settings) {
  const confirm = when(settings.confirm, ', { confirm: "Strikes the pads" }');
  const confirmOption = when(settings.confirm, 'confirm: "Strikes the pads", ');
  const guard = when(
    settings.cancel,
    `
const padControls = [...sounds.values()].flatMap(({ controls, pan }) => [
  ...controls.parameters,
  pan,
]);
for (const model of [pads, pattern, length, swing, chosen, ...padControls]) {
  model.guard((target, details) => {
    if (details.source === "agent") {
      details.cancel();
    }
  });
}
`
  );
  const midi = choiceOn(settings, "midi");
  const device =
    midi === undefined || midi === "all"
      ? ""
      : `device: ${JSON.stringify(nameOfSetting(midi))}, `;
  const midiCode = when(
    midi !== undefined,
    `
// A MIDI device strikes the pads by their General MIDI notes.
const midi = createMidiInput();
await midi.connect();
bindMidiKeys(midi, { ${device}trigger: pads });
`
  );
  const head = `const kit = drumKit("kit");
const pads = createTrigger(
  {
    id: "pads",
    kind: "pads",
    label: "Pads",
    pads: kit.chains.map((chain) => ({
      id: chain.id,
      label: chain.name,
      note: chain.pad?.note,
    })),
  }${confirm}
);
const velocity = createParameter(
  { id: "velocity", label: "Velocity", min: 1, max: 127, step: 1, default: 100 }${confirm}
);
// The bars the pattern and the transport count in, as long as the pattern.
const meter = createMeter({ length: 4 });
// The pattern: a bar of sixteenths, a row per pad; each change is one step of undo.
const pattern = createSequence(
  {
    id: "pattern",
    kind: "steps",
    label: "Pattern",
    lanes: pads.spec.pads.map((pad) => ({ id: pad.id, label: pad.label })),
    length: 4,
    step: 0.25,
  },
  { ${confirmOption}lengthChanges: meter.subscribe, places: meter }
);
// How long it is, 16 or 32 steps, and how late its off-beat sixteenths play.
const length = createParameter(
  {
    id: "length",
    kind: "choice",
    label: "Length",
    default: "16",
    options: [
      { label: "16 steps", value: "16" },
      { label: "32 steps", value: "32" },
    ],
  }${confirm}
);
const swing = createParameter(
  { id: "swing", label: "Swing", min: 0, max: 100, step: 1, default: 0, unit: "%" }${confirm}
);
const history = createModelHistory();
for (const model of [pattern, length, swing]) {
  history.track(model);
}
// Each pad's sound as controls, from where the kit has it: its Drum Synth's and its pan, each change one step of undo.
const sounds = new Map(
  kit.chains.map((chain) => {
    const controls = createDeviceControls(drumSynthDevice, {
      ${confirmOption}id: chain.id,
      label: \`\${chain.name}, Drum Synth\`,
      state: chain.devices.find((device) => device.instrument).state,
    });
    const pan = createParameter(
      { id: \`\${chain.id}.pan\`, label: "Pan", min: -1, max: 1, step: 0.01, default: 0, anchor: 0, format: formatPan },
      { ${confirmOption}value: chain.mix?.pan ?? 0 }
    );
    for (const parameter of [...controls.parameters, pan]) {
      history.track(parameter);
    }
    return [chain.id, { controls, pan }];
  })
);
// The pad whose velocities the grid draws under its row: the last one a person struck on the pads.
const chosen = createParameter(
  {
    id: "chosen",
    kind: "choice",
    label: "Chosen pad",
    default: pads.spec.pads[0].id,
    options: pads.spec.pads.map((pad) => ({ label: pad.label, value: pad.id })),
  }${confirm}
);
pads.onNote((event) => {
  const struck = event.reason === "press" || event.reason === "keyboard";
  if (event.type === "on" && event.source !== "agent" && struck) {
    chosen.set(event.target);
  }
});
// What plays the pattern: a transport looping its bars.
const transport = createTransport({ meter });
transport.loop(0, 4);
// The bars follow the length; a shortening takes the second bar's steps away, in the same step of undo.
length.subscribe((change) => {
  const beats = Number(length.get()) * 0.25;
  if (change.type === "change") {
    meter.set({ ...meter.get(), length: beats });
    transport.loop(0, beats);
  } else if (change.reason !== "undo" && change.reason !== "redo") {
    const past = pattern.get().filter((step) => step.start >= beats);
    history.join(() =>
      pattern.edit(past.map((step) => ({ id: step.id, type: "remove" })))
    );
  }
});
// Kits and beats to start from (./kit): one chosen loads its sounds or its steps, in the same step of undo; the link keeps them.
const kitPreset = createParameter(
  { id: "kit", kind: "choice", label: "Kit", default: "studio", options: KITS }${confirm}
);
const beatPreset = createParameter(
  { id: "beat", kind: "choice", label: "Beat", default: "backbeat", options: BEATS }${confirm}
);
history.track(kitPreset);
history.track(beatPreset);
const loads = (change) =>
  change.type === "commit" && change.reason !== "undo" && change.reason !== "redo";
kitPreset.subscribe((change) => {
  if (loads(change)) {
    history.join(() => loadKit(sounds, kitPreset.get()));
  }
});
beatPreset.subscribe((change) => {
  if (loads(change)) {
    const beat = BEATS.find((each) => each.value === beatPreset.get());
    history.join(() => {
      length.set(beat.length);
      return pattern.set(beat.items);
    });
  }
});
// The pads struck while it plays, recorded: each hit on the step nearest it, a pass round the loop one step of undo.
const recording = createNoteRecording({
  editsOf: stepsRecorded(pattern),
  hits: true,
  input: padInputOf(pads),
  label: "Pattern recording",
  sequence: pattern,
  transport,
});
// What marks the hits being recorded on the grid: a note's row is its pad's.
const recorded = {
  length: pattern.length,
  rowOf: (pitch) => pads.spec.pads.find((pad) => pad.note === pitch)?.label,
  step: 0.25,
};
${guard}
// Each pad's Drum Synth, through its pan and its room, the hats choking each other, as its controls set it; the pad chosen metered after its pan.
const levels = createLevels({ id: "pad-level", label: "Pad level" });
const sound = createKitSound(kit, levels);
pads.onNote(sound.play);
// What the agent strikes said to a screen reader, the pads struck together at once.
sayNotes(pads);
followPadSounds(sound, sounds);
followChoice(chosen, (id) => {
  sound.meter(id);
});
// Each step its pad at its velocity, on the audio clock, the off-beat sixteenths late by the swing; a stop takes back the hits not heard yet.
playPattern(sound, { pattern, swing, transport });
${midiCode}
// Three rows of three from Q, by the keys' place.
const keys = padKeysOf(pads.spec.pads.map((pad) => pad.id), 3);
`;
  const midiImports = when(
    midi !== undefined,
    `import { createMidiInput } from "@/lib/engine/midi";
`
  );
  const midiBind = when(
    midi !== undefined,
    `import { bindMidiKeys } from "@/lib/models/trigger/midi-keys";
`
  );
  if (settings.web && !settings.offscreen) {
    return `import "@/components/audio-ui/pad/web";
import "@/components/audio-ui/sequencer/web";
import { createAgent } from "@ui-sdk/web/agent";
import "@ui-sdk/web/segmented-control";
import { drumSynthDevice } from "@/components/audio-ui/devices/drum-synth/device";
import {
  knobControl,
  volumeControl,
} from "@/lab/experiments/panel-controls.web";
import { transportBarElement } from "@/lab/experiments/transport-bar.web";
import { drumKit } from "@/lib/drum-kit";
import { formatPan } from "@/lib/engine/format";
${midiImports}import { createModelAgent } from "@/lib/models/agent";
import { bindTransportKeys } from "@/lib/models/arrangement/transport-keys";
import { createDeviceControls } from "@/lib/models/device";
import { createModelHistory } from "@/lib/models/history";
import { createMeter } from "@/lib/models/meter";
import { createParameter, followChoice } from "@/lib/models/parameter";
import { createNoteRecording } from "@/lib/models/recording";
import { createSequence } from "@/lib/models/sequence";
import { bindRecordingSteps } from "@/lib/models/recording/recording-steps";
import { createLevels } from "@/lib/models/signal/levels";
import { createTransport, stepSourceOf } from "@/lib/models/transport";
import { createTrigger } from "@/lib/models/trigger";
import { bindPadKeys, padKeysOf } from "@/lib/models/trigger/computer-keys";
import { sayNotes } from "@/lib/models/trigger/said";
${midiBind}import {
  bindChoice,
  bindParameter,
  bindSequence,
  bindTrigger,
} from "@/lib/models/web";
import { parameterField } from "@/components/audio-ui/parameter-field/web";
import { BEATS, KITS, loadKit, padInputOf, stepsRecorded } from "./kit";
import { createKitSound, followPadSounds, playPattern } from "./kit-sound";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(pads);
agent.register(velocity);
agent.register(pattern);
agent.register(chosen);
agent.register(kitPreset);
agent.register(beatPreset);
agent.register(length);
agent.register(swing);
agent.register(transport);
agent.register(recording);
agent.register(levels);
// The panel and the controls of the pad chosen, as it is chosen: the next step of the same call reaches them.
followChoice(chosen, (id) => {
  const { controls, pan } = sounds.get(id);
  const stops = [controls.panel, ...controls.parameters, pan].map((model) =>
    agent.register(model)
  );
  return () => stops.forEach((stop) => stop());
});

// The transport bar at the head of the panel, its keys over the page.
const panel = document.querySelector("#drum-machine");
const bar = transportBarElement({ meter, recording, transport });
panel.prepend(bar.element);
bindTransportKeys(panel, { meter, recording, transport });
bindRecordingSteps(panel, recording, recorded);
bindTrigger(document.querySelector("audio-ui-pad"), pads);
bindPadKeys(document.body, { keys, trigger: pads, velocity });
// The panel of the pad chosen under the pads, drawn again as another is chosen: a knob a control, its voice by its detents, the pad's meter beside the volume.
followChoice(chosen, (id) => {
  const { controls, pan } = sounds.get(id);
  const made = [
    ...["voice", "tune", "decay", "tone", "snap"].map((name) =>
      knobControl(controls.parameter(name))
    ),
    knobControl(pan),
    volumeControl(controls.parameter("volume"), levels),
  ];
  const panel = document.createElement("div");
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", controls.panel.label);
  panel.append(...made.map((each) => each.element));
  document.querySelector("audio-ui-pad").after(panel);
  return () => {
    for (const each of made) {
      each.stop();
    }
    panel.remove();
  };
});
// The grid, its playhead on the step playing, the velocities under the chosen pad's row.
const grid = document.querySelector("audio-ui-sequencer");
bindSequence(grid, pattern);
// Over it, the pattern's head: its length on ui-sdk's segmented control, its swing in a field.
const segmented = document.createElement("ui-segmented-control");
segmented.innerHTML =
  '<ui-segmented-control-indicator></ui-segmented-control-indicator><ui-segmented-control-item value="16">16 steps</ui-segmented-control-item><ui-segmented-control-item value="32">32 steps</ui-segmented-control-item>';
bindChoice(segmented, length);
const swingField = parameterField(swing.label, { unit: "%" });
bindParameter(swingField, swing, "field");
grid.before(segmented, swingField);
grid.source = stepSourceOf(transport, 0.25);
const choose = (id) => {
  grid.setAttribute("velocity-row", String(pads.spec.pads.findIndex((pad) => pad.id === id)));
};
choose(chosen.get());
chosen.subscribe(choose);
`;
  }
  const views = settings.offscreen
    ? "  return null;"
    : `  const panel = useRef<HTMLDivElement>(null);
  const { pads: bound } = useTrigger(pads);
  const { sequencer } = useSequence(pattern);
  const picked = useSyncExternalStore(chosen.subscribe, chosen.get);
  const sound = sounds.get(picked);
  useEffect(() => bindPadKeys(document.body, { keys, trigger: pads, velocity }), []);
  // The transport's keys over the page, and the hits being recorded marked on the grid.
  useEffect(() => {
    if (panel.current) {
      const stops = [
        bindTransportKeys(panel.current, { meter, recording, transport }),
        bindRecordingSteps(panel.current, recording, recorded),
      ];
      return () => stops.forEach((stop) => stop());
    }
  }, []);
  // The playhead, the step playing.
  const playhead = useMemo(() => stepSourceOf(transport, 0.25), []);
  const { options, segmented } = useChoice(length);
  const { field } = useParameter(swing);
  return (
    <div ref={panel}>
      <TransportBar meter={meter} recording={recording} transport={transport} />
      <div className="flex">
        <div>
          {/* Laid out as the computer's keys, right to left too. */}
          <Pad {...bound} columns={3} dir="ltr">
            {pads.spec.pads.map((pad) => (
              <PadItem data-chosen={pad.id === picked ? "" : undefined} key={pad.id} value={pad.id}>
                {pad.label}
              </PadItem>
            ))}
          </Pad>
          {/* The panel of the pad chosen: a knob a control, its voice by its detents, the pad's meter beside the volume. */}
          <div aria-label={sound.controls.panel.label} key={picked} role="group">
            <ChoiceControl parameter={sound.controls.parameter("voice")} />
            {["tune", "decay", "tone", "snap"].map((name) => (
              <NumberControl key={name} parameter={sound.controls.parameter(name)} />
            ))}
            <NumberControl parameter={sound.pan} />
            <VolumeControl levels={levels} volume={sound.controls.parameter("volume")} />
          </div>
        </div>
        <div>
          {/* The pattern's head: its length, 16 or 32 steps, and its swing. */}
          <SegmentedControl {...segmented}>
            <SegmentedControlIndicator />
            {options.map((option) => (
              <SegmentedControlItem key={option.value} value={option.value}>
                {option.label}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
          <ParameterField {...field} />
          {/* Its time runs left to right, right to left too. */}
          <Sequencer
            {...sequencer}
            dir="ltr"
            beatEvery={4}
            shadeByVelocity
            source={playhead}
            velocityRow={pads.spec.pads.findIndex((pad) => pad.id === picked)}
          />
        </div>
      </div>
    </div>
  );`;
  return `import { createAgent } from "@ui-sdk/react/agent";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { Pad, PadItem } from "@/components/audio-ui/pad";
import { ParameterField } from "@/components/audio-ui/parameter-field/react";
import { Sequencer } from "@/components/audio-ui/sequencer";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@/components/ui/segmented-control";
import { drumSynthDevice } from "@/components/audio-ui/devices/drum-synth/device";
import {
  ChoiceControl,
  NumberControl,
  VolumeControl,
} from "@/components/audio-ui/panel-controls";
import { TransportBar } from "@/components/audio-ui/transport-bar";
import { drumKit } from "@/lib/drum-kit";
import { formatPan } from "@/lib/engine/format";
${midiImports}import { createModelAgent } from "@/lib/models/agent";
import { bindTransportKeys } from "@/lib/models/arrangement/transport-keys";
import { createDeviceControls } from "@/lib/models/device";
import { createModelHistory } from "@/lib/models/history";
import { createMeter } from "@/lib/models/meter";
import { createParameter, followChoice } from "@/lib/models/parameter";
import { createNoteRecording } from "@/lib/models/recording";
import {
  useChoice,
  useParameter,
  useSequence,
  useTrigger,
} from "@/lib/models/react";
import { createSequence } from "@/lib/models/sequence";
import { bindRecordingSteps } from "@/lib/models/recording/recording-steps";
import { createLevels } from "@/lib/models/signal/levels";
import { createTransport, stepSourceOf } from "@/lib/models/transport";
import { createTrigger } from "@/lib/models/trigger";
import { bindPadKeys, padKeysOf } from "@/lib/models/trigger/computer-keys";
import { sayNotes } from "@/lib/models/trigger/said";
${midiBind}import { BEATS, KITS, loadKit, padInputOf, stepsRecorded } from "./kit";
import { createKitSound, followPadSounds, playPattern } from "./kit-sound";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(pads);
agent.register(velocity);
agent.register(pattern);
agent.register(chosen);
agent.register(kitPreset);
agent.register(beatPreset);
agent.register(length);
agent.register(swing);
agent.register(transport);
agent.register(recording);
agent.register(levels);
// The panel and the controls of the pad chosen, as it is chosen: the next step of the same call reaches them.
followChoice(chosen, (id) => {
  const { controls, pan } = sounds.get(id);
  const stops = [controls.panel, ...controls.parameters, pan].map((model) =>
    agent.register(model)
  );
  return () => stops.forEach((stop) => stop());
});

export function DrumMachine() {
${views}
}
`;
}
