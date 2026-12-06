import { choiceOn, nameOfSetting } from "@/lab/lib/search";
import type { Settings } from "@/lab/types";

/** `text` where `condition` holds, nothing otherwise. */
const when = (condition: unknown, text: string) => (condition ? text : "");

/** The kit, its pads and how they sound, as an app would write them for these settings. */
export function drumMachineCode(settings: Settings) {
  const confirm = when(settings.confirm, ', { confirm: "Strikes the pads" }');
  const guard = when(
    settings.cancel,
    `
pads.guard((target, details) => {
  if (details.source === "agent") {
    details.cancel();
  }
});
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
import { createAgent } from "@ui-sdk/web/agent";
import { drumKit } from "@/lib/drum-kit";
${midiImports}import { createModelAgent } from "@/models/agent";
import { createParameter } from "@/models/parameter";
import { createTrigger } from "@/models/trigger";
import { bindPadKeys, padKeysOf } from "@/models/trigger/computer-keys";
${midiBind}import { bindTrigger } from "@/models/web";
import { createKitSound } from "./kit-sound";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(pads);
agent.register(velocity);

bindTrigger(document.querySelector("audio-ui-pad"), pads);
bindPadKeys(document.body, { keys, trigger: pads, velocity });
`;
  }
  const views = settings.offscreen
    ? "  return null;"
    : `  const { pads: bound } = useTrigger(pads);
  useEffect(() => bindPadKeys(document.body, { keys, trigger: pads, velocity }), []);
  return (
    <Pad {...bound} columns={3}>
      {pads.spec.pads.map((pad) => (
        <PadItem key={pad.id} value={pad.id}>
          {pad.label}
        </PadItem>
      ))}
    </Pad>
  );`;
  return `import { createAgent } from "@ui-sdk/react/agent";
import { useEffect } from "react";
import { Pad, PadItem } from "@/components/audio-ui/pad/react";
import { drumKit } from "@/lib/drum-kit";
${midiImports}import { createModelAgent } from "@/models/agent";
import { createParameter } from "@/models/parameter";
import { useTrigger } from "@/models/react";
import { createTrigger } from "@/models/trigger";
import { bindPadKeys, padKeysOf } from "@/models/trigger/computer-keys";
${midiBind}import { createKitSound } from "./kit-sound";

${head}
const agent = createModelAgent({ page: createAgent() });
agent.register(pads);
agent.register(velocity);

export function DrumMachine() {
${views}
}
`;
}
