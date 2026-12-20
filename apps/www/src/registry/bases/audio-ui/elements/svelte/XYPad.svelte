<script lang="ts">
import type { ComponentProps } from "svelte";
import {
  xypadParts,
  xypadSizes,
} from "@/registry/bases/audio-ui/elements/xypad-parts";
import { cn } from "@/registry/lib/utils";
import { XYPad } from "@/registry/primitives/xypad/svelte/index";

let {
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  class: className,
  fill = false,
  formatValue,
  size = "default",
  valueDisplay = "visible",
  ...rest
}: Omit<ComponentProps<typeof XYPad.Root>, "children"> & {
  "aria-describedby"?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  class?: string;
  /** Takes the height left in a column in place of its size's, down to a strip: in a short panel it gives way to the controls under it. */
  fill?: boolean;
  /** Prints the value in the display, e.g. as `"440 Hz · 70 %"`. */
  formatValue?: (value: { x: number; y: number }) => string;
  size?: "sm" | "default" | "lg" | "xl";
  valueDisplay?: "visible" | "hidden";
} = $props();

const LINES = [20, 40, 60, 80];
</script>

<XYPad.Root
  {...rest}
  class={xypadParts.xypad}
  data-fill={fill ? "" : undefined}
  data-size={size}
>
  <XYPad.Control
    class={cn(
      xypadParts["xypad-control"],
      fill ? undefined : xypadSizes["xypad-control"][size],
      className
    )}
  >
    <div
      aria-hidden="true"
      class={xypadParts["xypad-grid"]}
      data-slot="xypad-grid"
    >
      {#each LINES as position (`vertical-${position}`)}
        <div
          class={xypadParts["xypad-grid-line"]}
          data-orientation="vertical"
          data-slot="xypad-grid-line"
          style:left="{position}%"
        ></div>
      {/each}
      {#each LINES as position (`horizontal-${position}`)}
        <div
          class={xypadParts["xypad-grid-line"]}
          data-orientation="horizontal"
          data-slot="xypad-grid-line"
          style:top="{position}%"
        ></div>
      {/each}
    </div>
    <div
      aria-hidden="true"
      class={xypadParts["xypad-crosshair"]}
      data-orientation="vertical"
      data-slot="xypad-crosshair"
    ></div>
    <div
      aria-hidden="true"
      class={xypadParts["xypad-crosshair"]}
      data-orientation="horizontal"
      data-slot="xypad-crosshair"
    ></div>
    <XYPad.Thumb
      aria-describedby={describedBy}
      aria-label={label}
      aria-labelledby={labelledBy}
      class={xypadParts["xypad-thumb"]}
    >
      <div
        class={xypadParts["xypad-cursor-glow"]}
        data-slot="xypad-cursor-glow"
      ></div>
      <div
        class={xypadParts["xypad-cursor-dot"]}
        data-slot="xypad-cursor-dot"
      ></div>
      <div
        class={xypadParts["xypad-cursor-highlight"]}
        data-slot="xypad-cursor-highlight"
      ></div>
    </XYPad.Thumb>
    {#if valueDisplay === "visible"}
      {#if formatValue}
        <XYPad.Value class={xypadParts["xypad-value"]}>
          {#snippet children(
            state
          )}
            {formatValue(state.value)}
          {/snippet}
        </XYPad.Value>
      {:else}
        <XYPad.Value class={xypadParts["xypad-value"]} />
      {/if}
    {/if}
  </XYPad.Control>
</XYPad.Root>
