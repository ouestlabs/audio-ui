<script lang="ts">
import type { ChangeDetails } from "@ui-sdk/core";
import { Switch, SwitchThumb } from "@ui-sdk/svelte/switch";

let {
  checked,
  defaultChecked,
  disabled = false,
  label,
  onCheckedChange,
  size = "default",
}: {
  /** Whether it is on, when it is held outside. */
  checked?: boolean;
  /** Whether it starts on, when it keeps its own state. */
  defaultChecked?: boolean;
  disabled?: boolean;
  /** Names the field, shown at its start: the switch's accessible name too. */
  label: string;
  /** Each toggle, by a press anywhere in the field or Space. */
  onCheckedChange?: (checked: boolean, details: ChangeDetails) => void;
  /** "sm" for a dense panel, with the style's small switch. */
  size?: "default" | "sm";
} = $props();

const id = $props.id();
</script>

<!-- The field is the switch's label: it names the switch, and a press anywhere in it toggles it. -->
<label
  data-disabled={disabled ? "" : undefined}
  data-size={size}
  data-slot="switch-field"
  for={id}
>
  <span data-slot="switch-field-label">{label}</span>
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
