<script lang="ts" setup>
import { sequencerParts } from "@/registry/bases/audio-ui/elements/sequencer-parts";
import { cn } from "@/registry/lib/utils";
import { Sequencer } from "@/registry/primitives/sequencer/vue";

const props = withDefaults(
  defineProps<{
    /** Highlights every `beatEvery` steps, such as 4 for a beat in sixteenths. */
    beatEvery?: number;
    /** Names each row, such as "Kick": it labels the row for assistive technology and is written beside it. */
    rowLabels?: readonly string[];
    /** Draws a step that plays fainter the softer it plays, by `velocities`. */
    shadeByVelocity?: boolean;
    /** Draws a bar under each row to set how loud every step plays. */
    showVelocity?: boolean;
    /** `sm` draws short steps and a thin bar under them, so many rows fit. */
    size?: "default" | "sm";
    velocities?: readonly (readonly number[])[];
    /** Draws the bars under this row alone, such as the sound being edited: `showVelocity` draws them under every row. */
    velocityRow?: number;
  }>(),
  { beatEvery: 4, shadeByVelocity: false, showVelocity: false, size: "default" }
);

defineOptions({ inheritAttrs: false });

// The sequencer's classes go after its own.
const forRoot = ({ class: _class, ...rest }: Record<string, unknown>) => rest;

defineSlots<{
  /** What sits beside a row in place of its written name: the row keeps its name for assistive technology. */
  "row-label"?: (scope: { row: number }) => unknown;
  /** What a step shows inside it. */
  cell?: (scope: { row: number; step: number }) => unknown;
}>();

const indexes = (length: number) => Array.from({ length }, (_, index) => index);
const nameOf = (row: number) => props.rowLabels?.[row] ?? `Row ${row + 1}`;
const levelOf = (row: number, step: number) =>
  0.35 + 0.65 * (props.velocities?.[row]?.[step] ?? 1);
</script>

<template>
  <Sequencer.Root
    v-bind="forRoot($attrs)"
    :class="cn(sequencerParts.sequencer, $attrs.class as string)"
    :data-labels="rowLabels ? '' : undefined"
    :data-shaded="shadeByVelocity ? '' : undefined"
    :data-size="size"
    :velocities="velocities"
  >
    <template #default="{ state }">
      <Sequencer.Row
        v-for="row in indexes(state.rows)"
        :key="row"
        :aria-label="nameOf(row)"
        :class="sequencerParts['sequencer-row']"
        :index="row"
      >
        <slot name="row-label" :row="row">
          <span
            aria-hidden="true"
            data-slot="sequencer-row-label"
            v-if="rowLabels"
            :class="sequencerParts['sequencer-row-label']"
            >{{
              rowLabels[row]
            }}</span
          >
        </slot>
        <div
          data-slot="sequencer-steps"
          :class="sequencerParts['sequencer-steps']"
        >
          <div
            data-slot="sequencer-cells"
            :class="sequencerParts['sequencer-cells']"
          >
            <Sequencer.Cell
              v-for="step in indexes(state.steps)"
              :key="step"
              :aria-label="`${nameOf(row)}, step ${step + 1}`"
              :class="
                cn(
                  sequencerParts['sequencer-cell'],
                  step % beatEvery === 0 &&
                    sequencerParts['sequencer-cell[data-beat]']
                )
              "
              :data-beat="step % beatEvery === 0 ? '' : undefined"
              :data-step="step"
              :row="row"
              :step="step"
              :style="
                shadeByVelocity
                  ? { '--sequencer-cell-level': levelOf(row, step) }
                  : undefined
              "
            >
              <slot name="cell" :row="row" :step="step" />
            </Sequencer.Cell>
          </div>
          <div
            data-slot="sequencer-cells"
            v-if="showVelocity || row === velocityRow"
            :class="sequencerParts['sequencer-cells']"
          >
            <Sequencer.Velocity
              v-for="step in indexes(state.steps)"
              :key="step"
              :aria-label="`${nameOf(row)}, step ${step + 1} velocity`"
              :class="sequencerParts['sequencer-velocity']"
              :row="row"
              :step="step"
            >
              <span
                data-slot="sequencer-velocity-fill"
                :class="sequencerParts['sequencer-velocity-fill']"
              />
            </Sequencer.Velocity>
          </div>
        </div>
      </Sequencer.Row>
    </template>
  </Sequencer.Root>
</template>
