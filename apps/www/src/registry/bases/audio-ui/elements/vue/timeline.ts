import { timelineParts } from "@/registry/bases/audio-ui/elements/timeline-parts";
import { dressed } from "@/registry/bases/audio-ui/elements/vue/dressed";
import { Timeline as TimelinePrimitive } from "@/registry/primitives/timeline/vue";

/**
 * The styled timeline in Vue: the headless parts, composed by their author,
 * in a root that gives each the React timeline's classes. A piano roll in
 * it lays out its own.
 */
export const Timeline = {
  ...TimelinePrimitive,
  Root: dressed(TimelinePrimitive.Root, timelineParts, "Timeline", {
    skip: '[data-slot="piano-roll"]',
  }),
};
