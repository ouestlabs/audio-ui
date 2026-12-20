import { dressed } from "@/components/audio-ui/dressed";
import { waveformPaint } from "@/components/audio-ui/waveform-paint";
import { waveformParts } from "@/components/audio-ui/waveform-parts";
import { Waveform as WaveformPrimitive } from "@/components/audio-ui/waveform/vue";

/**
 * The styled waveform in Vue: the headless parts, composed by their author,
 * in a root that gives each the React waveform's classes and paints the
 * sound on the GPU as the React one does, unless given another `paint`.
 */
export const Waveform = {
  ...WaveformPrimitive,
  Root: dressed(WaveformPrimitive.Root, waveformParts, "Waveform", {
    defaults: { paint: waveformPaint },
  }),
};
