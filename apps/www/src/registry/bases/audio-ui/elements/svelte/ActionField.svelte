<script lang="ts">
import type { Glyph } from "@audio-ui/icons";
import { iconElement } from "@audio-ui/icons/dom";
import { info } from "@audio-ui/icons/glyphs";
import { Button } from "@ui-sdk/svelte/button";
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipTrigger,
} from "@ui-sdk/svelte/tooltip";

let {
  actions,
  disabled = false,
  hint,
  icon,
  label,
  onAction,
  size = "default",
}: {
  /** Its buttons, at the end of the field, in this order: left out, the field is one button. */
  actions?: readonly { disabled?: boolean; label: string; value: string }[];
  disabled?: boolean;
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** Names the field, shown at its start: alone, what its one button says; with actions, the group's name. */
  label: string;
  /** A press, by the pointer, Enter or Space: with actions, the value of the button pressed. */
  onAction?: (value?: string) => void;
  /** "sm" for a dense panel. */
  size?: "default" | "sm";
} = $props();

/** Draws a glyph in its slot, at the slot's size. */
const drawIcon = (shape: Glyph) => (slot: HTMLElement) => {
  slot.replaceChildren(iconElement(shape, { size: "100%" }));
};
</script>

<div data-size={size} data-slot="action-field">
  {#if actions}
    <div data-disabled={disabled ? "" : undefined} data-slot="action-field-row">
      <span aria-hidden="true" data-slot="action-field-label"
        >{#if icon}
          <span
            aria-hidden="true"
            data-slot="setting-field-icon"
            {@attach drawIcon(icon)}
          ></span>
        {/if}
        {label}</span
      >
      {#if hint}
        <Tooltip toggleable>
          <TooltipTrigger
            aria-label={`About ${label}`}
            data-part="setting-field-hint"
            ><span
              aria-hidden="true"
              data-slot="setting-field-hint-icon"
              {@attach drawIcon(info)}
            ></span></TooltipTrigger
          >
          <TooltipContent data-part="setting-field-hint"
            >{hint}<TooltipArrow /></TooltipContent
          >
        </Tooltip>
      {/if}
      <div aria-label={label} data-slot="action-field-actions" role="group">
        {#each actions as action (action.value)}
          <Button
            disabled={disabled || action.disabled}
            onclick={() => onAction?.(action.value)}
          >
            {action.label}
          </Button>
        {/each}
      </div>
    </div>
  {:else}
    <!-- Alone, the field is the button: a press anywhere runs it. -->
    <Button
      data-part="action-field-whole"
      {disabled}
      onclick={() => onAction?.()}
    >
      <span data-slot="action-field-label"
        >{#if icon}
          <span
            aria-hidden="true"
            data-slot="setting-field-icon"
            {@attach drawIcon(icon)}
          ></span>
        {/if}
        {label}</span
      >
    </Button>
    <!-- With a hint, its info button sits at the end of the button. -->
    {#if hint}
      <Tooltip toggleable>
        <TooltipTrigger
          aria-label={`About ${label}`}
          data-part="setting-field-hint"
          ><span
            aria-hidden="true"
            data-slot="setting-field-hint-icon"
            {@attach drawIcon(info)}
          ></span></TooltipTrigger
        >
        <TooltipContent data-part="setting-field-hint"
          >{hint}<TooltipArrow /></TooltipContent
        >
      </Tooltip>
    {/if}
  {/if}
</div>
