import { createParts } from "@ui-sdk/vue/primitive";
import { defineComponent, h } from "vue";
import { waveform } from "../core";

/** Which element each part is. */
const parts = createParts(waveform, {
  bar: "span",
  bars: "div",
  canvas: "canvas",
  control: "div",
  hover: "div",
  input: "input",
  marker: "div",
  playhead: "div",
  region: "div",
  "region-end": "div",
  "region-end-input": "input",
  "region-start": "div",
  "region-start-input": "input",
  root: "div",
  thumb: "div",
});

const NAMING = ["aria-describedby", "aria-label", "aria-labelledby"] as const;

/** The naming attributes among `attrs`, and the rest. */
function split(attrs: Record<string, unknown>) {
  const naming: Record<string, unknown> = {};
  const rest: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(attrs)) {
    (NAMING.includes(key as (typeof NAMING)[number]) ? naming : rest)[key] =
      value;
  }
  return { naming, rest };
}

/**
 * The seekable surface: a press jumps to the pointer and a drag scrubs. It
 * holds the native `<input type="range">` that takes focus, handles the
 * keyboard and carries the accessible name. Leave it out for a waveform that
 * is only shown. Give it `getAriaValueText` to say the position, e.g.
 * `"0:12 of 1:42"`.
 */
const Control = defineComponent(
  (
    props: { getAriaValueText?: (value: number, duration: number) => string },
    { attrs, slots }
  ) =>
    () => {
      const { naming, rest } = split(attrs);
      return h(parts.Control, rest, {
        default: () => [
          slots.default?.(),
          h(parts.Input, {
            ...naming,
            getAriaValueText: props.getAriaValueText,
          }),
        ],
      });
    },
  { inheritAttrs: false, name: "WaveformControl", props: ["getAriaValueText"] }
);

/**
 * The levels as a fixed number of elements, one `Waveform.Bar` each, styled in
 * plain CSS from `--waveform-level`. Give a `default` slot taking `{ index,
 * count }` to draw a bar of your own.
 */
const Bars = defineComponent(
  (props: { count?: number }, { attrs, slots }) =>
    () => {
      const count = props.count ?? 24;
      return h(
        parts.Bars,
        { ...attrs, count },
        {
          default: () =>
            Array.from({ length: count }, (_, index) =>
              slots.default
                ? slots.default({ count, index })
                : h(parts.Bar, { index, key: index })
            ),
        }
      );
    },
  { inheritAttrs: false, name: "WaveformBars", props: ["count"] }
);

/** Resizes one edge of a region, by dragging or from the keyboard through its native input. */
const RegionHandle = defineComponent(
  (
    props: {
      edge: "end" | "start";
      getAriaValueText?: (value: number, duration: number) => string;
      region: string;
    },
    { attrs, slots }
  ) =>
    () => {
      const { naming, rest } = split(attrs);
      const Handle =
        props.edge === "start" ? parts.RegionStart : parts.RegionEnd;
      const Input =
        props.edge === "start" ? parts.RegionStartInput : parts.RegionEndInput;
      return h(
        Handle,
        { ...rest, region: props.region },
        {
          default: () => [
            slots.default?.(),
            h(Input, {
              ...naming,
              getAriaValueText: props.getAriaValueText,
              region: props.region,
            }),
          ],
        }
      );
    },
  {
    inheritAttrs: false,
    name: "WaveformRegionHandle",
    props: ["edge", "getAriaValueText", "region"],
  }
);

export const Waveform = {
  Bar: parts.Bar,
  Bars,
  Canvas: parts.Canvas,
  Control,
  Hover: parts.Hover,
  Marker: parts.Marker,
  Playhead: parts.Playhead,
  Region: parts.Region,
  RegionHandle,
  Root: parts.Root,
  Thumb: parts.Thumb,
};
