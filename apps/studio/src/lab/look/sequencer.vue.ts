import { createParts } from "@ui-sdk/vue/primitive";
import { defineComponent, h, type VNodeChild } from "vue";
import { sequencer } from "@/components/audio-ui/sequencer/core";
import { cn } from "@/lib/utils";

/*
 * What the sequencer wears in Vue: the same classes as `react` and `web` give
 * its parts. The page edits them here, in its own file.
 */
/**
 * How each part of the sequencer is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the sequencer's props: the React sequencer
 * applies these classes, and `registry:build` writes them as plain CSS on the
 * parts for every other framework. The root carries `data-size`, and
 * `data-labels` when its rows are named beside them, `data-shaded` when a
 * step plays fainter the softer it plays; a step on the beat carries
 * `data-beat`.
 */
export const sequencerParts = Object.freeze({
  // Labelled rows share one label column, as wide as the longest label.
  sequencer:
    "[--sequencer-off:var(--muted)] flex w-full min-w-0 select-none flex-col gap-1.5 data-disabled:opacity-50 data-labels:grid data-labels:grid-cols-[auto_minmax(0,1fr)] data-labels:gap-x-2 data-labels:gap-y-1.5",
  "sequencer-row":
    "flex items-center in-data-labels:col-span-2 in-data-labels:grid in-data-labels:grid-cols-subgrid",
  "sequencer-row-label": "max-w-24 truncate text-muted-foreground text-xs",
  "sequencer-steps": "flex min-w-0 flex-1 flex-col gap-1",
  "sequencer-cells": "grid auto-cols-fr grid-flow-col gap-1",
  "sequencer-cell":
    "data-selected:ring-2 data-selected:ring-ring/60 data-selected:not-aria-pressed:bg-ring/20 rounded-[min(var(--radius-sm),6px)] border bg-muted/60 transition-[background-color,box-shadow,transform] duration-100 ease-out hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95 aria-pressed:border-primary aria-pressed:bg-primary data-current:ring-2 data-current:ring-foreground/40 data-disabled:pointer-events-none motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:border-ring flex h-9 min-w-0 cursor-pointer touch-none items-center justify-center font-medium text-[9px] tabular-nums outline-none aria-pressed:text-primary-foreground in-data-[size=sm]:h-6 in-data-shaded:aria-pressed:opacity-(--sequencer-cell-level)",
  "sequencer-cell[data-beat]": "not-aria-pressed:bg-muted",
  "sequencer-velocity":
    "overflow-hidden rounded-[min(var(--radius-sm),6px)] bg-muted/40 focus-within:ring-3 focus-within:ring-ring/50 data-disabled:pointer-events-none group/sequencer-velocity relative h-8 min-w-0 cursor-ns-resize touch-none outline-none in-data-[size=sm]:h-3",
  "sequencer-velocity-fill":
    "bg-primary/30 transition-[background-color] duration-100 ease-out motion-reduce:transition-none group-data-on/sequencer-velocity:bg-primary absolute inset-x-0 bottom-0 h-[calc(var(--sequencer-velocity)*100%)]",
});

/** Which element each part is. */
const parts = createParts(sequencer, {
  cell: "button",
  root: "div",
  row: "div",
  velocity: "div",
  "velocity-input": "input",
});

/** The numbers 0 to length - 1, to make a part of each row or step from. */
const indexes = (length: number) => Array.from({ length }, (_, index) => index);

/**
 * The step sequencer, drawn as the React one is: a row of steps per sound,
 * and under them, with `showVelocity`, a bar for each step, with
 * `velocityRow` under that row alone. Give it `rowLabels`, `beatEvery`,
 * `size`, `showVelocity`, `velocityRow` and `shadeByVelocity`; the rest, such
 * as `value`, `source` and `onValueChange`, goes to the sequencer.
 */
export const Sequencer = defineComponent(
  (
    props: {
      beatEvery?: number;
      rowLabels?: readonly string[];
      shadeByVelocity?: boolean;
      showVelocity?: boolean;
      size?: "default" | "sm";
      velocityRow?: number;
    },
    { attrs }
  ) =>
    () => {
      const beatEvery = props.beatEvery ?? 4;
      const size = props.size ?? "default";
      const { class: extra, ...rest } = attrs;
      const velocities = (rest.velocities ?? undefined) as
        | number[][]
        | undefined;
      const name = (row: number) => props.rowLabels?.[row] ?? `Row ${row + 1}`;
      return h(
        parts.Root,
        {
          ...rest,
          class: cn(sequencerParts.sequencer, extra as string),
          "data-labels": props.rowLabels ? "" : undefined,
          "data-shaded": props.shadeByVelocity ? "" : undefined,
          "data-size": size,
          "data-slot": "sequencer",
        },
        {
          default: ({ state }: { state: { rows: number; steps: number } }) =>
            indexes(state.rows).map((row) =>
              h(
                parts.Row,
                {
                  "aria-label": name(row),
                  class: sequencerParts["sequencer-row"],
                  "data-slot": "sequencer-row",
                  index: row,
                  key: row,
                },
                {
                  default: (): VNodeChild[] => [
                    props.rowLabels
                      ? h(
                          "span",
                          {
                            "aria-hidden": "true",
                            class: sequencerParts["sequencer-row-label"],
                            "data-slot": "sequencer-row-label",
                          },
                          props.rowLabels[row]
                        )
                      : null,
                    h(
                      "div",
                      {
                        class: sequencerParts["sequencer-steps"],
                        "data-slot": "sequencer-steps",
                      },
                      [
                        h(
                          "div",
                          {
                            class: sequencerParts["sequencer-cells"],
                            "data-slot": "sequencer-cells",
                          },
                          indexes(state.steps).map((step) => {
                            const beat = step % beatEvery === 0;
                            return h(parts.Cell, {
                              "aria-label": `${name(row)}, step ${step + 1}`,
                              cell: `${row}:${step}`,
                              class: cn(
                                sequencerParts["sequencer-cell"],
                                beat &&
                                  sequencerParts["sequencer-cell[data-beat]"]
                              ),
                              "data-beat": beat ? "" : undefined,
                              "data-slot": "sequencer-cell",
                              "data-step": step,
                              key: step,
                              row,
                              step,
                              style: props.shadeByVelocity
                                ? {
                                    "--sequencer-cell-level":
                                      0.35 +
                                      0.65 * (velocities?.[row]?.[step] ?? 1),
                                  }
                                : undefined,
                            });
                          })
                        ),
                        props.showVelocity || row === props.velocityRow
                          ? h(
                              "div",
                              {
                                class: sequencerParts["sequencer-cells"],
                                "data-slot": "sequencer-cells",
                              },
                              indexes(state.steps).map((step) =>
                                h(
                                  parts.Velocity,
                                  {
                                    "aria-label": `${name(row)}, step ${step + 1} velocity`,
                                    cell: `${row}:${step}`,
                                    class: sequencerParts["sequencer-velocity"],
                                    "data-slot": "sequencer-velocity",
                                    key: step,
                                    row,
                                    step,
                                  },
                                  {
                                    default: () => [
                                      h("span", {
                                        class:
                                          sequencerParts[
                                            "sequencer-velocity-fill"
                                          ],
                                        "data-slot": "sequencer-velocity-fill",
                                      }),
                                      h(parts.VelocityInput, {
                                        "aria-label": `${name(row)}, step ${step + 1} velocity`,
                                        cell: `${row}:${step}`,
                                        row,
                                        step,
                                      }),
                                    ],
                                  }
                                )
                              )
                            )
                          : null,
                      ]
                    ),
                  ],
                }
              )
            ),
        }
      );
    },
  {
    inheritAttrs: false,
    name: "Sequencer",
    props: [
      "beatEvery",
      "rowLabels",
      "shadeByVelocity",
      "showVelocity",
      "size",
      "velocityRow",
    ],
  }
);
