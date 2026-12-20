import { createParts } from "@ui-sdk/vue/primitive";
import { defineComponent, h } from "vue";
import {
  channelLabel,
  type MeterPublicState,
  meter,
} from "@/components/audio-ui/meter/core";
import { cn } from "@/lib/utils";

/*
 * What the meter wears in Vue: the same classes as `react` and `web` give its
 * parts. The page edits them here, in its own file.
 */
/**
 * How each part of the meter is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the meter's props: the React meter applies
 * these classes, and `registry:build` writes them as plain CSS on the parts for
 * every other framework. The root carries `data-orientation`, `data-size` and
 * `data-marks` when it has a scale.
 */
export const meterParts = Object.freeze({
  // Room for the scale's labels beside the channels.
  meter:
    "relative flex select-none gap-1 data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-fit data-[orientation=horizontal]:flex-col data-marks:data-[orientation=vertical]:me-8 data-marks:data-[orientation=horizontal]:mb-6",
  "meter-channel":
    "rounded-[min(var(--radius-sm),6px)] bg-[color:var(--audio-groove,color-mix(in_oklab,var(--input)_70%,transparent))] transition-shadow duration-150 ease-out data-clipping:ring-2 data-clipped:ring-2 data-clipping:ring-destructive data-clipped:ring-destructive relative flex-1 overflow-hidden data-[orientation=horizontal]:h-(--meter-thickness,auto) data-[orientation=horizontal]:flex-none data-[orientation=vertical]:w-(--meter-thickness,auto) data-[orientation=vertical]:flex-none",
  "meter-indicator":
    "bg-[color:var(--audio-level,var(--success))] data-warning:bg-[color:var(--audio-warn,var(--warning))] data-clipping:bg-[color:var(--audio-clip,var(--destructive))] data-clipped:bg-[color:var(--audio-clip,var(--destructive))] absolute inset-0",
  "meter-peak":
    "bg-[color:var(--audio-readout,var(--foreground))] absolute data-[orientation=horizontal]:top-0 data-[orientation=horizontal]:bottom-0 data-[orientation=horizontal]:w-0.5 data-[orientation=vertical]:right-0 data-[orientation=vertical]:left-0 data-[orientation=vertical]:h-0.5",
  "meter-mark":
    "text-[color:var(--audio-print,var(--muted-foreground))] flex items-center gap-1 text-[10px] tabular-nums data-[orientation=vertical]:left-full data-[orientation=vertical]:ms-1 data-[orientation=horizontal]:top-full data-[orientation=horizontal]:mt-1 data-[orientation=horizontal]:-translate-x-1/2 data-[orientation=vertical]:translate-y-1/2 data-[orientation=horizontal]:flex-col",
  "meter-mark-tick":
    "bg-current opacity-40 data-[orientation=horizontal]:h-1 data-[orientation=horizontal]:w-px data-[orientation=vertical]:h-px data-[orientation=vertical]:w-1.5",
  "meter-mark-label":
    "min-w-4 text-end data-[orientation=horizontal]:text-center",
});

/** The parts whose look changes with the meter's `data-size`, by size. */
export const meterSizes = Object.freeze({
  meter: Object.freeze({
    default:
      "data-[orientation=vertical]:h-48 data-[orientation=vertical]:[--meter-thickness:--spacing(3.5)] data-[orientation=horizontal]:[--meter-thickness:--spacing(3)]",
    lg: "data-[orientation=vertical]:h-64 data-[orientation=vertical]:[--meter-thickness:--spacing(4.5)] data-[orientation=horizontal]:[--meter-thickness:--spacing(4)]",
    sm: "data-[orientation=vertical]:h-32 data-[orientation=vertical]:[--meter-thickness:--spacing(2.5)] data-[orientation=horizontal]:[--meter-thickness:--spacing(2)]",
  }),
});

/** Which element each part is. */
const parts = createParts(meter, {
  channel: "div",
  indicator: "div",
  label: "span",
  mark: "div",
  peak: "div",
  root: "div",
  track: "div",
  value: "span",
});

const decibels = (formattedValue: string) => `${formattedValue} dB`;

/**
 * The meter, drawn as the React one is: a channel for each level, with its bar
 * and its peak, and a mark for each graduation. Give it `size`, `orientation`,
 * `marks` and `peakMarks`; the rest, such as `source`, `min`, `max` and
 * `scale`, goes to the meter.
 */
export const Meter = defineComponent(
  (
    props: {
      marks?: readonly number[];
      orientation?: "horizontal" | "vertical";
      peakMarks?: "hidden" | "visible";
      size?: keyof typeof meterSizes.meter;
    },
    { attrs }
  ) =>
    () => {
      const size = props.size ?? "default";
      const orientation = props.orientation ?? "vertical";
      const { "aria-label": label, class: extra, ...rest } = attrs;
      return h(
        parts.Root,
        {
          scale: "iec",
          ...rest,
          "aria-label": label as string | undefined,
          class: cn(meterParts.meter, meterSizes.meter[size], extra as string),
          "data-marks": props.marks ? "labels" : undefined,
          "data-size": size,
          "data-slot": "meter",
          orientation,
        },
        {
          default: ({ state }: { state: MeterPublicState }) => [
            ...Array.from({ length: state.channelCount }, (_, index) =>
              h(
                parts.Channel,
                {
                  "aria-label": label
                    ? channelLabel(String(label), index, state.channelCount)
                    : undefined,
                  class: meterParts["meter-channel"],
                  getAriaValueText: decibels,
                  index,
                  key: index,
                },
                {
                  default: () => [
                    h(parts.Indicator, {
                      class: meterParts["meter-indicator"],
                    }),
                    props.peakMarks === "hidden"
                      ? null
                      : h(parts.Peak, { class: meterParts["meter-peak"] }),
                  ],
                }
              )
            ),
            ...(props.marks ?? []).map((level) =>
              h(
                parts.Mark,
                { class: meterParts["meter-mark"], key: level, value: level },
                {
                  default: () => [
                    h("span", {
                      "aria-hidden": "true",
                      class: meterParts["meter-mark-tick"],
                      "data-orientation": orientation,
                      "data-slot": "meter-mark-tick",
                    }),
                    h(
                      "span",
                      {
                        class: meterParts["meter-mark-label"],
                        "data-slot": "meter-mark-label",
                      },
                      String(level)
                    ),
                  ],
                }
              )
            ),
          ],
        }
      );
    },
  {
    inheritAttrs: false,
    name: "Meter",
    props: ["marks", "orientation", "peakMarks", "size"],
  }
);
