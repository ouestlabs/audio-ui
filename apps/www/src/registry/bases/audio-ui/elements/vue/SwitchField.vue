<script lang="ts" setup>
import type { ChangeDetails } from "@ui-sdk/core";
import { Switch, SwitchThumb } from "@ui-sdk/vue/switch";

withDefaults(
  defineProps<{
    /** Whether it is on, when it is held outside. */
    checked?: boolean;
    /** Whether it starts on, when it keeps its own state. */
    defaultChecked?: boolean;
    disabled?: boolean;
    /** Names the field, shown at its start: the switch's accessible name too. */
    label: string;
    /** "sm" for a dense panel, with the style's small switch. */
    size?: "default" | "sm";
  }>(),
  // Absent, a boolean stays absent: the switch keeps its own state.
  {
    checked: undefined,
    defaultChecked: undefined,
    disabled: false,
    size: "default",
  }
);

const emit = defineEmits<{
  /** Each toggle, by a press anywhere in the field or Space. */
  checkedChange: [checked: boolean, details: ChangeDetails];
}>();

const toggle = (next: boolean, details: ChangeDetails) => {
  emit("checkedChange", next, details);
};
</script>

<template>
  <!-- The field is the switch's label: it names the switch, and a press anywhere in it toggles it. -->
  <label
    data-slot="switch-field"
    :data-disabled="disabled ? '' : undefined"
    :data-size="size"
  >
    <span data-slot="switch-field-label">{{ label }}</span>
    <Switch
      :checked="checked"
      :data-size="size"
      :default-checked="defaultChecked"
      :disabled="disabled"
      @checked-change="toggle"
    >
      <SwitchThumb />
    </Switch>
  </label>
</template>
