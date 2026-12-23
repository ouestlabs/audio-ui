<script lang="ts">
import { Plot } from "@/registry/primitives/plot/svelte/index.ts";

/** The plot the shared suite drives: its options and the parts to draw on it. */
let { tree }: { tree: Record<string, any> } = $props();
let handles = $state.raw<Record<string, any>[]>(tree.handles ?? []);

export const move = (next: Record<string, any>[]) => {
  handles = next;
};
</script>

<Plot.Root {...tree.options}>
  {#if tree.grid}
    <Plot.Grid {...tree.grid} />
  {/if}
  {#if tree.band}
    <Plot.Band {...tree.band} />
  {/if}
  {#if tree.curve}
    <Plot.Curve {...tree.curve} />
  {/if}
  {#if tree.line}
    <Plot.Line {...tree.line} />
  {/if}
  {#if tree.trace}
    <Plot.Trace {...tree.trace} />
  {/if}
  {#if tree.mark}
    <Plot.Mark {...tree.mark} />
  {/if}
  {#each tree.dots ?? [] as dot, index (index)}
    <Plot.Dot {...dot} />
  {/each}
  {#each handles as handle (handle.handle)}
    <Plot.Handle aria-label={handle.label} {...handle} />
  {/each}
  {#if tree.cursor}
    <Plot.Cursor
      ><Plot.CursorReadout format={tree.cursor.format} /></Plot.Cursor
    >
  {/if}
</Plot.Root>
