<script lang="ts">
import type { ComponentProps, Snippet } from "svelte";
import { sequencerParts } from "@/registry/bases/audio-ui/elements/sequencer-parts";
import { cn } from "@/registry/lib/utils";
import { Sequencer } from "@/registry/primitives/sequencer/svelte/index";

let {
  beatEvery = 4,
  cell,
  class: className,
  rowLabel,
  rowLabels,
  shadeByVelocity = false,
  showVelocity = false,
  size = "default",
  velocities,
  velocityRow,
  ...rest
}: Omit<ComponentProps<typeof Sequencer.Root>, "children" | "velocities"> & {
  /** Highlights every `beatEvery` steps, such as 4 for a beat in sixteenths. */
  beatEvery?: number;
  /** What a step shows inside it. */
  cell?: Snippet<[{ row: number; step: number }]>;
  class?: string;
  /** What sits beside a row in place of its written name: the row keeps its name for assistive technology. */
  rowLabel?: Snippet<[{ row: number }]>;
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
} = $props();

const indexes = (length: number) => Array.from({ length }, (_, index) => index);
const nameOf = (row: number) => rowLabels?.[row] ?? `Row ${row + 1}`;
const levelOf = (row: number, step: number) =>
  0.35 + 0.65 * (velocities?.[row]?.[step] ?? 1);
</script>

<Sequencer.Root
  {...rest}
  class={cn(sequencerParts.sequencer, className)}
  data-labels={rowLabels ? "" : undefined}
  data-shaded={shadeByVelocity ? "" : undefined}
  data-size={size}
  {velocities}
>
  {#snippet children(
    state
  )}
    {#each indexes(state.rows) as row (row)}
      <Sequencer.Row
        aria-label={nameOf(row)}
        class={sequencerParts["sequencer-row"]}
        index={row}
      >
        {#if rowLabel}
          {@render rowLabel({ row })}
        {:else if rowLabels}
          <span
            aria-hidden="true"
            class={sequencerParts["sequencer-row-label"]}
            data-slot="sequencer-row-label"
            >{rowLabels[row]}</span
          >
        {/if}
        <div
          class={sequencerParts["sequencer-steps"]}
          data-slot="sequencer-steps"
        >
          <div
            class={sequencerParts["sequencer-cells"]}
            data-slot="sequencer-cells"
          >
            {#each indexes(state.steps) as step (step)}
              <Sequencer.Cell
                aria-label={`${nameOf(row)}, step ${step + 1}`}
                class={cn(
                  sequencerParts["sequencer-cell"],
                  step % beatEvery === 0 &&
                    sequencerParts["sequencer-cell[data-beat]"]
                )}
                data-beat={step % beatEvery === 0 ? "" : undefined}
                data-step={step}
                {row}
                {step}
                style={shadeByVelocity
                  ? `--sequencer-cell-level: ${levelOf(row, step)}`
                  : undefined}
              >
                {@render cell?.({ row, step })}
              </Sequencer.Cell>
            {/each}
          </div>
          {#if showVelocity || row === velocityRow}
            <div
              class={sequencerParts["sequencer-cells"]}
              data-slot="sequencer-cells"
            >
              {#each indexes(state.steps) as step (step)}
                <Sequencer.Velocity
                  aria-label={`${nameOf(row)}, step ${step + 1} velocity`}
                  class={sequencerParts["sequencer-velocity"]}
                  {row}
                  {step}
                >
                  <span
                    class={sequencerParts["sequencer-velocity-fill"]}
                    data-slot="sequencer-velocity-fill"
                  ></span>
                </Sequencer.Velocity>
              {/each}
            </div>
          {/if}
        </div>
      </Sequencer.Row>
    {/each}
  {/snippet}
</Sequencer.Root>
