import { timelineParts } from "@/components/audio-ui/timeline-parts";
import { dressed } from "@/components/audio-ui/dressed";
import { Timeline as TimelinePrimitive } from "@/components/audio-ui/timeline/vue";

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
