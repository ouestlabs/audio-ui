import { createParts } from "@ui-sdk/vue/primitive";
import { type Component, defineComponent, h, type VNodeChild } from "vue";
import { timeline } from "../core";

/** Which element each part is. */
const parts = createParts(timeline, {
  clip: "div",
  "clip-fade-in": "svg",
  "clip-fade-in-curve": "div",
  "clip-fade-in-curve-input": "input",
  "clip-fade-in-handle": "div",
  "clip-fade-in-input": "input",
  "clip-fade-out": "svg",
  "clip-fade-out-curve": "div",
  "clip-fade-out-curve-input": "input",
  "clip-fade-out-handle": "div",
  "clip-fade-out-input": "input",
  "clip-header": "div",
  "clip-input": "input",
  "clip-trim-end": "div",
  "clip-trim-end-input": "input",
  "clip-trim-start": "div",
  "clip-trim-start-input": "input",
  lane: "div",
  mark: "div",
  navigator: "div",
  "navigator-end": "div",
  "navigator-end-input": "input",
  "navigator-start": "div",
  "navigator-start-input": "input",
  "navigator-window": "div",
  "navigator-window-input": "input",
  playhead: "div",
  region: "div",
  "region-end": "div",
  "region-end-input": "input",
  "region-input": "input",
  "region-start": "div",
  "region-start-input": "input",
  root: "div",
  ruler: "div",
  "ruler-input": "input",
  track: "div",
  "track-header": "div",
  "track-resize-handle": "div",
  "track-resize-input": "input",
  viewport: "div",
});

const NAMING = ["aria-describedby", "aria-label", "aria-labelledby"];

/** The naming attributes among `attrs`, and the rest. */
function split(attrs: Record<string, unknown>) {
  const naming: Record<string, unknown> = {};
  const rest: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(attrs)) {
    (NAMING.includes(key) ? naming : rest)[key] = value;
  }
  return { naming, rest };
}

type Pair = readonly [host: Component, input: Component];

interface HolderOptions {
  /** The props that name what the part belongs to, which the host and its input both take: `clip`, `region`, `track`. */
  keys?: readonly string[];
  /** Whether the input is left out when `movable` is `false`; `movable` is `true` unless given. */
  movable?: boolean;
}

/**
 * A part and the native `<input type="range">` it holds, which takes the
 * focus, the keys and the name: the naming attributes go to the input, the
 * keys of the part to both, and `edge` picks which part of a pair it is.
 */
function holder(
  name: string,
  pick: (edge: string | undefined) => Pair,
  options: HolderOptions = {}
) {
  const keys = options.keys ?? [];
  return defineComponent(
    (props: Record<string, unknown>, { attrs, slots }) =>
      () => {
        const { naming, rest } = split(attrs);
        const [Host, Input] = pick(props.edge as string | undefined);
        const keyed = Object.fromEntries(keys.map((key) => [key, props[key]]));
        const movable = props.movable ?? true;
        const hostProps = options.movable
          ? { ...rest, ...keyed, movable }
          : { ...rest, ...keyed };
        return h(Host, hostProps, {
          default: () => [
            slots.default?.(),
            options.movable && movable === false
              ? null
              : h(Input, {
                  ...naming,
                  ...keyed,
                  getAriaValueText: props.getAriaValueText,
                }),
          ],
        });
      },
    {
      inheritAttrs: false,
      name,
      props: [
        ...keys,
        "edge",
        "getAriaValueText",
        ...(options.movable ? ["movable"] : []),
      ],
    }
  );
}

/**
 * The lane that moves the position: a press jumps to the pointer and a drag
 * scrubs, on the grid unless Cmd/Ctrl is held. It holds the native
 * `<input type="range">` that takes focus and the keys and carries the name.
 */
const Ruler = holder("TimelineRuler", () => [parts.Ruler, parts.RulerInput]);

/** Sets the track's height: by dragging, or from the keyboard through its native input. */
const TrackResizeHandle = holder(
  "TimelineTrackResizeHandle",
  () => [parts.TrackResizeHandle, parts.TrackResizeInput],
  { keys: ["track"] }
);

/**
 * A stretch of a source laid on a lane: a recording, a pattern. Its own native
 * `<input type="range">` moves it from the keyboard and carries its name,
 * unless it is not `movable`.
 */
const Clip = holder("TimelineClip", () => [parts.Clip, parts.ClipInput], {
  keys: ["clip"],
  movable: true,
});

/** Trims one edge of the clip, by dragging or from the keyboard through its native input. */
const ClipHandle = holder(
  "TimelineClipHandle",
  (edge) =>
    edge === "start"
      ? [parts.ClipTrimStart, parts.ClipTrimStartInput]
      : [parts.ClipTrimEnd, parts.ClipTrimEndInput],
  { keys: ["clip"] }
);

/** Sets one fade of the clip, by dragging or from the keyboard through its native input. */
const ClipFadeHandle = holder(
  "TimelineClipFadeHandle",
  (edge) =>
    edge === "in"
      ? [parts.ClipFadeInHandle, parts.ClipFadeInInput]
      : [parts.ClipFadeOutHandle, parts.ClipFadeOutInput],
  { keys: ["clip"] }
);

/** A handle on the middle of a fade's curve: drag it up for a faster fade, down for a slower one, or step the shape through its native input. */
const ClipFadeCurve = holder(
  "TimelineClipFadeCurve",
  (edge) =>
    edge === "in"
      ? [parts.ClipFadeInCurve, parts.ClipFadeInCurveInput]
      : [parts.ClipFadeOutCurve, parts.ClipFadeOutCurveInput],
  { keys: ["clip"] }
);

/** The stretch the viewport shows, inside the navigator: dragging it scrolls. */
const NavigatorWindow = holder("TimelineNavigatorWindow", () => [
  parts.NavigatorWindow,
  parts.NavigatorWindowInput,
]);

/** An edge of the navigator's window: dragging it zooms, holding the other edge still. */
const NavigatorHandle = holder("TimelineNavigatorHandle", (edge) =>
  edge === "start"
    ? [parts.NavigatorStart, parts.NavigatorStartInput]
    : [parts.NavigatorEnd, parts.NavigatorEndInput]
);

/** A stretch laid over a lane, such as a loop or a selection. */
const Region = holder(
  "TimelineRegion",
  () => [parts.Region, parts.RegionInput],
  {
    keys: ["region"],
    movable: true,
  }
);

/** Resizes one edge of a region, by dragging or from the keyboard through its native input. */
const RegionHandle = holder(
  "TimelineRegionHandle",
  (edge) =>
    edge === "start"
      ? [parts.RegionStart, parts.RegionStartInput]
      : [parts.RegionEnd, parts.RegionEndInput],
  { keys: ["region"] }
);

/** A point of interest at a `value`. Its name defaults to its value, which is enough for one that does not move. */
const Mark = defineComponent(
  (props: { mark?: string; value: number }, { attrs, slots }) =>
    () =>
      h(
        parts.Mark,
        {
          ...attrs,
          mark: props.mark ?? String(props.value),
          value: props.value,
        },
        slots
      ),
  { inheritAttrs: false, name: "TimelineMark", props: ["mark", "value"] }
);

/** Shades a fade of the clip: its curve, in a 1 by 1 box. Style its `color` for the line, and `--clip-fade-shade` for the fill. */
const ClipFade = defineComponent(
  (props: { clip: string; edge?: "in" | "out" }, { attrs }) =>
    () => {
      const Fade = props.edge === "in" ? parts.ClipFadeIn : parts.ClipFadeOut;
      return h(
        Fade,
        { ...attrs, clip: props.clip },
        {
          default: ({ state }: { state: { fill: string; line: string } }) =>
            [
              h("path", {
                d: state.fill,
                style: { fill: "var(--clip-fade-shade, currentColor)" },
              }),
              h("path", {
                d: state.line,
                fill: "none",
                stroke: "currentColor",
                "stroke-width": 1.5,
                "vector-effect": "non-scaling-stroke",
              }),
            ] as VNodeChild,
        }
      );
    },
  { inheritAttrs: false, name: "TimelineClipFade", props: ["clip", "edge"] }
);

export const Timeline = {
  Clip,
  ClipFade,
  ClipFadeCurve,
  ClipFadeHandle,
  ClipHandle,
  ClipHeader: parts.ClipHeader,
  Lane: parts.Lane,
  Mark,
  Navigator: parts.Navigator,
  NavigatorHandle,
  NavigatorWindow,
  Playhead: parts.Playhead,
  Region,
  RegionHandle,
  Root: parts.Root,
  Ruler,
  Track: parts.Track,
  TrackHeader: parts.TrackHeader,
  TrackResizeHandle,
  Viewport: parts.Viewport,
};
