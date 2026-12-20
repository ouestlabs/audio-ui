import { dress, wear } from "@/components/audio-ui/dress";
import { waveformPaint } from "@/components/audio-ui/waveform-paint";
import { waveformParts } from "@/components/audio-ui/waveform-parts";
import { parts } from "@/components/audio-ui/waveform/web";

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
