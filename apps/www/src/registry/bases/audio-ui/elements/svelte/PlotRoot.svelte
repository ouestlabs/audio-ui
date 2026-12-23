<script lang="ts">
import type { ComponentProps } from "svelte";
import { dress } from "@/registry/bases/audio-ui/elements/dress";
import { plotDress } from "@/registry/bases/audio-ui/elements/plot-parts";
import { Plot } from "@/registry/primitives/plot/svelte/index";

/** The plot's root, which gives each part written in it the React plot's classes. */
let props: ComponentProps<typeof Plot.Root> = $props();

const look = (root: HTMLElement) => dress(root, plotDress);
</script>

<Plot.Root {...props} {@attach look} />
