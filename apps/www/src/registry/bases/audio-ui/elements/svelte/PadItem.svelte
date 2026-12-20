<script lang="ts">
import type { ComponentProps, Snippet } from "svelte";
import { padParts } from "@/registry/bases/audio-ui/elements/pad-parts";
import { cn } from "@/registry/lib/utils";
import { Pad } from "@/registry/primitives/pad/svelte/index";

/** One pad: give it a `value`, and a label as its content or `aria-label`. */
let {
  children,
  class: className,
  ...rest
}: Omit<ComponentProps<typeof Pad.Item>, "children"> & {
  children?: Snippet;
  class?: string;
} = $props();
</script>

<Pad.Item {...rest} class={cn(padParts["pad-item"], className)}>
  {@render children?.()}
</Pad.Item>
