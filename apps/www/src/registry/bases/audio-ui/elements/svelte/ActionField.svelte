<script lang="ts">
import { Button } from "@ui-sdk/svelte/button";

let {
  actions,
  disabled = false,
  label,
  onAction,
  size = "default",
}: {
  /** Its buttons, at the end of the field, in this order: left out, the field is one button. */
  actions?: readonly { disabled?: boolean; label: string; value: string }[];
  disabled?: boolean;
  /** Names the field, shown at its start: alone, what its one button says; with actions, the group's name. */
  label: string;
  /** A press, by the pointer, Enter or Space: with actions, the value of the button pressed. */
  onAction?: (value?: string) => void;
  /** "sm" for a dense panel. */
  size?: "default" | "sm";
} = $props();
</script>

<div data-size={size} data-slot="action-field">
  {#if actions}
    <div data-disabled={disabled ? "" : undefined} data-slot="action-field-row">
      <span aria-hidden="true" data-slot="action-field-label">{label}</span>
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
      <span data-slot="action-field-label">{label}</span>
    </Button>
  {/if}
</div>
