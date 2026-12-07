<script lang="ts">
import type { ComponentProps, Snippet } from "svelte";
import { type Known, parts } from "./parts";

/**
 * A stretch laid over a lane, such as a loop or a selection. Its edges take
 * the same `region` name. Its own native `<input type="range">` moves it from
 * the keyboard and carries its name, unless it is not `movable`.
 */
let {
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children: content,
  getAriaValueText,
  movable = true,
  region,
  ...rest
}: Omit<Known<ComponentProps<typeof parts.Region>>, "children"> & {
  "aria-describedby"?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  children?: Snippet;
  getAriaValueText?: (value: number, duration: number) => string;
} = $props();
</script>

<parts.Region {...rest} {movable} {region}>
  {#snippet children()}
    {@render content?.()}
    {#if movable}
      <parts.RegionInput
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        {getAriaValueText}
        {region}
      />
    {/if}
  {/snippet}
</parts.Region>
