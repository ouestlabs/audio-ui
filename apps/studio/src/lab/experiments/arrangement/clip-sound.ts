import { waveformParts } from "@/components/audio-ui/waveform/react";

/**
 * An audio clip's sound in the clip view, the same in React, Vue and on the
 * web: the waveform of its source, the transport's playhead in it, and the
 * stretch the clip plays, a region whose edges trim the clip.
 */
export const clipSoundWear = {
  control:
    "relative col-start-1 h-full min-h-0 w-full min-w-0 cursor-pointer touch-none select-none overflow-hidden has-focus-visible:ring-3 has-focus-visible:ring-ring/50 has-focus-visible:ring-inset",
  handle: waveformParts["waveform-region-start"],
  playhead: waveformParts["waveform-playhead"],
  region: waveformParts["waveform-region"],
  root: "group/waveform grid h-full w-full min-w-0 grid-rows-[minmax(0,1fr)]",
  wave: waveformParts["waveform-wave"],
};

/** What its edges are called, to a person and to a screen reader. */
export const CLIP_EDGE_LABELS = { end: "Clip end", start: "Clip start" };

/** A bar is four beats: Page Up and Page Down move an edge a bar. */
export const CLIP_SOUND_LARGE_STEP = 4;
