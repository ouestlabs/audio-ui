<script lang="ts">
import { type DrawnNode, draw, svgAttribute } from "@audio-ui/icons";
import { transportGlyphs } from "@/registry/bases/audio-ui/elements/transport-common";
import { transportParts } from "@/registry/bases/audio-ui/elements/transport-parts";

/** A glyph of the bar's buttons: the metronome's with its needle, which swings while it clicks. */
let { name }: { name: keyof typeof transportGlyphs } = $props();

const id = $props.id();
const drawn = $derived(draw(transportGlyphs[name], `icon-${id}`));

const attributesOf = ({ attrs }: DrawnNode) => ({
  ...Object.fromEntries(
    Object.entries(attrs).map(([key, value]) => [svgAttribute(key), value])
  ),
  ...(attrs["data-part"] === "needle"
    ? {
        class: transportParts["transport-needle"],
        "data-slot": "transport-needle",
      }
    : {}),
});
</script>

{#snippet shape(
  node: DrawnNode
)}
  <svelte:element
    this={node.tag}
    xmlns="http://www.w3.org/2000/svg"
    {...attributesOf(node)}
  >
    {#each node.children ?? [] as child, index (index)}
      {@render shape(child)}
    {/each}
  </svelte:element>
{/snippet}

<svg
  aria-hidden="true"
  class="size-4"
  fill="none"
  height="1em"
  stroke="currentColor"
  stroke-linecap="round"
  stroke-linejoin="round"
  stroke-width={drawn.strokeWidth}
  viewBox="0 0 24 24"
  width="1em"
>
  {#each drawn.nodes as node, index (index)}
    {@render shape(node)}
  {/each}
</svg>
