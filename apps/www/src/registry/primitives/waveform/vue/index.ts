import { createParts } from "@ui-sdk/vue/primitive";
import { defineComponent, h } from "vue";
import {
  type DescribeBand,
  type DescribeCue,
  type DescribeEdit,
  type DescribeGainPoint,
  type DescribeMarker,
  type WaveformEditHandle,
  waveform,
} from "@/primitives/waveform";

/** Which element each part is. */
const parts = createParts(waveform, {
  control: "div",
  warp: "div",
  "warp-input": "input",
  box: "div",
  "box-input": "input",
  cues: "div",
  edit: "div",
  "fade-in": "div",
  "fade-in-input": "input",
  "fade-out": "div",
  "fade-out-input": "input",
  gain: "div",
  "gain-input": "input",
  "gain-line": "div",
  "gain-line-input": "input",
  move: "div",
  "move-input": "input",
  measure: "div",
  others: "div",
  gaps: "div",
  clipping: "div",
  edges: "div",
  grid: "div",
  guides: "div",
  snap: "div",
  hover: "div",
  input: "input",
  "level-input": "input",
  "level-lines": "div",
  "level-ruler": "div",
  marker: "div",
  "marker-lines": "div",
  markers: "div",
  "markers-input": "input",
  playhead: "div",
  region: "div",
  "region-end": "div",
  "region-end-input": "input",
  "region-start": "div",
  "region-start-input": "input",
  root: "div",
  ruler: "div",
  selection: "div",
  "selection-end": "div",
  "selection-end-input": "input",
  "selection-start": "div",
  "selection-start-input": "input",
  "scroll-input": "input",
  "scroll-thumb": "div",
  scrollbar: "div",
  thumb: "div",
  "track-foot": "div",
  "track-head": "button",
  "track-lock": "button",
  "track-mute": "button",
  "track-scrollbar": "div",
  "track-solo": "button",
  spectrogram: "canvas",
  notes: "canvas",
  take: "canvas",
  wave: "canvas",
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

/** Where the window is in the whole sound: a drag or its native input's keys scroll it. */
const Scrollbar = defineComponent(
  (
    props: { getAriaValueText?: (value: number, duration: number) => string },
    { attrs, slots }
  ) =>
    () => {
      const { naming, rest } = split(attrs);
      return h(parts.Scrollbar, rest, {
        default: () => [
          slots.default?.(),
          h(parts.ScrollInput, {
            ...naming,
            getAriaValueText: props.getAriaValueText,
          }),
        ],
      });
    },
  {
    inheritAttrs: false,
    name: "WaveformScrollbar",
    props: ["getAriaValueText"],
  }
);

/** Resizes one edge of the selection, by dragging or from the keyboard through its native input. */
const SelectionHandle = defineComponent(
  (
    props: {
      edge: "end" | "start";
      getAriaValueText?: (value: number, duration: number) => string;
    },
    { attrs, slots }
  ) =>
    () => {
      const { naming, rest } = split(attrs);
      const Handle =
        props.edge === "start" ? parts.SelectionStart : parts.SelectionEnd;
      const Input =
        props.edge === "start"
          ? parts.SelectionStartInput
          : parts.SelectionEndInput;
      return h(Handle, rest, {
        default: () => [
          slots.default?.(),
          h(Input, {
            ...naming,
            getAriaValueText: props.getAriaValueText,
          }),
        ],
      });
    },
  {
    inheritAttrs: false,
    name: "WaveformSelectionHandle",
    props: ["edge", "getAriaValueText"],
  }
);

/** What each handle of an edit is made of. */
const editParts = {
  "fade-in": [parts.FadeIn, parts.FadeInInput],
  "fade-out": [parts.FadeOut, parts.FadeOutInput],
  gain: [parts.Gain, parts.GainInput],
  move: [parts.Move, parts.MoveInput],
} as const;

/** Edits the selection by a drag, or from the keyboard through its native input: the arrows draw the edit, Enter asks it, Escape drops it. */
const EditHandle = defineComponent(
  (
    props: { edit: WaveformEditHandle; getAriaValueText?: DescribeEdit },
    { attrs, slots }
  ) =>
    () => {
      const { naming, rest } = split(attrs);
      const [Handle, Input] = editParts[props.edit];
      return h(Handle, rest, {
        default: () => [
          slots.default?.(),
          h(Input, {
            ...naming,
            getAriaValueText: props.getAriaValueText,
          }),
        ],
      });
    },
  {
    inheritAttrs: false,
    name: "WaveformEditHandle",
    props: ["edit", "getAriaValueText"],
  }
);

/** The cue moved, with the sound either side stretching: a drag with `mod` held moves one, and its native input does it from the keys. */
const Warp = defineComponent(
  (props: { getAriaValueText?: DescribeCue }, { attrs }) =>
    () => {
      const { naming, rest } = split(attrs);
      return h(parts.Warp, rest, {
        default: () => [
          h(parts.WarpInput, {
            ...naming,
            getAriaValueText: props.getAriaValueText,
          }),
        ],
      });
    },
  {
    inheritAttrs: false,
    name: "WaveformWarp",
    props: ["getAriaValueText"],
  }
);

/** The markers' names in a strip of their own: a press selects a marker's place, a drag moves it, a double-click names it, and its native input does it from the keys. */
const Markers = defineComponent(
  (props: { getAriaValueText?: DescribeMarker }, { attrs }) =>
    () => {
      const { naming, rest } = split(attrs);
      return h(parts.Markers, rest, {
        default: () => [
          h(parts.MarkersInput, {
            ...naming,
            getAriaValueText: props.getAriaValueText,
          }),
        ],
      });
    },
  {
    inheritAttrs: false,
    name: "WaveformMarkers",
    props: ["getAriaValueText"],
  }
);

/** The box of a spectrogram, a time range and a band: a drag with `mod` held draws it, and its native input moves the band from the keys. */
const Box = defineComponent(
  (props: { getAriaValueText?: DescribeBand }, { attrs }) =>
    () => {
      const { naming, rest } = split(attrs);
      return h(parts.Box, rest, {
        default: () => [
          h(parts.BoxInput, {
            ...naming,
            getAriaValueText: props.getAriaValueText,
          }),
        ],
      });
    },
  {
    inheritAttrs: false,
    name: "WaveformBox",
    props: ["getAriaValueText"],
  }
);

/** The gain line over the sound: a press puts a point and a drag moves it, a double-click takes it off, and its native input does it from the keys. */
const GainLine = defineComponent(
  (props: { getAriaValueText?: DescribeGainPoint }, { attrs }) =>
    () => {
      const { naming, rest } = split(attrs);
      return h(parts.GainLine, rest, {
        default: () => [
          h(parts.GainLineInput, {
            ...naming,
            getAriaValueText: props.getAriaValueText,
          }),
        ],
      });
    },
  {
    inheritAttrs: false,
    name: "WaveformGainLine",
    props: ["getAriaValueText"],
  }
);

/** The levels beside the sound: the wheel, a drag, a pinch or its native input's keys zoom and scroll them, and a double-click shows full scale. */
const LevelRuler = defineComponent(
  (
    props: { getAriaValueText?: (low: number, high: number) => string },
    { attrs, slots }
  ) =>
    () => {
      const { naming, rest } = split(attrs);
      return h(parts.LevelRuler, rest, {
        default: () => [
          slots.default?.(),
          h(parts.LevelInput, {
            ...naming,
            getAriaValueText: props.getAriaValueText,
          }),
        ],
      });
    },
  {
    inheritAttrs: false,
    name: "WaveformLevelRuler",
    props: ["getAriaValueText"],
  }
);

export const Waveform = {
  Box,
  Warp,
  Cues: parts.Cues,
  Edit: parts.Edit,
  EditHandle,
  GainLine,
  Gaps: parts.Gaps,
  Clipping: parts.Clipping,
  Edges: parts.Edges,
  Grid: parts.Grid,
  Measure: parts.Measure,
  Others: parts.Others,
  Guides: parts.Guides,
  Snap: parts.Snap,
  Selection: parts.Selection,
  SelectionHandle,
  Spectrogram: parts.Spectrogram,
  Notes: parts.Notes,
  Take: parts.Take,
  Wave: parts.Wave,
  Control,
  Hover: parts.Hover,
  LevelLines: parts.LevelLines,
  LevelRuler,
  Marker: parts.Marker,
  MarkerLines: parts.MarkerLines,
  Markers,
  Playhead: parts.Playhead,
  Region: parts.Region,
  RegionHandle,
  Root: parts.Root,
  Ruler: parts.Ruler,
  ScrollThumb: parts.ScrollThumb,
  Scrollbar,
  Thumb: parts.Thumb,
  TrackFoot: parts.TrackFoot,
  TrackHead: parts.TrackHead,
  TrackLock: parts.TrackLock,
  TrackMute: parts.TrackMute,
  TrackScrollbar: parts.TrackScrollbar,
  TrackSolo: parts.TrackSolo,
};
