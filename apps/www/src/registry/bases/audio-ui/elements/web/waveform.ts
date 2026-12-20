import { dress, wear } from "@/registry/bases/audio-ui/elements/dress";
import { waveformPaint } from "@/registry/bases/audio-ui/elements/waveform-paint";
import { waveformParts } from "@/registry/bases/audio-ui/elements/waveform-parts";
import { parts } from "@/registry/primitives/waveform/web";

/**
 * The styled waveform as custom elements: an `audio-ui-waveform` and every
 * part its author writes in it wear the React waveform's classes, and it
 * paints its sound on the GPU as the React one does, unless given another
 * `paint`.
 */
wear(parts.Root, (el) => {
  const root = el as HTMLElement & { paint?: unknown };
  root.paint ??= waveformPaint;
  return dress(el, waveformParts);
});
