<script lang="ts">
import type { ComponentProps } from "svelte";
import {
  pianoParts,
  pianoSizes,
} from "@/registry/bases/audio-ui/elements/piano-parts";
import { cn } from "@/registry/lib/utils";
import { Piano } from "@/registry/primitives/piano/svelte/index";

let {
  class: className,
  size = "default",
  ...rest
}: Omit<ComponentProps<typeof Piano.Root>, "children"> & {
  class?: string;
  size?: "sm" | "default" | "lg";
} = $props();
</script>

<Piano.Root
  {...rest}
  class={cn(pianoParts.piano, pianoSizes.piano[size], className)}
  data-size={size}
>
  {#snippet children(
    state
  )}
    {#each state.pitches as pitch (pitch)}
      <Piano.Key class={pianoParts["piano-key"]} {pitch} />
    {/each}
  {/snippet}
</Piano.Root>
