<script lang="ts">
import type { ComponentProps, Snippet } from "svelte";
import type { DescribeEdit, WaveformEditHandle } from "@/primitives/waveform";
import { type Known, parts } from "./parts";

/** Edits the selection by a drag, or from the keyboard through its native input: the arrows draw the edit, Enter asks it, Escape drops it. */
let {
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children: content,
  edit,
  getAriaValueText,
  ...rest
}: Omit<Known<ComponentProps<typeof parts.Gain>>, "children"> & {
  "aria-describedby"?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  children?: Snippet;
  /** What it does to the selection: fades it at a corner, sets its level, or moves it from the keys, as a drag of it does. */
  edit: WaveformEditHandle;
  /** Returns how the edit being made is announced, or what is there with none. */
  getAriaValueText?: DescribeEdit;
} = $props();
</script>

{#if edit === "fade-in"}
  <parts.FadeIn {...rest}>
    {#snippet children()}
      {@render content?.()}
      <parts.FadeInInput
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        {getAriaValueText}
      />
    {/snippet}
  </parts.FadeIn>
{:else if edit === "fade-out"}
  <parts.FadeOut {...rest}>
    {#snippet children()}
      {@render content?.()}
      <parts.FadeOutInput
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        {getAriaValueText}
      />
    {/snippet}
  </parts.FadeOut>
{:else if edit === "gain"}
  <parts.Gain {...rest}>
    {#snippet children()}
      {@render content?.()}
      <parts.GainInput
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        {getAriaValueText}
      />
    {/snippet}
  </parts.Gain>
{:else}
  <parts.Move {...rest}>
    {#snippet children()}
      {@render content?.()}
      <parts.MoveInput
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        {getAriaValueText}
      />
    {/snippet}
  </parts.Move>
{/if}
