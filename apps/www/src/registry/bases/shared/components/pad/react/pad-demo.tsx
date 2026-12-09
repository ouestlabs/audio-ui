import { useEffect, useMemo } from "react";
import { pageAgent } from "@/models/agent";
import { useTrigger } from "@/models/react";
import { createTrigger, type PadTriggerSpec } from "@/models/trigger";
import { Pad, PadItem } from "@/registry/bases/shared/audio-ui/elements/pad";
import { KIT } from "@/registry/lib/drums/drum-machine";
import { createKitSound } from "@/registry/lib/drums/drum-machine-sound";
import { webAudio } from "@/registry/lib/web-audio";

/** Four pads of the drum machine's kit, by their ids in it; the hats share a choke group. */
const PADS: PadTriggerSpec = {
  id: "drum-pads",
  kind: "pads",
  label: "Drum pads",
  pads: [
    { id: "kit-kick", label: "Kick" },
    { id: "kit-snare", label: "Snare" },
    { id: "kit-closed-hat", label: "Closed hat" },
    { id: "kit-open-hat", label: "Open hat" },
  ],
};

const HATS = new Set(["kit-closed-hat", "kit-open-hat"]);

/**
 * Four drum pads over the models: a strike, harder near the top, strikes a
 * trigger, which sounds the drum machine's kit. The closed hat cuts the open
 * one short, as on a drum machine. An agent strikes the same pads through
 * the page's agent.
 */
export default function PadDemo() {
  const pads = useMemo(() => createTrigger(PADS), []);
  const sound = useMemo(
    () => createKitSound(KIT, { context: () => webAudio.resume() }),
    []
  );
  useEffect(() => () => sound.dispose(), [sound]);
  useEffect(() => pads.onNote(sound.play), [pads, sound]);
  useEffect(() => pageAgent().register(pads), [pads]);
  const { pads: bound } = useTrigger(pads);

  return (
    <Pad {...bound} className="max-w-56" columns={2}>
      {PADS.pads.map((pad) => (
        <PadItem
          chokeGroup={HATS.has(pad.id) ? "hat" : undefined}
          key={pad.id}
          value={pad.id}
        >
          {pad.label}
        </PadItem>
      ))}
    </Pad>
  );
}
