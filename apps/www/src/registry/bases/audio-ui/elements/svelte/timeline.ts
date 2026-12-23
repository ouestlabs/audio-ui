import TimelineRoot from "@/registry/bases/audio-ui/elements/svelte/TimelineRoot.svelte";
import { Timeline as TimelinePrimitive } from "@/registry/primitives/timeline/svelte/index";

/**
 * The styled timeline in Svelte: the headless parts, composed by their
 * author, in a root that gives each the React timeline's classes. A piano
 * roll in it lays out its own.
 */
export const Timeline = { ...TimelinePrimitive, Root: TimelineRoot };
