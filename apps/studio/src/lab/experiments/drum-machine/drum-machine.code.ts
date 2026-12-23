import { KIT_IDS } from "@/lab/experiments/drum-machine/drum-machine.model";
import { choiceOn, chosen, nameOfSetting } from "@/lab/lib/search";
import type { Settings } from "@/lab/types";
import { BEAT_PRESET, BEATS, KIT_PRESET } from "@/lib/drum-machine";

/** `text` where `condition` holds, nothing otherwise. */
const when = (condition: unknown, text: string) => (condition ? text : "");

/** The arguments the kit is made with: the confirm, the kit and the beat the settings choose, the ones at their defaults left out. */
function argumentsOf(settings: Settings) {
  const kit = chosen(settings, "kit", KIT_IDS);
  const beat = chosen(
    settings,
    "beat",
    BEATS.map((each) => each.value)
  );
  const start = [
    when(beat !== BEAT_PRESET.default, `beat: "${beat}"`),
    when(kit !== KIT_PRESET.default, `kit: "${kit}"`),
  ].filter(Boolean);
  const confirm = when(settings.confirm, '"Strikes the pads"');
  return start.length > 0
    ? `${confirm || "undefined"}, { ${start.join(", ")} }`
    : confirm;
}

/** The kit, its sound and the agent, the same in React and on the web. */
function headOf(settings: Settings) {
  const guard = when(
    settings.cancel,
    `
// The agent's strikes and changes, refused: nothing sounds or moves.
const controls = pads.spec.pads.flatMap(({ id }) => {
  const row = controlsOf(id);
  return row ? [...row.controls.parameters, row.pan] : [];
});
for (const model of [pads, pattern, length, swing, chosen, kitPreset, beatPreset, ...controls]) {
  model.guard((_, details) => {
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
  return `// The registry's kit of nine pads, the pattern they play, its length and its swing, the pad chosen and each pad's controls, the transport and the recording, with their history.
const kit = createKit(${argumentsOf(settings)});
const { beatPreset, chosen, controlsOf, history, kitPreset, length, levels, meter, pads, pattern, recording, swing, transport, velocity } = kit;
${guard}
// Each pad's Drum Synth through its effects and its mix, the hats choking each other, the pad chosen metered.
const sound = createKitSound(kit.rack(), { context: () => webAudio.getContext(), levels });
followRows(sound, kit);
pads.onNote(sound.play);
// What the agent strikes said to a screen reader, the pads struck together at once.
sayNotes(pads);
followChoice(chosen, (id) => {
  sound.meter(id);
});
// Each step its pad at its velocity, on the audio clock, the off-beat sixteenths late by the swing; a stop takes back the hits not heard yet.
playPattern(sound, { pattern, swing, transport });
// The pad a person strikes is the one chosen.
choosePadsStruck({ chosen, pads });
${midiCode}
const agent = createModelAgent({ page: createAgent() });
for (const model of [pads, velocity, pattern, chosen, kitPreset, beatPreset, length, swing, transport, recording, levels]) {
  agent.register(model);
}
// The panel and the controls of the pad chosen, as it is chosen: the next step of the same call reaches them.
followChoice(chosen, (id) => {
  const { controls, pan } = controlsOf(id);
  const stops = [controls.panel, ...controls.parameters, pan].map((model) =>
    agent.register(model)
  );
  return () => stops.forEach((stop) => stop());
});
${when(
  !settings.offscreen,
  `
// Three rows of three from Q, by the keys' place.
const keys = padKeysOf(pads.spec.pads.map((pad) => pad.id), PAD_COLUMNS);
// The row whose velocities the grid draws: the pad chosen's.
const rowOf = (id) => pads.spec.pads.findIndex((pad) => pad.id === id);
`
)}`;
}

/** The imports of what the head binds, those only a view needs left out with no view. */
function importsOf(settings: Settings) {
  const seen = !settings.offscreen;
  const midi = choiceOn(settings, "midi") !== undefined;
  const kit = [
    "choosePadsStruck",
    "createKit",
    ...(seen
      ? ["LENGTHS", "PAD_COLUMNS", "panelOf", "playheadOf", "recordedStepsOf"]
      : []),
  ];
  return `import { ${kit.join(", ")} } from "@/lib/drum-machine";
import { createKitSound, followRows, playPattern } from "@/lib/drum-machine-sound";
${when(midi, 'import { createMidiInput } from "@/lib/engine/midi";\n')}import { createModelAgent } from "@/lib/models/agent";
${when(seen, 'import { bindTransportKeys } from "@/lib/models/arrangement/transport-keys";\n')}import { followChoice } from "@/lib/models/parameter";
${when(
  seen,
  `import { bindRecordingSteps } from "@/lib/models/recording/recording-steps";
import { bindPadKeys, padKeysOf } from "@/lib/models/trigger/computer-keys";
`
)}${when(midi, 'import { bindMidiKeys } from "@/lib/models/trigger/midi-keys";\n')}import { sayNotes } from "@/lib/models/trigger/said";
import { webAudio } from "@/lib/web-audio";`;
}

/** The drum machine as an app would write it for these settings: its kit, its sound, the agent and its views. */
export function drumMachineCode(settings: Settings) {
  if (settings.offscreen) {
    return `import { createAgent } from "@ui-sdk/react/agent";
${importsOf(settings)}

${headOf(settings)}
export function DrumMachine() {
  return null;
}
`;
  }
  return settings.web ? webCode(settings) : reactCode(settings);
}

/** The drum machine in React. */
function reactCode(settings: Settings) {
  return `import { createAgent } from "@ui-sdk/react/agent";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { HistoryButtons } from "@/components/audio-ui/history-buttons";
import { Pad, PadItem } from "@/components/audio-ui/pad";
import { ChoiceControl, NumberControl, VolumeControl } from "@/components/audio-ui/panel-controls";
import { ParameterField } from "@/components/audio-ui/parameter-field";
import { Sequencer } from "@/components/audio-ui/sequencer";
import { TransportBar } from "@/components/audio-ui/transport-bar";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
${importsOf(settings)}
import { useParameter, useSequence, useTrigger } from "@/lib/models/react";

${headOf(settings)}
// The panel of the pad chosen: a knob a control, its voice by its detents, the pad's meter beside the volume.
function PadPanel({ row }) {
  return (
    <div aria-label={row.controls.panel.label} role="group">
      {panelOf(row).flatMap((group) =>
        group.controls.map(({ kind, parameter }) => {
          if (kind === "volume") {
            return <VolumeControl key={parameter.id} levels={levels} volume={parameter} />;
          }
          const Control = kind === "choice" ? ChoiceControl : NumberControl;
          return <Control key={parameter.id} parameter={parameter} />;
        })
      )}
    </div>
  );
}

export function DrumMachine() {
  const panel = useRef<HTMLDivElement>(null);
  const { pads: bound } = useTrigger(pads);
  const { sequencer } = useSequence(pattern);
  const picked = String(useSyncExternalStore(chosen.subscribe, chosen.get));
  const row = controlsOf(picked);
  const { field: lengthField } = useParameter(length);
  const { field: swingField } = useParameter(swing);
  const { field: velocityField } = useParameter(velocity);
  // The step the transport plays.
  const playhead = useMemo(() => playheadOf(transport), []);
  // The pads' keys and the transport's over the page, and the hits being recorded marked on the grid.
  useEffect(() => {
    if (panel.current) {
      const stops = [
        bindPadKeys(panel.current, { keys, trigger: pads, velocity }),
        bindTransportKeys(panel.current, { meter, recording, transport }),
        bindRecordingSteps(panel.current, recording, recordedStepsOf({ pads, pattern })),
      ];
      return () => stops.forEach((stop) => stop());
    }
  }, []);
  return (
    <div ref={panel}>
      <TransportBar meter={meter} recording={recording} transport={transport} />
      <HistoryButtons history={history} />
      {/* Laid out as the computer's keys, right to left too. */}
      <Pad {...bound} columns={PAD_COLUMNS} dir="ltr">
        {pads.spec.pads.map((pad) => (
          <PadItem data-chosen={pad.id === picked ? "" : undefined} key={pad.id} value={pad.id}>
            {pad.label}
          </PadItem>
        ))}
      </Pad>
      {row ? <PadPanel key={picked} row={row} /> : null}
      {/* The pattern's length, with the lengths at hand, its swing, and the velocity the keys strike at. */}
      <ParameterField {...lengthField} />
      <ToggleGroup
        aria-label="Lengths at hand"
        deselectable={false}
        onValueChange={([steps]) => steps && length.set(Number(steps))}
        value={[String(lengthField.value)]}
      >
        {LENGTHS.map((steps) => (
          <ToggleGroupItem key={steps} value={String(steps)}>
            {steps}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <ParameterField {...swingField} />
      <ParameterField {...velocityField} />
      {/* Its time runs left to right, right to left too. */}
      <Sequencer
        {...sequencer}
        beatEvery={4}
        dir="ltr"
        shadeByVelocity
        source={playhead}
        velocityRow={rowOf(picked)}
      />
    </div>
  );
}
`;
}

/** The drum machine on the web, its custom elements bound to the same models. */
function webCode(settings: Settings) {
  return `import "@/components/audio-ui/knob/web";
import "@/components/audio-ui/meter/web";
import "@/components/audio-ui/pad/web";
import "@/components/audio-ui/parameter-field/element";
import "@/components/audio-ui/sequencer/web";
import { createAgent } from "@ui-sdk/web/agent";
import { transportBarElement } from "@/lab/experiments/transport-bar.web";
${importsOf(settings)}
import { bindParameter, bindSequence, bindTrigger } from "@/lib/models/web";

${headOf(settings)}
// The transport's bar at the head of the panel, its keys over the page, and the hits being recorded marked on the grid.
const panel = document.querySelector("#drum-machine");
panel.prepend(transportBarElement({ meter, recording, transport }).element);
bindTransportKeys(panel, { meter, recording, transport });
bindRecordingSteps(panel, recording, recordedStepsOf({ pads, pattern }));
// The pads, three to a row, as the computer's keys that strike them.
const pad = panel.querySelector("audio-ui-pad");
pad.setAttribute("columns", String(PAD_COLUMNS));
bindTrigger(pad, pads);
bindPadKeys(panel, { keys, trigger: pads, velocity });
// The panel of the pad chosen under the pads, drawn again as another is chosen: a knob a control, its voice by its detents, the pad's meter beside the volume.
followChoice(chosen, (id) => {
  const row = controlsOf(id);
  const group = document.createElement("div");
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", row.controls.panel.label);
  const stops = panelOf(row).flatMap(({ controls }) =>
    controls.map(({ kind, parameter }) => {
      const knob = document.createElement("audio-ui-knob");
      group.append(knob);
      return bindParameter(knob, parameter, kind === "choice" ? "travel" : "control");
    })
  );
  const meterElement = document.createElement("audio-ui-meter");
  Object.assign(meterElement, { max: 0, min: -60, source: levels.source });
  group.append(meterElement);
  pad.after(group);
  return () => {
    stops.forEach((stop) => stop());
    group.remove();
  };
});
// The grid, its playhead on the step playing, the velocities under the chosen pad's row.
const grid = panel.querySelector("audio-ui-sequencer");
grid.source = playheadOf(transport);
bindSequence(grid, pattern);
followChoice(chosen, (id) => {
  grid.setAttribute("velocity-row", String(rowOf(id)));
});
// Over it, the pattern's length with the lengths at hand, its swing, and the velocity the keys strike at.
const head = document.createElement("div");
for (const [parameter, unit] of [[length, "steps"], [swing, "%"], [velocity]]) {
  const field = document.createElement("audio-ui-parameter-field");
  field.setAttribute("label", parameter.label);
  if (unit) {
    field.setAttribute("unit", unit);
  }
  bindParameter(field, parameter, "field");
  head.append(field);
}
for (const steps of LENGTHS) {
  const button = document.createElement("button");
  button.textContent = String(steps);
  button.addEventListener("click", () => length.set(steps));
  head.append(button);
}
grid.before(head);
`;
}
