<script lang="ts" setup>
import { Button } from "@ui-sdk/vue/button";

withDefaults(
  defineProps<{
    /** Its buttons, at the end of the field, in this order: left out, the field is one button. */
    actions?: readonly { disabled?: boolean; label: string; value: string }[];
    disabled?: boolean;
    /** Names the field, shown at its start: alone, what its one button says; with actions, the group's name. */
    label: string;
    /** "sm" for a dense panel. */
    size?: "default" | "sm";
  }>(),
  { actions: undefined, disabled: false, size: "default" }
);

const emit = defineEmits<{
  /** A press, by the pointer, Enter or Space: with actions, the value of the button pressed. */
  action: [value?: string];
}>();
</script>

<template>
  <div data-slot="action-field" :data-size="size">
    <div
      data-slot="action-field-row"
      v-if="actions"
      :data-disabled="disabled ? '' : undefined"
    >
      <span aria-hidden="true" data-slot="action-field-label">{{ label }}</span>
      <div data-slot="action-field-actions" role="group" :aria-label="label">
        <Button
          v-for="action in actions"
          :key="action.value"
          :disabled="disabled || action.disabled"
          @click="emit('action', action.value)"
        >
          {{ action.label }}
        </Button>
      </div>
    </div>
    <!-- Alone, the field is the button: a press anywhere runs it. -->
    <Button
      data-part="action-field-whole"
      v-else
      :disabled="disabled"
      @click="emit('action')"
    >
      <span data-slot="action-field-label">{{ label }}</span>
    </Button>
  </div>
</template>
