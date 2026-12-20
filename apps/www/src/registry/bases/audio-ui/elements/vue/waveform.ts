import { dressed } from "@/registry/bases/audio-ui/elements/vue/dressed";
import { waveformPaint } from "@/registry/bases/audio-ui/elements/waveform-paint";
import { waveformParts } from "@/registry/bases/audio-ui/elements/waveform-parts";
import { Waveform as WaveformPrimitive } from "@/registry/primitives/waveform/vue";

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
