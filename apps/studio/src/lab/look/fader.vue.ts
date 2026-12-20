import type { NumberFormat } from "@ui-sdk/core/number";
import { createParts } from "@ui-sdk/vue/primitive";
import { defineComponent, h } from "vue";
import { type FaderPublicState, fader } from "@/components/audio-ui/fader/core";
import { cn } from "@/lib/utils";

/*
 * What the fader wears in Vue: the same classes as `react.tsx` and `web.ts`
 * give its parts. The page edits them here, in its own file.
 */
/**
 * How each part of the fader is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the fader's props: the React fader applies
 * these classes, and `registry:build` writes them as plain CSS on the parts for
 * every other framework. The root carries `data-orientation`, `data-size`,
 * `data-marks` (`ticks` or `labels`) and `data-readout` (`auto` or `always`).
 */
export const faderParts = Object.freeze({
  fader:
    "group/fader relative data-[orientation=vertical]:h-full data-[orientation=horizontal]:w-full data-disabled:cursor-not-allowed data-[marks=ticks]:data-[orientation=horizontal]:pb-3 data-[marks=ticks]:data-[orientation=vertical]:ps-3 data-[marks=labels]:data-[orientation=horizontal]:pb-6 data-[marks=labels]:data-[orientation=vertical]:ps-10",
  "fader-control":
    "relative flex w-full touch-none select-none items-center data-[orientation=vertical]:h-full data-[orientation=vertical]:min-h-[var(--fader-min-height,10rem)] data-[orientation=vertical]:w-auto data-[orientation=vertical]:flex-col data-[orientation=horizontal]:w-full data-[orientation=horizontal]:min-w-32 transition-opacity duration-150 ease-out motion-reduce:transition-none data-disabled:pointer-events-none data-disabled:opacity-50",
  "fader-track":
    "rounded-full bg-[color:var(--audio-groove,color-mix(in_oklab,var(--input)_90%,transparent))] relative grow cursor-pointer select-none overflow-hidden",
  "fader-indicator":
    "bg-[color:var(--audio-accent,var(--primary))] absolute select-none data-[orientation=horizontal]:h-full data-[orientation=vertical]:w-full data-[orientation=vertical]:bottom-0",
  "fader-scale":
    "pointer-events-none absolute group-data-[orientation=vertical]/fader:inset-y-0 group-data-[orientation=vertical]/fader:end-[calc(50%+0.75rem)] group-data-[orientation=horizontal]/fader:inset-x-0 group-data-[orientation=horizontal]/fader:top-[calc(50%+0.75rem)]",
  // A graduation is its tick, then its label: beside a vertical track the label reads first.
  "fader-mark":
    "flex items-center gap-1 group-data-[orientation=vertical]/fader:end-0 group-data-[orientation=vertical]/fader:translate-y-1/2 group-data-[orientation=vertical]/fader:flex-row-reverse group-data-[orientation=horizontal]/fader:-translate-x-1/2 group-data-[orientation=horizontal]/fader:flex-col",
  "fader-mark-tick":
    "bg-[color:var(--audio-print,color-mix(in_oklab,var(--muted-foreground)_40%,transparent))] transition-colors duration-150 ease-out in-data-[selected]:data-[color]:bg-[color:var(--audio-accent,var(--primary))] motion-reduce:transition-none group-data-[orientation=vertical]/fader:h-px group-data-[orientation=vertical]/fader:w-1.5 group-data-[orientation=horizontal]/fader:h-1.5 group-data-[orientation=horizontal]/fader:w-px",
  "fader-mark-label":
    "text-[10px] leading-none text-[color:var(--audio-print,var(--muted-foreground))] tabular-nums in-data-[selected]:text-[color:var(--audio-readout,var(--foreground))]",
  "fader-thumb":
    "border-ring border bg-[color:var(--audio-cap,var(--card))] transition-[color,box-shadow] hover:ring-2 hover:ring-ring/40 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 active:ring-3 active:ring-ring/50 motion-reduce:transition-none before:-inset-2 absolute z-10 block shrink-0 cursor-grab select-none outline-none before:absolute before:content-[''] active:cursor-grabbing data-disabled:pointer-events-none",
  "fader-thumb-inner":
    "flex h-full w-full items-center justify-center gap-0.5 data-[orientation=horizontal]:flex-row data-[orientation=vertical]:flex-col",
  "fader-thumb-mark":
    "bg-[color:var(--audio-accent,var(--primary))] opacity-50",
  // Beside the thumb, shown on demand while the fader is hovered, dragged or focused.
  "fader-value-input":
    "w-full min-w-[8ch] bg-transparent text-center outline-none aria-invalid:underline aria-invalid:decoration-destructive aria-invalid:decoration-wavy",
  "fader-value":
    "rounded-[min(var(--radius-sm),6px)] bg-[color:var(--audio-readout,var(--foreground))] px-1.5 py-0.5 font-medium text-[10px] text-[color:var(--audio-readout-ink,var(--background))] tabular-nums leading-none shadow-sm pointer-events-none absolute z-20 whitespace-nowrap data-editable:pointer-events-auto data-editable:cursor-text group-data-[orientation=vertical]/fader:start-full group-data-[orientation=vertical]/fader:top-1/2 group-data-[orientation=vertical]/fader:ms-2 group-data-[orientation=vertical]/fader:-translate-y-1/2 group-data-[orientation=horizontal]/fader:bottom-full group-data-[orientation=horizontal]/fader:left-1/2 group-data-[orientation=horizontal]/fader:mb-2 group-data-[orientation=horizontal]/fader:-translate-x-1/2 in-data-[readout=auto]:opacity-0 in-data-[readout=auto]:transition-opacity in-data-[readout=auto]:duration-150 in-data-[readout=auto]:ease-out in-data-[readout=auto]:motion-reduce:transition-none group-hover/fader:opacity-100 group-has-focus-visible/fader:opacity-100 group-has-data-dragging/fader:opacity-100 data-editing:opacity-100",
});

/** The parts whose look changes with the fader's `data-size`, by size. */
export const faderSizes = Object.freeze({
  "fader-track": Object.freeze({
    default:
      "data-[orientation=horizontal]:h-2 data-[orientation=vertical]:h-full data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-2",
    lg: "data-[orientation=horizontal]:h-2.5 data-[orientation=vertical]:h-full data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-2.5",
    sm: "data-[orientation=horizontal]:h-1.5 data-[orientation=vertical]:h-full data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-1.5",
  }),
  "fader-thumb": Object.freeze({
    default:
      "rounded-[min(var(--radius-md),10px)] data-[orientation=horizontal]:h-4 data-[orientation=vertical]:h-6 data-[orientation=horizontal]:w-6 data-[orientation=vertical]:w-4",
    lg: "rounded-[min(var(--radius-lg),12px)] data-[orientation=horizontal]:h-5 data-[orientation=vertical]:h-7 data-[orientation=horizontal]:w-7 data-[orientation=vertical]:w-5",
    sm: "rounded-[min(var(--radius-sm),8px)] data-[orientation=horizontal]:h-3.5 data-[orientation=vertical]:h-5 data-[orientation=horizontal]:w-5 data-[orientation=vertical]:w-3.5",
  }),
  "fader-thumb-inner": Object.freeze({
    default:
      "data-[orientation=horizontal]:px-1.5 data-[orientation=horizontal]:py-1 data-[orientation=vertical]:px-1 data-[orientation=vertical]:py-1.5",
    lg: "data-[orientation=horizontal]:px-2 data-[orientation=horizontal]:py-1 data-[orientation=vertical]:px-1 data-[orientation=vertical]:py-2",
    sm: "data-[orientation=horizontal]:px-1 data-[orientation=horizontal]:py-0.5 data-[orientation=vertical]:px-0.5 data-[orientation=vertical]:py-1",
  }),
  "fader-thumb-mark": Object.freeze({
    default:
      "data-[orientation=horizontal]:h-2.5 data-[orientation=vertical]:h-px data-[orientation=horizontal]:w-px data-[orientation=vertical]:w-2.5",
    lg: "data-[orientation=horizontal]:h-3 data-[orientation=vertical]:h-px data-[orientation=horizontal]:w-px data-[orientation=vertical]:w-3",
    sm: "data-[orientation=horizontal]:h-2.5 data-[orientation=vertical]:h-px data-[orientation=horizontal]:w-px data-[orientation=vertical]:w-2.5",
  }),
});

/** Which element each part is. */
const parts = createParts(fader, {
  control: "div",
  indicator: "div",
  input: "input",
  label: "div",
  mark: "div",
  root: "div",
  thumb: "div",
  track: "div",
  value: "output",
  "value-input": "input",
});

/** The marks on the thumb. */
const THUMB_MARKS = 3;

/**
 * The fader, drawn as the React one is: the track and its fill, the thumb
 * with its grip and the native input that carries its name, and the readout.
 * Give it `size`, `orientation`, `valueLabel`, `editableValue` and
 * `formatValue`; the rest, such as `value`, `min`, `max` and `onValueChange`,
 * goes to the fader.
 */
export const Fader = defineComponent(
  (
    props: {
      editableValue?: boolean;
      /** Prints the value in the readout and in what screen readers announce. */
      formatValue?: (value: number) => string;
      orientation?: "horizontal" | "vertical";
      size?: "default" | "lg" | "sm";
      valueLabel?: "always" | "auto" | "hidden";
    },
    { attrs }
  ) =>
    () => {
      const size = props.size ?? "default";
      const orientation = props.orientation ?? "vertical";
      const valueLabel = props.valueLabel ?? "auto";
      const { "aria-label": label, class: extra, ...rest } = attrs;
      const sized = (slot: keyof typeof faderSizes) =>
        cn(faderParts[slot], faderSizes[slot][size]);
      return h(
        parts.Root,
        {
          ...rest,
          class: cn(faderParts.fader, extra as string),
          "data-readout": valueLabel === "hidden" ? undefined : valueLabel,
          "data-size": size,
          "data-slot": "fader",
          editable: props.editableValue,
          // What the readout prints is what typing starts from.
          format:
            props.formatValue ?? (rest.format as NumberFormat | undefined),
          orientation,
        },
        {
          default: () => [
            h(
              parts.Control,
              {
                class: faderParts["fader-control"],
                "data-slot": "fader-control",
              },
              {
                default: () => [
                  h(
                    parts.Track,
                    { class: sized("fader-track"), "data-slot": "fader-track" },
                    {
                      default: () => [
                        h(parts.Indicator, {
                          class: faderParts["fader-indicator"],
                          "data-slot": "fader-indicator",
                        }),
                      ],
                    }
                  ),
                  h(
                    parts.Thumb,
                    {
                      class: sized("fader-thumb"),
                      "data-slot": "fader-thumb",
                    },
                    {
                      default: () => [
                        h(
                          "div",
                          {
                            class: sized("fader-thumb-inner"),
                            "data-orientation": orientation,
                            "data-slot": "fader-thumb-inner",
                          },
                          Array.from({ length: THUMB_MARKS }, (_, index) =>
                            h("div", {
                              class: sized("fader-thumb-mark"),
                              "data-orientation": orientation,
                              "data-slot": "fader-thumb-mark",
                              key: index,
                            })
                          )
                        ),
                        h(parts.Input, {
                          "aria-label": label as string,
                          getAriaValueText: props.formatValue
                            ? (_formatted: string, value: number) =>
                                props.formatValue?.(value) ?? ""
                            : undefined,
                        }),
                        valueLabel === "hidden"
                          ? null
                          : h(
                              parts.Value,
                              {
                                class: faderParts["fader-value"],
                                "data-slot": "fader-value",
                              },
                              {
                                default: ({
                                  state,
                                }: {
                                  state: FaderPublicState;
                                }) => {
                                  if (state.editing) {
                                    return h(parts.ValueInput, {
                                      "aria-label": label as string,
                                      class: faderParts["fader-value-input"],
                                    });
                                  }
                                  return props.formatValue
                                    ? props.formatValue(state.value)
                                    : state.formatted;
                                },
                              }
                            ),
                      ],
                    }
                  ),
                ],
              }
            ),
          ],
        }
      );
    },
  {
    inheritAttrs: false,
    name: "Fader",
    props: [
      "editableValue",
      "formatValue",
      "orientation",
      "size",
      "valueLabel",
    ],
  }
);
