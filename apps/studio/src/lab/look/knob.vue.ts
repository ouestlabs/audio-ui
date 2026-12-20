import type { NumberFormat } from "@ui-sdk/core/number";
import { createParts } from "@ui-sdk/vue/primitive";
import { defineComponent, h } from "vue";
import {
  type ArcState,
  DEFAULT_ARC_STROKE_WIDTH,
  type KnobPublicState,
  knob,
} from "@/components/audio-ui/knob/core";
import { cn } from "@/lib/utils";

/*
 * What the knob wears in Vue: the same classes as `react.tsx` and `web.ts`
 * give its parts. The page edits them here, in its own file.
 */
/**
 * How each part of the knob is drawn, by its `data-slot`. A part's look follows
 * its attributes, never the knob's props: the React knob applies these classes,
 * and `registry:build` writes them as plain CSS on the parts for every other
 * framework. The root carries `data-size`, `data-marks` (`ticks` or `labels`)
 * and `data-readout` (`auto` or `always`) for the parts to read.
 */
export const knobParts = Object.freeze({
  knob: "rounded-full border border-transparent ring-1 ring-foreground/10 transition-[border-color,box-shadow] duration-150 ease-out focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 hover:ring-2 hover:ring-ring/40 has-[[data-slot=knob-control]:active]:border-ring has-[[data-slot=knob-control]:active]:ring-3 has-[[data-slot=knob-control]:active]:ring-ring motion-reduce:transition-none group/knob relative inline-flex outline-none data-disabled:cursor-not-allowed data-[marks=ticks]:mx-2 data-[marks=ticks]:mt-2 data-[marks=ticks]:not-data-readout:mb-2 data-[marks=labels]:mx-5 data-[marks=labels]:mt-5 data-[marks=labels]:not-data-readout:mb-5 data-readout:mb-8 data-[marks=labels]:data-readout:mb-12",
  "knob-control":
    "bg-[color:var(--audio-socket,var(--secondary))] text-secondary-foreground shadow-xs transition-[color,background-color,box-shadow,border-color,opacity] duration-150 ease-out hover:bg-[color:var(--audio-socket,color-mix(in_oklab,var(--secondary)_90%,transparent))] active:shadow-[inset_0_-14px_28px_-12px_rgb(0_0_0/0.14)] motion-reduce:transition-none dark:bg-[color:var(--audio-socket,color-mix(in_oklab,var(--secondary)_60%,transparent))] dark:hover:bg-[color:var(--audio-socket,color-mix(in_oklab,var(--secondary)_70%,transparent))] dark:active:shadow-[inset_0_-14px_28px_-12px_rgb(0_0_0/0.28)] transform-[translateZ(0)] relative isolate flex size-full cursor-grab touch-none select-none outline-none [clip-path:circle(50%_at_50%_50%)] focus-visible:outline-none active:cursor-grabbing data-disabled:pointer-events-none data-disabled:opacity-50 data-[drag-mode=vertical]:cursor-ns-resize data-[drag-mode=vertical]:active:cursor-ns-resize",
  "knob-body":
    "rounded-full bg-[color:var(--audio-cap,var(--card))] text-card-foreground ring-1 ring-foreground/10 transition-transform duration-100 ease-out motion-reduce:transition-none absolute z-0",
  "knob-track":
    "text-[color:var(--audio-accent,var(--primary))] [&_path]:stroke-current pointer-events-none absolute inset-0 z-1 block size-full opacity-22",
  "knob-indicator":
    "text-[color:var(--audio-accent,var(--primary))] [&_path]:stroke-current pointer-events-none absolute inset-0 z-1 block size-full",
  "knob-thumb": "pointer-events-none absolute inset-0 z-2",
  "knob-needle":
    "text-[color:var(--audio-accent,var(--primary))] block size-full",
  "knob-mark-tick":
    "bg-[color:var(--audio-print,color-mix(in_oklab,var(--muted-foreground)_40%,transparent))] transition-colors duration-150 ease-out in-data-[selected]:data-[color]:bg-[color:var(--audio-accent,var(--primary))] motion-reduce:transition-none -top-2.5 absolute left-1/2 h-1.5 w-px -translate-x-1/2",
  "knob-mark-label":
    "text-[10px] leading-none text-[color:var(--audio-print,var(--muted-foreground))] tabular-nums in-data-[selected]:text-[color:var(--audio-readout,var(--foreground))] -top-6 absolute left-1/2 -translate-x-1/2 [rotate:calc(var(--knob-mark-angle)*-1)]",
  // The readout hangs under the dial, below the labels at the ends of the sweep. Shown on demand, it appears while the knob is hovered, turned or focused.
  "knob-value-input":
    "w-full min-w-[8ch] bg-transparent text-center outline-none aria-invalid:underline aria-invalid:decoration-destructive aria-invalid:decoration-wavy",
  "knob-value":
    "rounded-[min(var(--radius-sm),6px)] bg-[color:var(--audio-readout,var(--foreground))] px-1.5 py-0.5 font-medium text-[10px] text-[color:var(--audio-readout-ink,var(--background))] tabular-nums leading-none shadow-sm pointer-events-none absolute top-full left-1/2 z-10 mt-1 -translate-x-1/2 whitespace-nowrap in-data-[marks=labels]:mt-6 data-editable:pointer-events-auto data-editable:cursor-text in-data-[readout=auto]:opacity-0 in-data-[readout=auto]:transition-opacity in-data-[readout=auto]:duration-150 in-data-[readout=auto]:ease-out in-data-[readout=auto]:motion-reduce:transition-none group-hover/knob:opacity-100 group-has-focus-visible/knob:opacity-100 group-data-dragging/knob:opacity-100 data-editing:opacity-100",
});

/** The parts whose look changes with the knob's `data-size`, by size. */
export const knobSizes = Object.freeze({
  knob: Object.freeze({
    default: "size-12",
    lg: "size-16",
    sm: "size-11",
    xl: "size-24",
    xs: "size-8",
  }),
  "knob-body": Object.freeze({
    default: "inset-1.5",
    lg: "inset-2",
    sm: "inset-1",
    xl: "inset-2.5",
    xs: "inset-1",
  }),
});

/** Which element each part is. */
const parts = createParts(knob, {
  control: "div",
  indicator: "svg",
  input: "input",
  label: "div",
  mark: "div",
  root: "div",
  thumb: "div",
  track: "svg",
  value: "output",
  "value-input": "input",
});

/** An arc in the part's own state, rendered as its content so the server writes it. */
const arc =
  (strokeWidth: number) =>
  ({ state }: { state: ArcState }) =>
    state.arc
      ? h("path", {
          d: state.arc,
          fill: "none",
          stroke: "currentColor",
          "stroke-linecap": "round",
          "stroke-width": strokeWidth,
        })
      : null;

/** The needle, a short line from the rim. */
const needle = () =>
  h(
    "svg",
    {
      "aria-hidden": "true",
      class: knobParts["knob-needle"],
      "data-slot": "knob-needle",
      viewBox: "0 0 48 48",
    },
    [
      h("line", {
        stroke: "currentColor",
        "stroke-linecap": "round",
        "stroke-width": 2.75,
        x1: 24,
        x2: 24,
        y1: 11.53,
        y2: 18.84,
      }),
    ]
  );

/** A graduation around the dial: a value, or a value and its label. */
export type KnobMark = number | { label?: string; value: number };

const markValue = (mark: KnobMark) =>
  typeof mark === "number" ? mark : mark.value;
const markLabel = (mark: KnobMark) =>
  typeof mark === "number" ? undefined : mark.label;

/** What the scale holds, for the parts to leave it room: labels, ticks alone, or nothing. */
function scaleOf(marks: readonly KnobMark[] | undefined) {
  if (!marks) {
    return;
  }
  return marks.some((mark) => markLabel(mark) !== undefined)
    ? "labels"
    : "ticks";
}

/** A graduation, as the React knob draws it: its tick, and its label if it has one. */
const graduation = (each: KnobMark) =>
  h(
    parts.Mark,
    { key: markValue(each), value: markValue(each) },
    {
      default: () => [
        h("span", {
          class: knobParts["knob-mark-tick"],
          "data-slot": "knob-mark-tick",
        }),
        markLabel(each) === undefined
          ? null
          : h(
              "span",
              {
                class: knobParts["knob-mark-label"],
                "data-slot": "knob-mark-label",
              },
              markLabel(each)
            ),
      ],
    }
  );

/**
 * The knob, drawn as the React one is: the body, the arcs, the thumb with its
 * needle and the native input that carries its name, the graduations, and the
 * readout. Give it `size` (`xs` to `xl`), `marks`, `valueLabel` (`auto`,
 * `always` or `hidden`) and `editableValue`; the rest, such as `value`, `min`,
 * `max` and `onValueChange`, goes to the knob.
 */
export const Knob = defineComponent(
  (
    props: {
      editableValue?: boolean;
      /** Prints the value in the readout, e.g. as `"8.7 kHz"`. Defaults to `format` and `locale`. */
      formatValue?: (value: number) => string;
      /** Graduations drawn around the dial, on its scale. */
      marks?: readonly KnobMark[];
      size?: keyof typeof knobSizes.knob;
      valueLabel?: "always" | "auto" | "hidden";
    },
    { attrs }
  ) =>
    () => {
      const size = props.size ?? "default";
      const valueLabel = props.valueLabel ?? "auto";
      const { "aria-label": label, class: extra, ...rest } = attrs;
      return h(
        parts.Root,
        {
          ...rest,
          class: cn(knobParts.knob, knobSizes.knob[size], extra as string),
          "data-marks": scaleOf(props.marks),
          "data-readout": valueLabel === "hidden" ? undefined : valueLabel,
          "data-size": size,
          "data-slot": "knob",
          editable: props.editableValue,
          // What the readout prints is what typing starts from.
          format:
            props.formatValue ?? (rest.format as NumberFormat | undefined),
        },
        {
          default: () => [
            h(
              parts.Control,
              { class: knobParts["knob-control"], "data-slot": "knob-control" },
              {
                default: () => [
                  h("div", {
                    class: cn(
                      knobParts["knob-body"],
                      knobSizes["knob-body"][size]
                    ),
                    "data-slot": "knob-body",
                  }),
                  h(
                    parts.Track,
                    {
                      class: knobParts["knob-track"],
                      "data-slot": "knob-track",
                    },
                    { default: arc(DEFAULT_ARC_STROKE_WIDTH) }
                  ),
                  h(
                    parts.Indicator,
                    {
                      class: knobParts["knob-indicator"],
                      "data-slot": "knob-indicator",
                    },
                    { default: arc(DEFAULT_ARC_STROKE_WIDTH) }
                  ),
                  h(
                    parts.Thumb,
                    {
                      class: knobParts["knob-thumb"],
                      "data-slot": "knob-thumb",
                    },
                    {
                      default: () => [
                        needle(),
                        h(parts.Input, { "aria-label": label as string }),
                      ],
                    }
                  ),
                ],
              }
            ),
            ...(props.marks ?? []).map(graduation),
            valueLabel === "hidden"
              ? null
              : h(
                  parts.Value,
                  { class: knobParts["knob-value"], "data-slot": "knob-value" },
                  {
                    default: ({ state }: { state: KnobPublicState }) => {
                      if (state.editing) {
                        return h(parts.ValueInput, {
                          "aria-label": label as string,
                          class: knobParts["knob-value-input"],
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
      );
    },
  {
    inheritAttrs: false,
    name: "Knob",
    props: ["editableValue", "formatValue", "marks", "size", "valueLabel"],
  }
);
