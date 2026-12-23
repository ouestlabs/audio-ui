<script lang="ts">
import type { ComponentProps } from "svelte";
import { dress } from "@/registry/bases/audio-ui/elements/dress";
import { timelineParts } from "@/registry/bases/audio-ui/elements/timeline-parts";
import { Timeline } from "@/registry/primitives/timeline/svelte/index";

/** The timeline's root, which gives each part written in it the React timeline's classes: a piano roll in it lays out its own. */
let props: ComponentProps<typeof Timeline.Root> = $props();

const look = (root: HTMLElement) =>
  dress(root, timelineParts, {}, '[data-slot="piano-roll"]');
</script>

<Timeline.Root {...props} {@attach look} />
