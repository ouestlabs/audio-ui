<script lang="ts" setup>
import { padParts } from "@/components/audio-ui/pad-parts";
import { cn } from "@/lib/utils";
import { Pad } from "@/components/audio-ui/pad/vue";

defineOptions({ inheritAttrs: false });

// The pad's classes go after its own.
const forItem = ({ class: _class, ...rest }: Record<string, unknown>) => rest;
</script>

<!-- One pad: give it a `value`, and a label as its content or `aria-label`. -->
<template>
  <Pad.Item
    v-bind="forItem($attrs)"
    :class="cn(padParts['pad-item'], $attrs.class as string)"
  >
    <slot />
  </Pad.Item>
</template>
