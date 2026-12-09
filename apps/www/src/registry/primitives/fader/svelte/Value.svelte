<script lang="ts">
import type { ComponentProps, Snippet } from "svelte";
import type { FaderPublicState } from "@/primitives/fader";
import { parts } from "./parts";

let {
  "aria-label": label,
  children: content,
  ...rest
}: Omit<ComponentProps<typeof parts.Value>, "children"> & {
  /** Names the readout, and the field it turns into while the value is typed. */
  "aria-label"?: string;
  children?: Snippet<[FaderPublicState]>;
} = $props();
</script>

<parts.Value {...rest} aria-label={label}>
  {#snippet children(
    state
  )}
    {#if state.editing}
      <parts.ValueInput aria-label={label} />
    {:else if content}
      {@render content(state)}
    {:else}
      {state.formatted}
    {/if}
  {/snippet}
</parts.Value>
