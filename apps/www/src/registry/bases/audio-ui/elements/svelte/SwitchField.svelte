<script lang="ts">
import type { Glyph } from "@audio-ui/icons";
import { iconElement } from "@audio-ui/icons/dom";
import { info } from "@audio-ui/icons/glyphs";
import type { ChangeDetails } from "@ui-sdk/core";
import { Switch, SwitchThumb } from "@ui-sdk/svelte/switch";
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipTrigger,
} from "@ui-sdk/svelte/tooltip";

let {
  checked,
  defaultChecked,
  disabled = false,
  hint,
  icon,
  label,
  onCheckedChange,
  size = "default",
}: {
  /** Whether it is on, when it is held outside. */
  checked?: boolean;
  /** Whether it starts on, when it keeps its own state. */
  defaultChecked?: boolean;
  disabled?: boolean;
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** Names the field, shown at its start: the switch's accessible name too. */
  label: string;
  /** Each toggle, by a press anywhere in the field or Space. */
  onCheckedChange?: (checked: boolean, details: ChangeDetails) => void;
  /** "sm" for a dense panel, with the style's small switch. */
  size?: "default" | "sm";
} = $props();

const id = $props.id();

/** Draws a glyph in its slot, at the slot's size. */
const drawIcon = (shape: Glyph) => (slot: HTMLElement) => {
  slot.replaceChildren(iconElement(shape, { size: "100%" }));
};
</script>

<!-- The field is the switch's label: it names the switch, and a press anywhere in it toggles it. -->
<label
  data-disabled={disabled ? "" : undefined}
  data-size={size}
  data-slot="switch-field"
  for={id}
>
  <span data-slot="switch-field-label"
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
  <Switch
    {checked}
    data-size={size}
    {defaultChecked}
    {disabled}
    {id}
    {onCheckedChange}
  >
    <SwitchThumb />
  </Switch>
</label>
