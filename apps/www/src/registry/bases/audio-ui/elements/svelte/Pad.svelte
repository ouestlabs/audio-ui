<script lang="ts">
import type { ComponentProps, Snippet } from "svelte";
import { padParts } from "@/registry/bases/audio-ui/elements/pad-parts";
import { cn } from "@/registry/lib/utils";
import { Pad } from "@/registry/primitives/pad/svelte/index";

/** A grid of pads to strike, `columns` to a row: put a `PadItem` in it for each. */
let {
  children,
  class: className,
  columns = 4,
  style,
  ...rest
}: Omit<ComponentProps<typeof Pad.Root>, "children" | "style"> & {
  children?: Snippet;
  class?: string;
  columns?: number;
  style?: string;
} = $props();
</script>

<Pad.Root
  {...rest}
  class={cn(padParts.pad, className)}
  {columns}
  style="--pad-columns: {columns}; {style ?? ""}"
>
  {@render children?.()}
</Pad.Root>
