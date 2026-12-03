import type { NoteTriggerSpec, PadTriggerSpec } from "@/models/trigger";

/** One octave and a fifth of keys, from C4. */
export const KEYS: NoteTriggerSpec = {
  id: "keys",
  kind: "notes",
  label: "Keys",
  max: 79,
  min: 60,
};

/** Four drum pads. */
export const DRUMS: PadTriggerSpec = {
  id: "drums",
  kind: "pads",
  label: "Drums",
  pads: [
    { id: "kick", label: "Kick" },
    { id: "snare", label: "Snare" },
    { id: "hat", label: "Hat" },
    { id: "clap", label: "Clap" },
  ],
};
