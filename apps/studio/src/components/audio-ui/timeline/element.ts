import { dress, wear } from "@/components/audio-ui/dress";
import { timelineParts } from "@/components/audio-ui/timeline-parts";
import { parts } from "@/components/audio-ui/timeline/web";

/**
 * The styled timeline as custom elements: an `audio-ui-timeline` and every
 * part its author writes in it wear the React timeline's classes, the
 * author's own classes after them. A piano roll in it lays out its own.
 */
wear(parts.Root, (el) =>
  dress(el, timelineParts, {}, '[data-slot="piano-roll"]')
);
