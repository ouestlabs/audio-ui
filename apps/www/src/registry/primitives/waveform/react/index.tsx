import { createParts } from "@ui-sdk/react/primitive";
import type { ComponentProps, ComponentType, ReactNode } from "react";
import {
  type DescribeBand,
  type DescribeCue,
  type DescribeEdit,
  type DescribeGainPoint,
  type DescribeMarker,
  type WaveformEditHandle,
  waveform,
} from "@/primitives/waveform";

const noop = () => undefined;

/** The parts that are native inputs: `input`, `rulerInput`, `inputX`. */
const INPUT_PART = /input[xy]?$/i;

/**
 * The kernel listens to the native inputs itself, so React sees a `value` and
 * no `onChange`: this tells it the field is read elsewhere, and keeps it from
 * warning of one.
 */
function quietInputs<Parts extends object>(source: Parts): Parts {
  const quiet: Record<string, unknown> = {};
  for (const [name, Part] of Object.entries(source)) {
    const Component = Part as ComponentType<{ onChange?: () => void }>;
    quiet[name] = INPUT_PART.test(name)
      ? (props: object) => <Component {...props} onChange={noop} />
      : Part;
  }
  return quiet as Parts;
}

/** Which element each part is. */
const parts = quietInputs(
  createParts(waveform, {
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
  })
);

type Naming = {
  "aria-describedby"?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
};

type ControlProps = ComponentProps<typeof parts.Control> &
  Naming & {
    /** Returns how the position is announced, e.g. `"0:12 of 1:42"`. Defaults to the played share, e.g. `"30%"`. */
    getAriaValueText?: (value: number, duration: number) => string;
  };

/**
 * The seekable surface: a press jumps to the pointer and a drag scrubs. It
 * holds the native `<input type="range">` that takes focus, handles the
 * keyboard and carries the accessible name. Leave it out for a waveform that
 * is only shown.
 */
function Control({
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children,
  getAriaValueText,
  ...props
}: ControlProps) {
  return (
    <parts.Control {...props}>
      {children as ReactNode}
      <parts.Input
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        getAriaValueText={getAriaValueText}
      />
    </parts.Control>
  );
}

type RegionHandleProps = Omit<
  ComponentProps<typeof parts.RegionStart>,
  "children"
> &
  Naming & {
    children?: ReactNode;
    /** The edge of the region this handle resizes. */
    edge: "end" | "start";
    /** Returns how the edge's position is announced. Defaults to its share, e.g. `"30%"`. */
    getAriaValueText?: (value: number, duration: number) => string;
    /** The name of the region it belongs to. */
    region: string;
  };

/** Resizes one edge of a region, by dragging or from the keyboard through its native input. */
function RegionHandle({
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children,
  edge,
  getAriaValueText,
  region,
  ...props
}: RegionHandleProps) {
  const Handle = edge === "start" ? parts.RegionStart : parts.RegionEnd;
  const Input =
    edge === "start" ? parts.RegionStartInput : parts.RegionEndInput;
  return (
    <Handle {...props} region={region}>
      {children}
      <Input
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        getAriaValueText={getAriaValueText}
        region={region}
      />
    </Handle>
  );
}

type ScrollbarProps = ComponentProps<typeof parts.Scrollbar> &
  Naming & {
    /** Returns how the window's start is announced. Defaults to its share, e.g. `"30%"`. */
    getAriaValueText?: (value: number, duration: number) => string;
  };

/** Where the window is in the whole sound: a drag or its native input's keys scroll it. */
function Scrollbar({
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children,
  getAriaValueText,
  ...props
}: ScrollbarProps) {
  return (
    <parts.Scrollbar {...props}>
      {children as ReactNode}
      <parts.ScrollInput
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        getAriaValueText={getAriaValueText}
      />
    </parts.Scrollbar>
  );
}

type SelectionHandleProps = Omit<
  ComponentProps<typeof parts.SelectionStart>,
  "children"
> &
  Naming & {
    children?: ReactNode;
    /** The edge of the selection this handle resizes. */
    edge: "end" | "start";
    /** Returns how the edge's position is announced. Defaults to its share, e.g. `"30%"`. */
    getAriaValueText?: (value: number, duration: number) => string;
  };

/** Resizes one edge of the selection, by dragging or from the keyboard through its native input. */
function SelectionHandle({
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children,
  edge,
  getAriaValueText,
  ...props
}: SelectionHandleProps) {
  const Handle = edge === "start" ? parts.SelectionStart : parts.SelectionEnd;
  const Input =
    edge === "start" ? parts.SelectionStartInput : parts.SelectionEndInput;
  return (
    <Handle {...props}>
      {children}
      <Input
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        getAriaValueText={getAriaValueText}
      />
    </Handle>
  );
}

/** What each handle of an edit is made of. */
const editParts = {
  "fade-in": [parts.FadeIn, parts.FadeInInput],
  "fade-out": [parts.FadeOut, parts.FadeOutInput],
  gain: [parts.Gain, parts.GainInput],
  move: [parts.Move, parts.MoveInput],
} as const;

type EditHandleProps = Omit<ComponentProps<typeof parts.Gain>, "children"> &
  Naming & {
    children?: ReactNode;
    /** What it does to the selection: fades it at a corner, sets its level, or moves it from the keys, as a drag of it does. */
    edit: WaveformEditHandle;
    /** Returns how the edit being made is announced, or what is there with none. */
    getAriaValueText?: DescribeEdit;
  };

/** Edits the selection by a drag, or from the keyboard through its native input: the arrows draw the edit, Enter asks it, Escape drops it. */
function EditHandle({
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children,
  edit,
  getAriaValueText,
  ...props
}: EditHandleProps) {
  const [Handle, Input] = editParts[edit];
  return (
    <Handle {...props}>
      {children}
      <Input
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        getAriaValueText={getAriaValueText}
      />
    </Handle>
  );
}

type WarpProps = Omit<ComponentProps<typeof parts.Warp>, "children"> &
  Naming & {
    /** Returns how the cue the keys are on is announced, `null` with none. Defaults to its time and which it is. */
    getAriaValueText?: DescribeCue;
  };

/** The cue moved, with the sound either side stretching: a drag with `mod` held moves one, and its native input does it from the keys. */
function Warp({
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  getAriaValueText,
  ...props
}: WarpProps) {
  return (
    <parts.Warp {...props}>
      <parts.WarpInput
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        getAriaValueText={getAriaValueText}
      />
    </parts.Warp>
  );
}

type MarkersProps = Omit<ComponentProps<typeof parts.Markers>, "children"> &
  Naming & {
    /** Returns how the marker the keys are on is announced. Defaults to its name, its time and its place among the others. */
    getAriaValueText?: DescribeMarker;
  };

/** The markers' names in a strip of their own: a press selects a marker's place, a drag moves it, a double-click names it, and its native input does it from the keys. */
function Markers({
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  getAriaValueText,
  ...props
}: MarkersProps) {
  return (
    <parts.Markers {...props}>
      <parts.MarkersInput
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        getAriaValueText={getAriaValueText}
      />
    </parts.Markers>
  );
}

type BoxProps = Omit<ComponentProps<typeof parts.Box>, "children"> &
  Naming & {
    /** Returns how the band selected is announced. Defaults to its frequencies. */
    getAriaValueText?: DescribeBand;
  };

/** The box of a spectrogram, a time range and a band: a drag with `mod` held draws it, and its native input moves the band from the keys. */
function Box({
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  getAriaValueText,
  ...props
}: BoxProps) {
  return (
    <parts.Box {...props}>
      <parts.BoxInput
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        getAriaValueText={getAriaValueText}
      />
    </parts.Box>
  );
}

type GainLineProps = Omit<ComponentProps<typeof parts.GainLine>, "children"> &
  Naming & {
    /** Returns how the point the keys are on is announced, `null` with none. Defaults to its gain, its time and which it is. */
    getAriaValueText?: DescribeGainPoint;
  };

/** The gain line over the sound: a press puts a point and a drag moves it, a double-click takes it off, and its native input does it from the keys. */
function GainLine({
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  getAriaValueText,
  ...props
}: GainLineProps) {
  return (
    <parts.GainLine {...props}>
      <parts.GainLineInput
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        getAriaValueText={getAriaValueText}
      />
    </parts.GainLine>
  );
}

type LevelRulerProps = ComponentProps<typeof parts.LevelRuler> &
  Naming & {
    /** Returns how the levels shown are announced, from their sample values. Defaults to shares of full scale, e.g. `"-25% to 25%"`. */
    getAriaValueText?: (low: number, high: number) => string;
  };

/** The levels beside the sound: the wheel, a drag, a pinch or its native input's keys zoom and scroll them, and a double-click shows full scale. */
function LevelRuler({
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children,
  getAriaValueText,
  ...props
}: LevelRulerProps) {
  return (
    <parts.LevelRuler {...props}>
      {children as ReactNode}
      <parts.LevelInput
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        getAriaValueText={getAriaValueText}
      />
    </parts.LevelRuler>
  );
}

/** The waveform's parts, with no look: the styled waveform wears them, and so can a look of your own. */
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
