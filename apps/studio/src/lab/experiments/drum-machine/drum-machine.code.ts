import { choiceOn, nameOfSetting } from "@/lab/lib/search";
import type { Settings } from "@/lab/types";

/** `text` where `condition` holds, nothing otherwise. */
const when = (condition: unknown, text: string) => (condition ? text : "");

/** The kit, its pads, how they sound and the pattern, as an app would write them for these settings. */
export function drumMachineCode(settings: Settings) {
  const confirm = when(settings.confirm, ', { confirm: "Strikes the pads" }');
  const guard = when(
    settings.cancel,
    `
for (const model of [pads, pattern, chosen]) {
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
// The pattern: a bar of sixteenths, a row per pad; each change is one step of undo.
const pattern = createSequence(
  {
    id: "pattern",
    kind: "steps",
    label: "Pattern",
    lanes: pads.spec.pads.map((pad) => ({ id: pad.id, label: pad.label })),
    length: 4,
    step: 0.25,
  }${confirm}
);
const history = createModelHistory();
history.track(pattern);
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
${guard}
// Each pad's Drum Synth, through its pan and its room, the hats choking each other.
const sound = createKitSound(kit);
pads.onNote(sound.play);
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
    `import { bindMidiKeys } from "@/models/trigger/midi-keys";
`
  );
  if (settings.web && !settings.offscreen) {
    return `import "@/components/audio-ui/pad/web";
import "@/components/audio-ui/sequencer/web";
import { createAgent } from "@ui-sdk/web/agent";
import { drumKit } from "@/lib/drum-kit";
${midiImports}import { createModelAgent } from "@/models/agent";
import { createModelHistory } from "@/models/history";
import { createParameter } from "@/models/parameter";
import { createSequence } from "@/models/sequence";
import { createTrigger } from "@/models/trigger";
import { bindPadKeys, padKeysOf } from "@/models/trigger/computer-keys";
${midiBind}import { bindSequence, bindTrigger } from "@/models/web";
import { createKitSound } from "./kit-sound";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(pads);
agent.register(velocity);
agent.register(pattern);
agent.register(chosen);

bindTrigger(document.querySelector("audio-ui-pad"), pads);
bindPadKeys(document.body, { keys, trigger: pads, velocity });
// The grid, the velocities under the chosen pad's row.
const grid = document.querySelector("audio-ui-sequencer");
bindSequence(grid, pattern);
const choose = (id) => {
  grid.setAttribute("velocity-row", String(pads.spec.pads.findIndex((pad) => pad.id === id)));
};
choose(chosen.get());
chosen.subscribe(choose);
`;
  }
  const views = settings.offscreen
    ? "  return null;"
    : `  const { pads: bound } = useTrigger(pads);
  const { sequencer } = useSequence(pattern);
  const picked = useSyncExternalStore(chosen.subscribe, chosen.get);
  useEffect(() => bindPadKeys(document.body, { keys, trigger: pads, velocity }), []);
  return (
    <div className="flex">
      <Pad {...bound} columns={3}>
        {pads.spec.pads.map((pad) => (
          <PadItem data-chosen={pad.id === picked ? "" : undefined} key={pad.id} value={pad.id}>
            {pad.label}
          </PadItem>
        ))}
      </Pad>
      <Sequencer
        {...sequencer}
        beatEvery={4}
        shadeByVelocity
        velocityRow={pads.spec.pads.findIndex((pad) => pad.id === picked)}
      />
    </div>
  );`;
  return `import { createAgent } from "@ui-sdk/react/agent";
import { useEffect, useSyncExternalStore } from "react";
import { Pad, PadItem } from "@/components/audio-ui/pad/react";
import { Sequencer } from "@/components/audio-ui/sequencer/react";
import { drumKit } from "@/lib/drum-kit";
${midiImports}import { createModelAgent } from "@/models/agent";
import { createModelHistory } from "@/models/history";
import { createParameter } from "@/models/parameter";
import { useSequence, useTrigger } from "@/models/react";
import { createSequence } from "@/models/sequence";
import { createTrigger } from "@/models/trigger";
import { bindPadKeys, padKeysOf } from "@/models/trigger/computer-keys";
${midiBind}import { createKitSound } from "./kit-sound";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(pads);
agent.register(velocity);
agent.register(pattern);
agent.register(chosen);

export function DrumMachine() {
${views}
}
`;
}
