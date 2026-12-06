import {
  WAVE_LOOK,
  type WaveformWaveLook,
} from "@/components/audio-ui/waveform/core/look";
import {
  settingsOf,
  waveEntries,
} from "@/lab/experiments/audio-editor/audio-editor.look";
import { CLIP_LOOKS } from "@/models/view";

/** How the audio clips draw their sound, in the bench's settings: the waveform's look but its weighting, always shown. */
export const clipSettings = settingsOf<WaveformWaveLook>(
  "clips",
  WAVE_LOOK,
  { ...CLIP_LOOKS, weighting: ["none"] },
  waveEntries("clips").filter((entry) => entry.key !== "weighting"),
  null
);

/** A look as the View wears it: its keys but the weighting. */
export const clipLookOf = ({ weighting: _, ...look }: WaveformWaveLook) => look;
