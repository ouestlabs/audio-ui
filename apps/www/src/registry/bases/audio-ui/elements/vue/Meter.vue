<script lang="ts" setup>
import { channelLabel } from "@/primitives/meter";
import {
  meterParts,
  meterSizes,
} from "@/registry/bases/audio-ui/elements/meter-parts";
import { cn } from "@/registry/lib/utils";
import { Meter } from "@/registry/primitives/meter/vue";

const props = withDefaults(
  defineProps<{
    /** Levels graduated along the meter's length, such as `[-48, -24, -12, -6, 0]`, each with its label. */
    marks?: readonly number[];
    orientation?: "horizontal" | "vertical";
    peakMarks?: "visible" | "hidden";
    /** How a level maps to the meter's length: the IEC 60268-18 curve, linear in dB, or your own. */
    scale?: "iec" | "linear" | ((level: number) => number);
    size?: "sm" | "default" | "lg";
  }>(),
  {
    orientation: "vertical",
    peakMarks: "visible",
    scale: "iec",
    size: "default",
  }
);

defineOptions({ inheritAttrs: false });

/** The classes of a part, with those of the meter's size. */
const look = (slot: keyof typeof meterParts) =>
  cn(
    meterParts[slot],
    (meterSizes as Record<string, Record<string, string>>)[slot]?.[props.size]
  );

// The meter's classes go after its own.
const forRoot = ({ class: _class, ...rest }: Record<string, unknown>) => rest;

// Each channel is named after the meter: its side for two, its number past two.
const nameOf = (label: unknown, index: number, count: number) =>
  typeof label === "string" ? channelLabel(label, index, count) : undefined;

const decibels = (formattedValue: string) => `${formattedValue} dB`;
</script>

<template>
  <Meter.Root
    v-bind="forRoot($attrs)"
    :class="cn(look('meter'), $attrs.class as string)"
    :data-marks="marks ? 'labels' : undefined"
    :data-size="size"
    :orientation="orientation"
    :scale="scale"
  >
    <template #default="{ state }">
      <Meter.Channel
        v-for="index in state.channelCount"
        :key="index"
        :aria-label="nameOf($attrs['aria-label'], index - 1, state.channelCount)"
        :class="look('meter-channel')"
        :get-aria-value-text="decibels"
        :index="index - 1"
      >
        <Meter.Indicator :class="look('meter-indicator')" />
        <Meter.Peak
          v-if="peakMarks === 'visible'"
          :class="look('meter-peak')"
        />
      </Meter.Channel>
      <Meter.Mark
        v-for="level in marks ?? []"
        :key="level"
        :class="look('meter-mark')"
        :value="level"
      >
        <span
          aria-hidden="true"
          data-slot="meter-mark-tick"
          :class="look('meter-mark-tick')"
          :data-orientation="orientation"
        />
        <span data-slot="meter-mark-label" :class="look('meter-mark-label')">{{
          level
        }}</span>
      </Meter.Mark>
    </template>
  </Meter.Root>
</template>
