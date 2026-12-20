import { dress, wear } from "@/registry/bases/audio-ui/elements/dress";
import { timelineParts } from "@/registry/bases/audio-ui/elements/timeline-parts";
import { parts } from "@/registry/primitives/timeline/web";

/**
 * The styled timeline as custom elements: an `audio-ui-timeline` and every
 * part its author writes in it wear the React timeline's classes, the
 * author's own classes after them. A piano roll in it lays out its own.
 */
wear(parts.Root, (el) =>
  dress(el, timelineParts, {}, '[data-slot="piano-roll"]')
);
