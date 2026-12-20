<script lang="ts" setup>
import { padParts } from "@/registry/bases/audio-ui/elements/pad-parts";
import { cn } from "@/registry/lib/utils";
import { Pad } from "@/registry/primitives/pad/vue";

/** A grid of pads to strike, `columns` to a row: put a `PadItem` in it for each. */
withDefaults(defineProps<{ columns?: number }>(), { columns: 4 });

defineOptions({ inheritAttrs: false });

// The grid's classes go after its own.
const forRoot = ({ class: _class, ...rest }: Record<string, unknown>) => rest;
</script>

<template>
  <Pad.Root
    v-bind="forRoot($attrs)"
    :class="cn(padParts.pad, $attrs.class as string)"
    :columns="columns"
    :style="{ '--pad-columns': columns }"
  >
    <slot />
  </Pad.Root>
</template>
