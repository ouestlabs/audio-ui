<script lang="ts" setup>
import { pianoParts, pianoSizes } from "@/components/audio-ui/piano-parts";
import { cn } from "@/lib/utils";
import { Piano } from "@/components/audio-ui/piano/vue";

withDefaults(defineProps<{ size?: "sm" | "default" | "lg" }>(), {
  size: "default",
});

defineOptions({ inheritAttrs: false });

// The keyboard's classes go after its own.
const forRoot = ({ class: _class, ...rest }: Record<string, unknown>) => rest;
</script>

<template>
  <Piano.Root
    v-bind="forRoot($attrs)"
    :class="cn(pianoParts.piano, pianoSizes.piano[size], $attrs.class as string)"
    :data-size="size"
  >
    <template #default="{ state }">
      <Piano.Key
        v-for="pitch in state.pitches"
        :key="pitch"
        :class="pianoParts['piano-key']"
        :pitch="pitch"
      />
    </template>
  </Piano.Root>
</template>
