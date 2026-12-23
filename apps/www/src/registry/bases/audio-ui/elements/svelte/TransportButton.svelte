<script lang="ts">
import {
  Tooltip,
  TooltipContent,
  TooltipShortcut,
  TooltipTrigger,
} from "@ui-sdk/svelte/tooltip";
import type { Component } from "svelte";
import TransportGlyph from "@/registry/bases/audio-ui/elements/svelte/TransportGlyph.svelte";
import type { transportGlyphs } from "@/registry/bases/audio-ui/elements/transport-common";
import { transportChrome } from "@/registry/bases/audio-ui/elements/transport-parts";

/** A button of the bar with its hint: its name, and its key when it has one. */
let {
  glyph,
  label,
  part: Part,
  shortcut,
  ...rest
}: {
  [attribute: string]: unknown;
  glyph: keyof typeof transportGlyphs;
  label: string;
  /** The part of the transport, or of the menu, that is the button. */
  part: Component<any>;
  shortcut?: string;
} = $props();
</script>

<Tooltip {shortcut}>
  <TooltipTrigger>
    {#snippet render({
      props,
    })}
      <Part {...props} {...rest}><TransportGlyph name={glyph} /></Part>
    {/snippet}
  </TooltipTrigger>
  <TooltipContent class={transportChrome.hint}>
    {label}
    {#if shortcut}
      <TooltipShortcut class={transportChrome.key} />
    {/if}
  </TooltipContent>
</Tooltip>
