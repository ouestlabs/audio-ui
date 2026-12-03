import { createParts } from "@ui-sdk/react/primitive";
import {
  type ComponentProps,
  type ComponentType,
  createContext,
  type ReactNode,
  type RefObject,
  use,
  useCallback,
  useEffect,
  useId,
  useRef,
} from "react";
import { cn } from "@/lib/utils";
import {
  type DescribeBand,
  type DescribeCue,
  type DescribeEdit,
  type DescribeGainPoint,
  type DescribeMarker,
  formatTime,
  type WaveformEditHandle,
  waveform,
} from "../core";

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

/** The parts with no look: the styled ones below wear them, and so can a look of your own. */
export const WaveformPrimitive = {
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

const HANDLE =
  "bg-primary/60 has-focus-visible:bg-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50 pointer-events-auto absolute inset-y-0 w-1.5 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0 after:absolute after:-inset-x-1.5 after:inset-y-0 pointer-coarse:after:-inset-x-3";

const FADE =
  "top-px z-10 hidden size-4 cursor-ew-resize bg-background/90 text-muted-foreground @min-[3rem]:not-[[hidden]]:block has-focus-visible:text-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50 hover:text-foreground data-editing:text-foreground after:absolute after:-inset-0.5 pointer-coarse:after:-inset-2 [&>svg]:size-full";

/**
 * How each part of the waveform is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the waveform's props: the React waveform
 * applies these classes, and `registry:build` writes them as plain CSS on the
 * parts for every other framework. The root carries `data-outside` while the
 * playhead is out of view; a region's handle its `data-edge`.
 */
export const waveformParts = Object.freeze({
  // The level ruler stands beside the sound, the times under the sound alone.
  waveform:
    "group/waveform w-full min-w-0 data-disabled:cursor-not-allowed has-data-[slot=waveform-level-ruler]:grid has-data-[slot=waveform-level-ruler]:grid-cols-[minmax(0,1fr)_auto]",
  "waveform-control":
    "col-start-1 relative h-20 rounded-lg relative w-full min-w-0 cursor-pointer touch-none select-none overflow-hidden has-focus-visible:ring-3 has-focus-visible:ring-ring/50 data-disabled:pointer-events-none data-disabled:opacity-50 data-loading:cursor-progress data-aiming:cursor-crosshair data-cue:cursor-col-resize data-[press=add]:cursor-copy data-[press=extend]:cursor-text data-[grab=move]:cursor-grab data-[grab=copy]:cursor-copy data-[grab=open]:cursor-col-resize data-dragging:data-[grab=move]:cursor-grabbing data-[gain=line]:cursor-ns-resize data-[gain=point]:cursor-move",
  // The shape of the sound, in the text colour: drawn by the lane's own renderer.
  // Positioned, so it is drawn over the grid behind it.
  "waveform-wave":
    "pointer-events-none relative block size-full text-foreground/70",
  // Its silence is the ground under it, its loudest the text colour. Over the
  // wave's place, which a web host keeps while the wave is hidden.
  "waveform-spectrogram":
    "pointer-events-none absolute inset-0 block size-full text-foreground",
  // A voice's notes on a piano's keys, its pitch line in the primary colour.
  "waveform-notes":
    "pointer-events-none absolute inset-0 block size-full text-foreground [--waveform-pitch:var(--primary)]",
  // A take being recorded, over what it replaces.
  "waveform-take":
    "pointer-events-none absolute inset-0 block size-full text-destructive/80",
  "waveform-playhead":
    "inset-y-0 w-0.5 -translate-x-1/2 bg-primary group-data-outside/waveform:hidden",
  // Its edges part the sound from the times, there or not a thumb to drag.
  // The grid's lines are its own spans, at the ruler's times.
  "waveform-grid":
    "*:inset-y-0 *:w-px *:bg-foreground/5 [&>[data-major]]:bg-foreground/10 data-[grid=paper]:*:bg-foreground/10 data-[grid=paper]:[&>[data-fine]]:bg-foreground/5 data-[grid=paper]:[&>[data-major]]:bg-foreground/20",
  // The sound fading into the page where it runs on: a waveform on another ground gives it its own.
  "waveform-edges":
    "before:absolute before:inset-y-0 before:left-0 before:w-6 before:bg-linear-to-r before:from-background before:to-transparent not-data-start:before:hidden after:absolute after:inset-y-0 after:right-0 after:w-6 after:bg-linear-to-l after:from-background after:to-transparent not-data-end:after:hidden",
  // Its marks are its own: the stretch that clips, where it crosses full scale, and what is past it.
  "waveform-clipping":
    "[&>[data-slot=waveform-clipping-stretch]]:h-0.5 [&>[data-slot=waveform-clipping-stretch]]:bg-destructive [&>[data-slot=waveform-clipping-over]]:bg-destructive/10 [&>[data-slot=waveform-clipping-cross]]:size-1.75 [&>[data-slot=waveform-clipping-cross]]:-translate-1/2 [&>[data-slot=waveform-clipping-cross]]:before:absolute [&>[data-slot=waveform-clipping-cross]]:before:inset-y-0 [&>[data-slot=waveform-clipping-cross]]:before:left-1/2 [&>[data-slot=waveform-clipping-cross]]:before:w-px [&>[data-slot=waveform-clipping-cross]]:before:-translate-x-1/2 [&>[data-slot=waveform-clipping-cross]]:before:bg-destructive [&>[data-slot=waveform-clipping-cross]]:after:absolute [&>[data-slot=waveform-clipping-cross]]:after:inset-x-0 [&>[data-slot=waveform-clipping-cross]]:after:top-1/2 [&>[data-slot=waveform-clipping-cross]]:after:h-px [&>[data-slot=waveform-clipping-cross]]:after:-translate-y-1/2 [&>[data-slot=waveform-clipping-cross]]:after:bg-destructive",
  // Its rows are its own spans, one a channel, and their lines, at the level ruler's levels: full scale and silence stronger.
  "waveform-level-lines":
    "[&>[data-edited]]:bg-foreground/[0.03] [&>*>*]:inset-x-0 [&>*>*]:h-px [&>*>*]:bg-foreground/5 [&>*>[data-full]]:bg-foreground/25 [&>*>[data-silence]]:bg-foreground/10 [&>*>[data-slot=waveform-level-aim]]:bg-foreground/40 data-[grid=paper]:[&>*]:border-foreground/20 data-[grid=paper]:[&>*]:border-y data-[grid=paper]:[&>*>*]:bg-foreground/10",
  // As its lines, with a label each: at an edge of its row, it stays inside. What is aimed at is a band as wide as the ruler, the line's end.
  "waveform-level-ruler":
    "w-9 select-none border-l text-[0.625rem] text-muted-foreground leading-none tabular-nums has-focus-visible:ring-3 has-focus-visible:ring-inset has-focus-visible:ring-ring/50 data-zoomable:cursor-ns-resize [&>[data-slot=waveform-gap]]:border-y [&>[data-slot=waveform-gap]]:bg-background [&>*>*]:right-1 [&>*>*]:-translate-y-1/2 [&>*>*]:whitespace-nowrap [&>*>[data-edge=top]]:translate-y-0.5 [&>*>[data-edge=bottom]]:-translate-y-[calc(100%+2px)] [&>*>[data-full]]:text-foreground [&>*>[data-slot=waveform-level-aim]]:inset-x-0 [&>*>[data-slot=waveform-level-aim]]:bg-foreground [&>*>[data-slot=waveform-level-aim]]:px-1 [&>*>[data-slot=waveform-level-aim]]:py-0.5 [&>*>[data-slot=waveform-level-aim]]:text-background [&>*>[data-slot=waveform-level-aim]]:whitespace-pre [&>*>[data-slot=waveform-level-aim]]:text-right",
  // Its strips are its own spans, over everything: each channel stands alone.
  "waveform-gaps":
    "z-20 [&>[data-slot=waveform-gap]]:border-y [&>[data-slot=waveform-gap]]:bg-background [&>[data-slot=waveform-muted]]:bg-background/70",
  // A track's name over its row, the edited one's stronger: on the strip behind it.
  "waveform-track-head":
    "z-30 flex max-w-full cursor-pointer items-center truncate px-2 text-left font-medium text-muted-foreground text-xs outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50 data-edited:text-foreground data-colored:before:mr-1.5 data-colored:before:size-2 data-colored:before:rounded-full data-colored:before:bg-(--waveform-track-color) data-colored:before:content-[''] data-locked:cursor-not-allowed",
  // Beside its name, at the end of the strip: whether it is heard, heard alone, and left as it is.
  "waveform-track-mute":
    "z-30 flex w-5 cursor-pointer items-center justify-center font-medium text-[0.625rem] text-muted-foreground/60 leading-none outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50 [&_svg]:size-3 right-11 aria-pressed:text-destructive",
  "waveform-track-solo":
    "z-30 flex w-5 cursor-pointer items-center justify-center font-medium text-[0.625rem] text-muted-foreground/60 leading-none outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50 [&_svg]:size-3 right-6 aria-pressed:text-foreground",
  "waveform-track-lock":
    "z-30 flex w-5 cursor-pointer items-center justify-center font-medium text-[0.625rem] text-muted-foreground/60 leading-none outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50 [&_svg]:size-3 right-1 aria-pressed:text-foreground",
  // The line under its row, dragged for its height.
  "waveform-track-foot":
    "z-30 cursor-row-resize outline-none hover:bg-border focus-visible:bg-ring",
  // How much of the tracks is seen, when they are more than fit.
  "waveform-track-scrollbar":
    "z-30 w-2 [&>[data-slot=waveform-track-scroll-thumb]]:rounded-full [&>[data-slot=waveform-track-scroll-thumb]]:bg-foreground/25 [&>[data-slot=waveform-track-scroll-thumb]]:hover:bg-foreground/40",
  // Its width tells whether its handles fit.
  "waveform-selection":
    "@container bg-primary/15 inset-y-0 data-band:bg-transparent",
  // A box of the spectrogram: its band of the time range, in each row it is in.
  "waveform-box":
    "z-10 has-focus-visible:ring-3 has-focus-visible:ring-inset has-focus-visible:ring-ring/50 [&_[data-slot=waveform-box-rect]]:bg-primary/20 [&_[data-slot=waveform-box-rect]]:outline [&_[data-slot=waveform-box-rect]]:outline-1 [&_[data-slot=waveform-box-rect]]:outline-primary",
  // A corner of the selection: the curve of its fade, against the line of the edge and never over it.
  "waveform-fade-in": `${FADE} ml-0.5`,
  "waveform-fade-out": `${FADE} -ml-0.5`,
  "waveform-gain":
    "top-0 z-10 hidden h-3 w-9 -translate-x-1/2 cursor-ns-resize rounded-full @min-[4.5rem]:not-[[hidden]]:block has-focus-visible:ring-3 has-focus-visible:ring-ring/50 before:absolute before:inset-x-2 before:top-1 before:h-1 before:rounded-full before:bg-primary/60 before:ring-1 before:ring-background hover:before:bg-primary data-editing:before:bg-primary pointer-coarse:h-6",
  // Its line, mirrored fainter under the middle, its points and the gain of one are its own.
  "waveform-gain-line":
    "z-10 text-foreground has-focus-visible:ring-3 has-focus-visible:ring-inset has-focus-visible:ring-ring/50 [&_[data-mirrored]]:opacity-40 [&_[data-slot=waveform-gain-point]]:size-2 [&_[data-slot=waveform-gain-point]]:-translate-1/2 [&_[data-slot=waveform-gain-point]]:border [&_[data-slot=waveform-gain-point]]:border-foreground [&_[data-slot=waveform-gain-point]]:bg-background [&_[data-slot=waveform-gain-point][data-active]]:bg-foreground [&_[data-slot=waveform-gain-label]]:-mt-5 [&_[data-slot=waveform-gain-label]]:ml-2 [&_[data-slot=waveform-gain-label]]:whitespace-nowrap [&_[data-slot=waveform-gain-label]]:rounded-sm [&_[data-slot=waveform-gain-label]]:bg-foreground [&_[data-slot=waveform-gain-label]]:px-1 [&_[data-slot=waveform-gain-label]]:py-0.5 [&_[data-slot=waveform-gain-label]]:font-medium [&_[data-slot=waveform-gain-label]]:text-[0.625rem] [&_[data-slot=waveform-gain-label]]:text-background [&_[data-slot=waveform-gain-label]]:leading-none [&_[data-slot=waveform-gain-label]]:tabular-nums [&_[data-slot=waveform-gain-label][data-under]]:mt-2 [&_[data-slot=waveform-gain-label][data-before]]:-ml-2 [&_[data-slot=waveform-gain-label][data-before]]:-translate-x-full",
  // Over the selection, for the focus: the pointer carries it from anywhere in it.
  "waveform-move":
    "has-focus-visible:ring-3 has-focus-visible:ring-inset has-focus-visible:ring-ring/50",
  // Its own spans: what a handle does, under it, and the ramps of the edit being made.
  "waveform-edit":
    "z-10 text-foreground [&>[data-slot=waveform-edit-label]]:top-5 [&>[data-slot=waveform-edit-label]]:whitespace-nowrap [&>[data-slot=waveform-edit-label]]:rounded-sm [&>[data-slot=waveform-edit-label]]:bg-foreground [&>[data-slot=waveform-edit-label]]:px-1 [&>[data-slot=waveform-edit-label]]:py-0.5 [&>[data-slot=waveform-edit-label]]:font-medium [&>[data-slot=waveform-edit-label]]:text-[0.625rem] [&>[data-slot=waveform-edit-label]]:text-background [&>[data-slot=waveform-edit-label]]:leading-none [&>[data-slot=waveform-edit-label]]:tabular-nums [&>[data-handle=fade-out]]:-translate-x-full [&>[data-handle=gain]]:-translate-x-1/2",
  // The ranges and the carets beside the active one, its own spans: lighter, a range taken by its edges.
  "waveform-others":
    "*:inset-y-0 *:bg-primary/10 [&>[data-caret]]:w-px [&>[data-caret]]:bg-primary [&>*>*]:inset-y-0 [&>*>*]:w-px [&>*>*]:cursor-ew-resize [&>*>*]:bg-primary/60 [&>*>*]:after:absolute [&>*>*]:after:-inset-x-1.5 [&>*>*]:after:inset-y-0 [&>*>*]:hover:after:bg-primary/15 [&>*>[data-edge=end]]:right-0 [&>*>[data-edge=start]]:left-0",
  // Its lines are its own: the cue moved, or the one the keys are on, and fainter the ones it stays between.
  "waveform-warp":
    "z-10 has-focus-visible:ring-3 has-focus-visible:ring-inset has-focus-visible:ring-ring/50 [&_[data-slot=waveform-warp-line]]:inset-y-0 [&_[data-slot=waveform-warp-line]]:w-px [&_[data-slot=waveform-warp-line]]:bg-primary [&_[data-pinned]]:opacity-40",
  // Its lines are its own spans, one a cue, while the pointer aims.
  "waveform-cues": "*:inset-y-0 *:w-px *:bg-primary/40",
  // Its lines are its own spans, closed at both ends, each with its length on it or beside it.
  "waveform-measure":
    "font-medium text-[0.625rem] tabular-nums *:bottom-3 *:flex *:h-2 *:items-center *:justify-center *:border-foreground *:border-x *:before:absolute *:before:inset-x-0 *:before:h-px *:before:bg-foreground [&>*>*]:relative [&>*>*]:rounded-sm [&>*>*]:bg-foreground [&>*>*]:px-1 [&>*>*]:text-background [&>[data-beside]>*]:absolute [&>[data-beside=start]>*]:right-full [&>[data-beside=start]>*]:mr-1 [&>[data-beside=end]>*]:left-full [&>[data-beside=end]>*]:ml-1",
  // One colour for what is set, apart from the sound's ink and the selection's.
  "waveform-guides":
    "z-10 text-chart-4 [&>[data-quiet]]:opacity-35 [&_[data-slot=waveform-guide-label]]:whitespace-nowrap [&_[data-slot=waveform-guide-label]]:rounded-sm [&_[data-slot=waveform-guide-label]]:bg-chart-4 [&_[data-slot=waveform-guide-label]]:px-1 [&_[data-slot=waveform-guide-label]]:py-0.5 [&_[data-slot=waveform-guide-label]]:font-medium [&_[data-slot=waveform-guide-label]]:text-[0.625rem] [&_[data-slot=waveform-guide-label]]:text-background [&_[data-slot=waveform-guide-label]]:leading-none [&_[data-slot=waveform-guide-label]]:tabular-nums",
  // A band either side of the line, so the cue shows under a caret or an edge.
  "waveform-snap":
    "inset-y-0 w-2 -translate-x-1/2 bg-primary/25 before:absolute before:inset-x-0 before:top-0 before:h-2 before:bg-primary after:absolute after:inset-x-0 after:bottom-0 after:h-2 after:bg-primary",
  "waveform-selection-start":
    "has-focus-visible:ring-3 has-focus-visible:ring-ring/50 absolute inset-y-0 left-0 w-0.5 cursor-ew-resize bg-primary after:absolute after:-inset-x-1.5 after:inset-y-0 hover:after:bg-primary/15 pointer-coarse:after:-inset-x-3",
  "waveform-selection-end":
    "has-focus-visible:ring-3 has-focus-visible:ring-ring/50 absolute inset-y-0 right-0 w-0.5 cursor-ew-resize bg-primary after:absolute after:-inset-x-1.5 after:inset-y-0 hover:after:bg-primary/15 pointer-coarse:after:-inset-x-3",
  "waveform-scrollbar":
    "col-start-1 h-2 w-full cursor-pointer border-y bg-muted data-whole:cursor-default has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
  "waveform-scroll-thumb":
    "inset-y-0 min-w-2 bg-foreground/25 hover:bg-foreground/40 in-data-whole:invisible",
  // The ticks are the ruler's own spans: a major one carries its label.
  "waveform-ruler":
    "col-start-1 h-5 w-full select-none text-[0.625rem] text-muted-foreground tabular-nums *:top-0 *:h-1 *:border-border *:border-l *:whitespace-nowrap [&>[data-major]]:h-full [&>[data-major]]:pl-1 [&>[data-major]]:leading-5",
  "waveform-thumb":
    "inset-y-0 my-auto size-3.5 rounded-sm border-2 border-background bg-primary shadow-md group-data-outside/waveform:hidden",
  "waveform-region":
    "bg-primary/15 ring-1 ring-primary/40 ring-inset pointer-events-none inset-y-0",
  "waveform-region-start": HANDLE,
  "waveform-region-end": HANDLE,
  // The markers' names in a strip over the sound: a range's over its stretch, its ends to drag.
  "waveform-markers":
    "col-start-1 h-6 w-full cursor-default select-none border-b text-xs has-focus-visible:ring-3 has-focus-visible:ring-inset has-focus-visible:ring-ring/50 [&_[data-slot=waveform-marker-tag]]:inset-y-0.5 [&_[data-slot=waveform-marker-tag]]:flex [&_[data-slot=waveform-marker-tag]]:min-w-2 [&_[data-slot=waveform-marker-tag]]:cursor-pointer [&_[data-slot=waveform-marker-tag]]:items-center [&_[data-slot=waveform-marker-tag]]:rounded-r-sm [&_[data-slot=waveform-marker-tag]]:border-chart-3 [&_[data-slot=waveform-marker-tag]]:border-l-2 [&_[data-slot=waveform-marker-tag]]:px-1 [&_[data-slot=waveform-marker-tag]]:text-foreground [&_[data-slot=waveform-marker-tag][data-range]]:rounded-sm [&_[data-slot=waveform-marker-tag][data-range]]:border-r-2 [&_[data-slot=waveform-marker-tag][data-range]]:bg-chart-3/15 [&_[data-slot=waveform-marker-tag]:hover]:bg-chart-3/25 [&_[data-lit]]:bg-chart-3/25 [&_[data-slot=waveform-marker-tag][data-active]]:bg-chart-3/35 [&_[data-numbered]]:text-muted-foreground [&_[data-elsewhere]]:opacity-50 [&_[data-slot=waveform-marker-name]]:truncate [&_[data-naming]>[data-slot=waveform-marker-name]]:invisible [&_[data-naming]]:z-10 [&_[data-slot=waveform-marker-edge]]:inset-y-0 [&_[data-slot=waveform-marker-edge]]:hidden [&_[data-slot=waveform-marker-edge]]:w-2 [&_[data-slot=waveform-marker-edge]]:cursor-ew-resize [&_[data-range]>[data-slot=waveform-marker-edge]]:block [&_[data-edge=end]]:-right-1 [&_[data-edge=start]]:-left-1 [&_[data-slot=waveform-marker-field]]:absolute [&_[data-slot=waveform-marker-field]]:inset-y-0 [&_[data-slot=waveform-marker-field]]:left-0 [&_[data-slot=waveform-marker-field]]:w-32 [&_[data-slot=waveform-marker-field]]:rounded-sm [&_[data-slot=waveform-marker-field]]:bg-background [&_[data-slot=waveform-marker-field]]:px-1 [&_[data-slot=waveform-marker-field]]:text-foreground [&_[data-slot=waveform-marker-field]]:outline-none [&_[data-slot=waveform-marker-field]]:ring-1 [&_[data-slot=waveform-marker-field]]:ring-inset [&_[data-slot=waveform-marker-field]]:ring-ring",
  // Their lines over the sound, and the place of those pointed at in the strip.
  "waveform-marker-lines":
    "[&>[data-slot=waveform-marker-line]]:w-px [&>[data-slot=waveform-marker-line]]:bg-chart-3/60 [&>[data-active]]:bg-chart-3 [&>[data-elsewhere]]:opacity-50 [&>[data-slot=waveform-marker-place]]:bg-chart-3/10",
  "waveform-marker": "bg-foreground/50 pointer-events-none inset-y-0 w-px",
  "waveform-marker-label":
    "rounded-[min(var(--radius-sm),6px)] bg-muted px-1 font-medium text-[0.625rem] text-foreground absolute top-0 left-1 whitespace-nowrap",
  "waveform-hover":
    "bg-foreground/40 pointer-events-none inset-y-0 z-10 w-px whitespace-nowrap text-[0.625rem] tabular-nums *:mx-1 *:rounded-sm *:bg-background *:px-1 *:empty:hidden data-flip:[direction:rtl]",
});

type RootProps = ComponentProps<typeof WaveformPrimitive.Root>;
type RegionCallbacks = Pick<RootProps, "onRegionChange" | "onRegionCommitted">;

/** What a region part reads: the regions' callbacks, and the name of the region it is in. */
const RegionHandlers = createContext<RefObject<
  Map<string, RegionCallbacks>
> | null>(null);
const RegionName = createContext<string | null>(null);

type WaveformProps = Omit<RootProps, "children"> &
  Pick<ComponentProps<typeof WaveformPrimitive.Control>, "getAriaValueText"> & {
    children?: ReactNode;
    /** Shows lines behind the sound at the ruler's times. */
    grid?: boolean;
    /** Shows the levels on the right of the sound, and their lines behind it with the grid. */
    levelRuler?: boolean;
    /** Shows the scrollbar and the time ruler under the sound. */
    ruler?: boolean;
    variant?: "default" | "playhead";
  };

/** The scrollbar and the time ruler under the sound. */
function WaveformTimes() {
  return (
    <>
      <WaveformPrimitive.Scrollbar
        aria-label="Scroll"
        className={waveformParts["waveform-scrollbar"]}
        data-slot="waveform-scrollbar"
      >
        <WaveformPrimitive.ScrollThumb
          className={waveformParts["waveform-scroll-thumb"]}
          data-slot="waveform-scroll-thumb"
        />
      </WaveformPrimitive.Scrollbar>
      <WaveformPrimitive.Ruler
        className={waveformParts["waveform-ruler"]}
        data-slot="waveform-ruler"
      />
    </>
  );
}

/** What an editor selects: the stretch, with a handle on each edge, and those of its edits. */
function WaveformSelection({ editable }: { editable?: boolean }) {
  return (
    <WaveformPrimitive.Selection
      className={waveformParts["waveform-selection"]}
      data-slot="waveform-selection"
    >
      <WaveformPrimitive.SelectionHandle
        aria-label="Selection start"
        className={waveformParts["waveform-selection-start"]}
        edge="start"
      />
      <WaveformPrimitive.SelectionHandle
        aria-label="Selection end"
        className={waveformParts["waveform-selection-end"]}
        edge="end"
      />
      {editable ? (
        <>
          <WaveformPrimitive.EditHandle
            aria-label="Move"
            className={waveformParts["waveform-move"]}
            edit="move"
          />
          <WaveformPrimitive.EditHandle
            aria-label="Fade in"
            className={waveformParts["waveform-fade-in"]}
            edit="fade-in"
          />
          <WaveformPrimitive.EditHandle
            aria-label="Level"
            className={waveformParts["waveform-gain"]}
            edit="gain"
          />
          <WaveformPrimitive.EditHandle
            aria-label="Fade out"
            className={waveformParts["waveform-fade-out"]}
            edit="fade-out"
          />
        </>
      ) : null}
    </WaveformPrimitive.Selection>
  );
}

/** What the pointer reads in an editor: its time, the cues, the one a press takes, and the distance to the selection. */
function WaveformAim() {
  return (
    <>
      <WaveformPrimitive.Cues
        className={waveformParts["waveform-cues"]}
        data-slot="waveform-cues"
      />
      <WaveformPrimitive.Snap
        className={waveformParts["waveform-snap"]}
        data-slot="waveform-snap"
      />
      <WaveformPrimitive.Measure
        className={waveformParts["waveform-measure"]}
        data-slot="waveform-measure"
      />
      <WaveformHover format={formatTime} />
    </>
  );
}

/** The outline of a padlock, over 16. */
export const PADLOCK =
  "M4 7.5h8a1 1 0 0 1 1 1V13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1ZM5 7.5V5a3 3 0 0 1 6 0v2.5";

/** What is over a track's row, and the line under it. */
function WaveformTrackParts({ name }: { name: string }) {
  return (
    <>
      <WaveformPrimitive.TrackHead
        className={waveformParts["waveform-track-head"]}
        data-slot="waveform-track-head"
        value={name}
      >
        {name}
      </WaveformPrimitive.TrackHead>
      <WaveformPrimitive.TrackMute
        className={waveformParts["waveform-track-mute"]}
        data-slot="waveform-track-mute"
        value={name}
      >
        M
      </WaveformPrimitive.TrackMute>
      <WaveformPrimitive.TrackSolo
        className={waveformParts["waveform-track-solo"]}
        data-slot="waveform-track-solo"
        value={name}
      >
        S
      </WaveformPrimitive.TrackSolo>
      <WaveformPrimitive.TrackLock
        className={waveformParts["waveform-track-lock"]}
        data-slot="waveform-track-lock"
        value={name}
      >
        <svg
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          viewBox="0 0 16 16"
        >
          <path d={PADLOCK} />
        </svg>
      </WaveformPrimitive.TrackLock>
      <WaveformPrimitive.TrackFoot
        className={waveformParts["waveform-track-foot"]}
        data-slot="waveform-track-foot"
        value={name}
      />
    </>
  );
}

function Waveform({
  "aria-describedby": ariaDescribedBy,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  children,
  className,
  getAriaValueText,
  grid = false,
  levelRuler = false,
  onRegionChange,
  onRegionCommitted,
  ruler = false,
  variant = "default",
  ...props
}: WaveformProps) {
  const regions = useRef(new Map<string, RegionCallbacks>());
  // A region hears its own changes through its props; the waveform hears all of them.
  const changeRegion = useCallback<NonNullable<RootProps["onRegionChange"]>>(
    (value, details) => {
      regions.current.get(details.region)?.onRegionChange?.(value, details);
      onRegionChange?.(value, details);
    },
    [onRegionChange]
  );
  const commitRegion = useCallback<NonNullable<RootProps["onRegionCommitted"]>>(
    (value, details) => {
      regions.current.get(details.region)?.onRegionCommitted?.(value, details);
      onRegionCommitted?.(value, details);
    },
    [onRegionCommitted]
  );
  return (
    <RegionHandlers value={regions}>
      <WaveformPrimitive.Root
        className={waveformParts.waveform}
        data-slot="waveform"
        onRegionChange={changeRegion}
        onRegionCommitted={commitRegion}
        {...props}
      >
        {props.markers || props.defaultMarkers ? (
          <WaveformPrimitive.Markers
            aria-label="Markers"
            className={waveformParts["waveform-markers"]}
            data-slot="waveform-markers"
          />
        ) : null}
        <WaveformPrimitive.Control
          aria-describedby={ariaDescribedBy}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          className={cn(waveformParts["waveform-control"], className)}
          data-slot="waveform-control"
          getAriaValueText={getAriaValueText}
        >
          {grid ? (
            <WaveformPrimitive.Grid
              className={waveformParts["waveform-grid"]}
              data-slot="waveform-grid"
            />
          ) : null}
          {grid && levelRuler ? (
            <WaveformPrimitive.LevelLines
              className={waveformParts["waveform-level-lines"]}
              data-slot="waveform-level-lines"
            />
          ) : null}
          <WaveformPrimitive.Wave
            className={waveformParts["waveform-wave"]}
            data-slot="waveform-wave"
          />
          <WaveformPrimitive.Spectrogram
            className={waveformParts["waveform-spectrogram"]}
            data-slot="waveform-spectrogram"
          />
          <WaveformPrimitive.Notes
            className={waveformParts["waveform-notes"]}
            data-slot="waveform-notes"
          />
          <WaveformPrimitive.Take
            className={waveformParts["waveform-take"]}
            data-slot="waveform-take"
          />
          <WaveformPrimitive.Edges
            className={waveformParts["waveform-edges"]}
            data-slot="waveform-edges"
          />
          <WaveformPrimitive.Clipping
            className={waveformParts["waveform-clipping"]}
            data-slot="waveform-clipping"
          />
          {children}
          {props.selectable ? (
            <WaveformPrimitive.Others
              className={waveformParts["waveform-others"]}
              data-slot="waveform-others"
            />
          ) : null}
          {props.selectable ? (
            <WaveformSelection editable={props.editable} />
          ) : null}
          {props.selectable && props.editable ? (
            <WaveformPrimitive.Edit
              className={waveformParts["waveform-edit"]}
              data-slot="waveform-edit"
            />
          ) : null}
          {props.markers || props.defaultMarkers ? (
            <WaveformPrimitive.MarkerLines
              className={waveformParts["waveform-marker-lines"]}
              data-slot="waveform-marker-lines"
            />
          ) : null}
          {props.selectable && props.editable ? (
            <WaveformPrimitive.Warp
              aria-label="Cues"
              className={waveformParts["waveform-warp"]}
              data-slot="waveform-warp"
            />
          ) : null}
          {props.selectable ? (
            <WaveformPrimitive.Box
              aria-label="Band"
              className={waveformParts["waveform-box"]}
              data-slot="waveform-box"
            />
          ) : null}
          {props.editable ? (
            <WaveformPrimitive.GainLine
              aria-label="Gain line"
              className={waveformParts["waveform-gain-line"]}
              data-slot="waveform-gain-line"
            />
          ) : null}
          <WaveformPrimitive.Guides
            className={waveformParts["waveform-guides"]}
            data-slot="waveform-guides"
          />
          {props.selectable ? <WaveformAim /> : null}
          {variant === "playhead" ? (
            <WaveformPrimitive.Playhead
              className={waveformParts["waveform-playhead"]}
            />
          ) : null}
          <WaveformPrimitive.Gaps
            className={waveformParts["waveform-gaps"]}
            data-slot="waveform-gaps"
          />
          {props.tracks?.map(({ name }) => (
            <WaveformTrackParts key={name} name={name} />
          ))}
          {props.tracks?.length ? (
            <WaveformPrimitive.TrackScrollbar
              className={waveformParts["waveform-track-scrollbar"]}
              data-slot="waveform-track-scrollbar"
            />
          ) : null}
        </WaveformPrimitive.Control>
        {levelRuler ? (
          <WaveformPrimitive.LevelRuler
            aria-label="Levels"
            className={waveformParts["waveform-level-ruler"]}
            data-slot="waveform-level-ruler"
          />
        ) : null}
        {ruler ? <WaveformTimes /> : null}
      </WaveformPrimitive.Root>
    </RegionHandlers>
  );
}

type WaveformRegionProps = Omit<
  ComponentProps<typeof WaveformPrimitive.Region>,
  "region"
> & {
  /** The region's name, in what the waveform reports. Defaults to one of its own. */
  region?: string;
  /** A move or a resize, as `[start, end]`. */
  onValueChange?: RegionCallbacks["onRegionChange"];
  onValueCommit?: RegionCallbacks["onRegionCommitted"];
};

/** A stretch of the audio, `[start, end]`, with handles to move and resize it. */
function WaveformRegion({
  className,
  onValueChange,
  onValueCommit,
  region,
  ...props
}: WaveformRegionProps) {
  const own = useId();
  const name = region ?? own;
  const regions = use(RegionHandlers);
  useEffect(() => {
    const handlers = regions?.current;
    handlers?.set(name, {
      onRegionChange: onValueChange,
      onRegionCommitted: onValueCommit,
    });
    return () => {
      handlers?.delete(name);
    };
  }, [name, onValueChange, onValueCommit, regions]);
  return (
    <RegionName value={name}>
      <WaveformPrimitive.Region
        className={cn(waveformParts["waveform-region"], className)}
        data-slot="waveform-region"
        region={name}
        {...props}
      />
    </RegionName>
  );
}

function WaveformRegionHandle({
  className,
  ...props
}: Omit<ComponentProps<typeof WaveformPrimitive.RegionHandle>, "region">) {
  const region = use(RegionName);
  return (
    <WaveformPrimitive.RegionHandle
      className={cn(HANDLE, className)}
      region={region ?? ""}
      {...props}
    />
  );
}

function WaveformMarker({
  children,
  className,
  ...props
}: Omit<ComponentProps<typeof WaveformPrimitive.Marker>, "children"> & {
  children?: ReactNode;
}) {
  return (
    <WaveformPrimitive.Marker
      className={cn(waveformParts["waveform-marker"], className)}
      data-slot="waveform-marker"
      {...props}
    >
      {children ? (
        <span
          className={waveformParts["waveform-marker-label"]}
          data-slot="waveform-marker-label"
        >
          {children}
        </span>
      ) : null}
    </WaveformPrimitive.Marker>
  );
}

/** A line under the pointer, with its position written beside it by `format`: left out, only the line shows. */
function WaveformHover({
  className,
  ...props
}: ComponentProps<typeof WaveformPrimitive.Hover>) {
  return (
    <WaveformPrimitive.Hover
      className={cn(waveformParts["waveform-hover"], className)}
      data-slot="waveform-hover"
      {...props}
    />
  );
}

export {
  Waveform,
  WaveformHover,
  WaveformMarker,
  WaveformRegion,
  WaveformRegionHandle,
};
