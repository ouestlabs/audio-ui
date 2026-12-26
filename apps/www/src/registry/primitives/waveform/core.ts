import type { ChangeDetails, CommitDetails } from "@ui-sdk/core";
import {
  announce,
  ariaKeyshortcuts,
  bindDrag,
  createChange,
  createSpans,
  createViewport,
  css,
  direct,
  dispatch,
  isFocusFromKeyboard,
  live,
  matchesShortcut,
  type PointerSample,
  type PrimitiveContext,
  type PrimitiveInstance,
  type PropSpec,
  type SlotDefinition,
  type Span,
  type SpansDraft,
} from "@ui-sdk/core";
import { clamp } from "@ui-sdk/core/number";
import { definePrimitive } from "../assistive-inputs";
import {
  moveRange,
  normalizeRange,
  type RangeEdge,
  type RangeValue,
} from "../grid";
import type { Source } from "../primitive";
import { createStore, type Store, sourceOf } from "../primitive";
import { type Inks, inksOf, type Ruled, rulerOn, watchInks } from "../ruling";
import { followDrag, landed, measured, type Pull, turned } from "./aim";
import type { ScrubDetails } from "./audition";
import { heardIn, type WaveformAudition } from "./audition";
import type { WaveformBand } from "./frequencies";
import type { WaveformViewKind } from "./look";

export type { ScrubDetails } from "./audition";
export type { WaveformBand } from "./frequencies";
export type { WaveformViewKind } from "./look";

import {
  boxAt,
  boxesText,
  sameBoxes,
  spanOf,
  type WaveformBox,
  withActive,
} from "./boxes";
import {
  clipLength,
  pastedAt,
  pastedIn,
  sameClip,
  type WaveformClip,
} from "./clip";
import { clippedRows, clippingIn, type WaveformClipping } from "./clipping";
import {
  fragmentAt,
  nearestCue,
  phraseAt,
  SAME_PLACE,
  type Stretch,
} from "./cues";
import { createEdgeScroll } from "./edge-scroll";
import {
  CURVE_WORDS,
  curvePath,
  describeEdit,
  describeHandle,
  describeWay,
  edgeOf,
  FADE_CURVES,
  fadedTo,
  fadeHandleAt,
  formatGain,
  GAIN_SPAN,
  GAIN_STEP,
  gainOf,
  intoOther,
  LEAST_GAIN,
  landedMove,
  MOST_GAIN,
  MOVE_WAYS,
  movedTo,
  nextCurve,
  nextWay,
  overAll,
  piecesOf,
  rampsOf,
  removedOf,
  selectedAfter,
  timeAfter,
  type WaveformEdit,
  type WaveformEditHandle,
  type WaveformFadeCurve,
  type WaveformFadeEdge,
  type WaveformLengthMode,
  type WaveformMoveWay,
} from "./edits";
import {
  bandText,
  describeFrequencies,
  FREQUENCY_SCALES,
  FULL_FREQUENCIES,
  formatFrequency,
  frequenciesAround,
  frequenciesIn,
  frequencyAt,
  frequencyMarks,
  frequencyViewport,
  MOST_FREQUENCY_ZOOM,
  shareOfFrequency,
  shownFrequencies,
  type WaveformFrequencies,
  type WaveformFrequencyScale,
} from "./frequencies";
import {
  gainAt,
  LINE_LEAST,
  LINE_MOST,
  LINE_SPAN,
  lineGain,
  lineOf,
  lineUnder,
  type WaveformGainPoint,
  withMoved,
  withPoint,
} from "./gain-line";
import {
  type GuideKind,
  type GuideMarks,
  guideRefused,
  marksOf,
  type WaveformGuide,
} from "./guides";
import {
  LENGTH_MODES,
  LENGTH_WORDS,
  lengthenedTo,
  nextLengthMode,
} from "./length";
import {
  depthOf,
  describeLevels,
  FULL_SPAN,
  formatLevel,
  LEAST_LEVEL_ZOOM,
  levelAt,
  levelMarks,
  levelsAround,
  levelsIn,
  levelViewport,
  MOST_LEVEL_ZOOM,
  shownLevels,
  type WaveformLevels,
  type WaveformLevelUnit,
} from "./levels";
import {
  FRAME_LOOKS,
  frameLookOf,
  lookOf,
  lookRefused,
  sameLook,
  WAVE_LOOKS,
  type WaveformFrameLook,
  type WaveformSpectrogramLook,
  type WaveformWaveLook,
  waveLookOf,
} from "./look";
import {
  createMarkers,
  followMarkerLines,
  followMarkers,
  type MarkersState,
} from "./marker-gestures";
import {
  markersAfter,
  timesWith,
  type WaveformMarker,
  type WaveformMarkerChange,
} from "./markers";
import { keyHeight, keysOf, keyY, type WaveformNote } from "./notes";
import {
  laneRows,
  ROW_GAP,
  type SpectrogramPainter,
  type WaveformChannels,
  type WaveformPaint,
  type WaveformPainter,
} from "./paint";
import { attachNotes, type NotesLane } from "./paint-notes";
import {
  attachTake,
  takeOf,
  type WaveformRecording,
  type WaveformTake,
} from "./paint-take";
import { pictureOf, type WaveformPicture } from "./picture";
import { formatTime, frameTicks, type RulerTick, rulerTicks } from "./ruler";
import { heldList, isCaret, joined, sameStretch } from "./selections";
import { sizeOf } from "./size";
import {
  isAlone,
  LEAST_ROW,
  LEAST_SHARE,
  layoutOfTracks,
  MOST_ROW,
  settingsRefused,
  soloed,
  spareOf,
  type TrackLayout,
  trackHeight,
  trackPlace,
  trackRows,
  type WaveformTrackSettings,
  type WaveformTracksSettings,
  withSettings,
} from "./track-settings";
import { mixed, TRACK_HEAD, trackAt, type WaveformTrack } from "./tracks";
import { type CueRoom, cuesAfter, movableCues, roomOf, warpedTo } from "./warp";
import {
  revealed,
  shownWindow,
  viewportOf,
  type WaveformWindow,
  windowAt,
  windowOf,
} from "./window";

/** An editor's keys, one name for what answers them, what says them and what lists them. `mod` is Command on Apple platforms and Control elsewhere. */
export const waveformShortcuts = {
  addNext: "mod+D",
  clear: "Escape",
  silence: "I",
  nextCue: "Alt+ArrowRight Ctrl+ArrowRight",
  nextSound: "Alt+ArrowDown Ctrl+ArrowDown",
  previousCue: "Alt+ArrowLeft Ctrl+ArrowLeft",
  previousSound: "Alt+ArrowUp Ctrl+ArrowUp",
  copy: "mod+C",
  cue: "C",
  crop: "K",
  cut: "mod+X",
  mark: "M",
  paste: "mod+V",
  remove: "Delete Backspace",
  selectAll: "mod+A",
} as const;

/** The shortcuts that edit the sound: there with `editable`. */
const EDITING = ["crop", "cue", "cut", "paste", "remove", "silence"] as const;

/** Whether a key press is one of `keys`, Shift held or not when `extending`. */
const keyed = (event: KeyboardEvent, keys: string, extending = false) =>
  matchesShortcut(event, keys) ||
  (extending &&
    matchesShortcut(event, `Shift+${keys.replaceAll(" ", " Shift+")}`));

/** Whether the platform's own modifier is held, `mod` in a shortcut: Command on Apple platforms, Control elsewhere. */
const modHeld = (event: { ctrlKey: boolean; metaKey: boolean }) =>
  ariaKeyshortcuts("mod") === "Meta" ? event.metaKey : event.ctrlKey;

/** What a press does with the keys held, everywhere in an editor: Shift extends, Alt adds. */
const pressOf = (event: { altKey: boolean; shiftKey: boolean }) => {
  if (event.shiftKey) {
    return "extend";
  }
  return event.altKey ? "add" : null;
};

/** A change or a commit's details: the reason, the event, and who caused it when the event says. */
function detailsOf(reason: string, event?: Event, extra?: object) {
  const source = sourceOf(event);
  return { event, reason, ...(source ? { source } : {}), ...extra };
}

/**
 * How a primitive whose state holds a `value` reports it: `report` fires
 * `onValueChange` and keeps the value unless an app refused it, `commit`
 * fires `onValueCommit`, and `setAtOnce` does both, for a change that is
 * over as soon as it is made (a key, a typed value, the wheel, a reset). It
 * skips a value `same` finds equal to the one `displayed` shows; with no
 * `same`, every value is reported, even an unchanged one. `extra` goes into
 * the details, such as the `index` of the point that moved.
 */
function createReporter<State extends { value: Value }, Value>(
  context: PrimitiveContext<object, State, string>,
  displayed: (state: State) => Value,
  same?: (a: Value, b: Value) => boolean
) {
  const change = createChange(context);
  const state = () => context.store.get() as State;
  const commit = (
    value: Value,
    reason: string,
    event?: Event,
    extra?: object
  ) => {
    dispatch(context, "onValueCommit", value, detailsOf(reason, event, extra));
  };
  const report = (
    value: Value,
    reason: string,
    event?: Event,
    extra?: object
  ) => change("value", value, detailsOf(reason, event, extra));
  const setAtOnce = (
    value: Value,
    reason: string,
    event?: Event,
    extra?: object
  ) => {
    if (same?.(value, displayed(state()))) {
      return;
    }
    if (report(value, reason, event, extra)) {
      commit(value, reason, event, extra);
    }
  };
  return { commit, report, setAtOnce, state };
}

/** What a gesture hears, from the press that started it to its release. */
interface GestureHandlers<Data> {
  /** The pointer lifted, or the browser took it over (`canceled`). */
  onEnd: (event: PointerEvent, data: Data, canceled: boolean) => void;
  /** At most once per frame, with the latest pointer event. */
  onMove: (event: PointerEvent, data: Data, sample: PointerSample) => void;
}

/**
 * A primitive's pointer gestures, one at a time. Call `accepts` first, before
 * the primitive's own guards: another pointer pressing while a gesture runs
 * is refused, so a second finger does not take the gesture over, and the
 * same pointer pressing again means its release was missed, so its gesture
 * ends there, through `onStale`. A gesture carries `data` of its own, read
 * back by `active`, and stops when the primitive is destroyed.
 */
function createGestures<Data>(context: {
  onDestroy: (cleanup: () => void) => void;
}) {
  type Running = { data: Data; pointerId: number; stop: () => void };
  let running: Running | null = null;
  context.onDestroy(() => running?.stop());
  return {
    /** Whether `event` may start a gesture, ending a stale one of the same pointer first. */
    accepts(event: PointerEvent, onStale?: (data: Data) => void) {
      const stale = running;
      if (!stale) {
        return true;
      }
      if (stale.pointerId !== event.pointerId) {
        return false;
      }
      running = null;
      stale.stop();
      onStale?.(stale.data);
      return true;
    },
    /** The data of the gesture that runs, if any. */
    active: () => running?.data ?? null,
    /** Drops the gesture that runs, with no end heard. */
    cancel() {
      const dropped = running;
      running = null;
      dropped?.stop();
    },
    /** Follows the press on `el` until it lifts. */
    start(
      el: HTMLElement,
      event: PointerEvent,
      data: Data,
      handlers: GestureHandlers<Data>
    ) {
      running?.stop();
      const entry: Running = {
        data,
        pointerId: event.pointerId,
        stop: () => undefined,
      };
      running = entry;
      entry.stop = bindDrag(el, event, {
        onEnd: (end, canceled) => {
          if (running === entry) {
            running = null;
          }
          handlers.onEnd(end, data, canceled);
        },
        onMove: (sample) => handlers.onMove(sample.event, data, sample),
      });
    },
  };
}

/** A native input inside its part: it keeps the focus, the keys and the name, and draws nothing. */
const hiddenInput = {
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  margin: 0,
  padding: 0,
  border: 0,
  opacity: 0,
  overflow: "hidden",
  "clip-path": "inset(50%)",
  "white-space": "nowrap",
};

/** A layer over the whole surface that takes no press. */
const overlay = {
  inset: "0",
  overflow: "hidden",
  "pointer-events": "none",
  position: "absolute",
};

export type { WaveformAudition } from "./audition";
export type { WaveformBox } from "./boxes";
export type { WaveformClip } from "./clip";
export type { Stretch as WaveformStretch } from "./cues";
export type {
  WaveformEdit,
  WaveformEditHandle,
  WaveformFadeCurve,
  WaveformFadeEdge,
  WaveformLengthMode,
  WaveformMoveWay,
} from "./edits";
export type {
  WaveformFrequencies,
  WaveformFrequencyScale,
} from "./frequencies";
export type { WaveformGainPoint } from "./gain-line";
export type { WaveformGuide, WaveformPitch } from "./guides";
export type { WaveformLevels, WaveformLevelUnit } from "./levels";
export type {
  WaveformFrameLook,
  WaveformSpectrogramLook,
  WaveformSpectrogramMethod,
  WaveformWaveLook,
} from "./look";
export {
  markersAfter,
  type WaveformMarker,
  type WaveformMarkerChange,
} from "./markers";
export type { WaveformNote } from "./notes";
export type {
  SpectrogramPainter,
  SpectrogramPaintOptions,
  WaveformChannels,
  WaveformDraft,
  WaveformPaint,
  WaveformPainter,
  WavePaintOptions,
} from "./paint";
export type { WaveformRecording, WaveformTake } from "./paint-take";
export type { WaveformPicture, WaveformPictureRow } from "./picture";

/** How far a pitch goes at most, in semitones either way. */
const MOST_PITCH = 24;

export { formatTime } from "./ruler";
export type {
  WaveformTrackSettings,
  WaveformTracksSettings,
} from "./track-settings";
export type { WaveformTrack } from "./tracks";
export type { WaveformWindow } from "./window";

/** The most pixels one sample is drawn over, at the closest zoom. */
const SAMPLE_PIXELS = 16;
/** How near, in pixels, a press is to take a cue or the caret. */
const SNAP_PIXELS = 6;
/** How long a press is held still before it takes the caret, in milliseconds: a little sooner than a system's long press. */
const HOLD = 400;
/** How far a press goes before it drags an edit's handle: under it, it is a click. */
const CLICK_SLOP = 3;
/** How many steps a selection's drag cuts the sound in: finer than a pixel at any zoom. */
const SELECTION_STEPS = 1_000_000;
/** How far a finger goes before it is scrubbing, not about to pinch. */
const TOUCH_SLOP = 6;
/** How near a finger is to take the gain line. */
const TOUCH_REACH = 14;
/** The closest zoom with no samples to measure it by. */
const MOST_ZOOM = 100;
/** The pixels in a line and a page of wheel delta, for a wheel that counts in those. */
const WHEEL_UNIT = [1, 16, 400] as const;

/**
 * The waveform: a position to seek, a stretch of the audio shown, regions to
 * move and resize, and the sound painted outside any render. The press, the
 * scrub, the keys, the selection, the edits and the regions are the
 * primitive's own; the painters of the wave and the spectrogram are given in
 * `paint`.
 *
 * The position reaches the DOM from one place, the Root's `bind`: the store
 * the painters read, from which the playhead and thumb write the
 * `--waveform-position` CSS variable they follow on themselves alone, and the
 * input assistive technology reads. A live `source` therefore paints every
 * frame with no render, restyling only the parts that stand at the position.
 *
 * A region is named, by its `region` prop, and holds a value of its own.
 * What it reports goes through the Root, `onRegionChange` and
 * `onRegionCommitted`, with the region's name and the edge in the details.
 */

/** What a change to a region moves: its start, its end, or the whole region with `"both"`. */
export type WaveformRegionEdge = RangeEdge;
/** A region as `[start, end]`, in `duration` units. */
export type WaveformRegionValue = RangeValue;

const noop = () => undefined;

const POSITION_PROPERTY = "--waveform-position";

/**
 * Writes the position's share on `el`, a part that stands at it, outside any
 * render: as the position moves, that part restyles and nothing around it.
 */
function followPosition(el: HTMLElement, position: Store<number>) {
  let written = "";
  const paint = () => {
    const share = percentOf(position.get());
    if (share !== written) {
      written = share;
      el.style.setProperty(POSITION_PROPERTY, share);
    }
  };
  paint();
  return position.subscribe(paint);
}

/** A share of the track is meaningful whatever unit `duration` is in. */
const describeAsPercent = (value: number, duration: number) =>
  `${Math.round((duration > 0 ? value / duration : 0) * 100)}%`;

export type DescribeValue = (value: number, duration: number) => string;

/** A live position, in `duration` units. */
export type PositionSource = Source<number>;

export interface WaveformPrimitiveOptions {
  /** The band of frequencies selected with the selection's time range, `[low, high]` in Hz: a box of the spectrogram, drawn with `mod` held. `null` for none. */
  band?: WaveformBand | null;
  /** Every box selected, the active one last: Alt and a drag adds one. In place of `selection` and `band`, which are the active one's. */
  boxes?: readonly WaveformBox[];
  /** The audio's samples, a channel each, drawn as the real shape of the sound by the `wave` part: the exact highest and lowest of each column, their RMS inside, a row a channel. */
  channels?: WaveformChannels;
  /** What was copied, for a paste; `null` for nothing. Held by the app, waveforms can share it. */
  clip?: WaveformClip | null;
  /** A controller made outside any component, `createController<WaveformApi>()` from `@ui-sdk/core`: its calls go to this waveform's commands (`cutSelection`, `paste`, `addMarker`…), for a menu of the app's own. What they change is reported with `source: "programmatic"`. */
  controller?: WaveformApi;
  /** Times the engine found in the sound, where a sound starts or ends: what a selection snaps to and a double-click stops at. */
  cues?: readonly number[];
  /** The band selected at first, when the waveform holds it. */
  defaultBand?: WaveformBand | null;
  /** The boxes selected at first, when the waveform holds them. */
  defaultBoxes?: readonly WaveformBox[];
  /** What was copied at first, when the waveform holds it. */
  defaultClip?: WaveformClip | null;
  /** The curve of the fades at first, when the waveform holds it. @default "linear" */
  defaultFadeCurve?: WaveformFadeCurve;
  /** The frame at first, when the waveform holds it. */
  defaultFrameLook?: Partial<WaveformFrameLook>;
  /** The part of the frequency axis shown at first, when the waveform holds it. */
  defaultFrequencies?: WaveformFrequencies;
  /** How a spectrogram spaces its frequencies at first, when the waveform holds it. @default "log" */
  defaultFrequencyScale?: WaveformFrequencyScale;
  /** The guides shown at first, when the waveform holds them. */
  defaultGuides?: readonly WaveformGuide[];
  /** How a range's length changes at first, when the waveform holds it. @default "stretch" */
  defaultLengthMode?: WaveformLengthMode;
  /** The levels shown at first, when the waveform holds them. */
  defaultLevels?: WaveformLevels;
  /** The markers at first, when the waveform holds them. */
  defaultMarkers?: readonly WaveformMarker[];
  /** The stretch shown at first, when the waveform holds it. */
  defaultRange?: WaveformWindow;
  /** The selection at first, when the waveform holds it. */
  defaultSelection?: Stretch | null;
  /** The ranges and carets at first, when the waveform holds them. */
  defaultSelections?: readonly Stretch[];
  /** How a spectrogram is drawn at first, when the waveform holds it: the keys given over audio.js's look. */
  defaultSpectrogramLook?: Partial<WaveformSpectrogramLook>;
  /** The track edited at first, when the waveform holds it. Defaults to the first. */
  defaultTrack?: string;
  /** What is set of each track at first, when the waveform holds it. */
  defaultTrackSettings?: WaveformTracksSettings;
  defaultValue?: number;
  /** What the rows show at first, when the waveform holds it. @default "wave" */
  defaultView?: WaveformViewKind;
  /** How the wave is drawn at first, when the waveform holds it: the keys given over audio.js's look. */
  defaultWaveLook?: Partial<WaveformWaveLook>;
  disabled?: boolean;
  /** Length of the audio, in the unit `value` is in. @default 1 */
  duration?: number;
  /** Whether the sound can be edited from its picture: the selection's handles fade it and set its level, and `onEdit` says it to the engine. @default false */
  editable?: boolean;
  /** The curve of the fades made from the selection's corners. */
  fadeCurve?: WaveformFadeCurve;
  /** What stands around the sound: how its ruler and its grid mark it, its edges, where it clips. A key left out is audio.js's. */
  frameLook?: Partial<WaveformFrameLook>;
  /** The part of a spectrogram's frequency axis shown, `[low, high]` as shares of it: 0 is its floor, 1 half the sample rate. @default [0, 1] */
  frequencies?: WaveformFrequencies;
  /** How a spectrogram spaces its frequencies: by octave from 20 Hz, mel, auditory filter or hertz. */
  frequencyScale?: WaveformFrequencyScale;
  /** The gain line the samples were made with, as `[time, decibels]` points in order: with `editable` it is drawn over the sound, and `onEdit` says its new points. An empty one is there to begin; left out, there is none. */
  gainLine?: readonly WaveformGainPoint[];
  /** Marks over the sound of what a step or an edit sets, drawn in the guides part. */
  guides?: readonly WaveformGuide[];
  /** Step for Page Up/Page Down and Shift + arrow keys. Defaults to a tenth of `duration`. */
  largeStep?: number;
  /** How a range's length changes, by Alt at its end. */
  lengthMode?: WaveformLengthMode;
  /** The sample values at the bottom and the top of each row: under full scale a quiet sound is magnified, over it what clips is seen. @default [-1, 1] */
  levels?: WaveformLevels;
  /** How levels are written: decibels under full scale, or sample values. @default "db" */
  levelUnit?: WaveformLevelUnit;
  /** Whether the audio is still on its way. @default false */
  loading?: boolean;
  /**
   * Places of the sound with a name, a moment or a range each, in the order
   * they were made: a press goes onto them, and they go with the sound an edit
   * moves. `[]` to begin; left out, there are none to put.
   */
  markers?: readonly WaveformMarker[];
  /** The form field's name. */
  name?: string;
  /** The notes the app found in the sound, which the notes view draws; with tracks, each has its own. */
  notes?: readonly WaveformNote[];
  /** The edit being made, each time it is another one, and `null` once it is let go or dropped: the engine plays it as it will sound. */
  onAudition?: (heard: WaveformAudition | null) => void;
  /** A band was selected with the time range, moved or let go (`null`). */
  onBandChange?: (band: WaveformBand | null, details: ChangeDetails) => void;
  /** The boxes selected changed: one drawn, added, moved or let go. */
  onBoxesChange?: (
    boxes: readonly WaveformBox[],
    details: ChangeDetails
  ) => void;
  /** Something was copied, or cut: the engine keeps its audio, which the sound may not have by the time it is pasted. */
  onClipChange?: (clip: WaveformClip | null, details: ChangeDetails) => void;
  /** An edit to make: the engine makes it and gives its new samples back, and the waveform draws it until they come. `details.cancel()` drops it. */
  onEdit?: (edit: WaveformEdit, details: ChangeDetails) => void;
  /** Another curve for the fades, by a click on a corner. */
  onFadeCurveChange?: (
    curve: WaveformFadeCurve,
    details: ChangeDetails
  ) => void;
  /** An agent asked for another frame. */
  onFrameLookChange?: (look: WaveformFrameLook, details: ChangeDetails) => void;
  /** The frequencies shown moved: by the wheel, a drag, a pinch or a key on their axis. */
  onFrequenciesChange?: (
    frequencies: WaveformFrequencies,
    details: ChangeDetails
  ) => void;
  /** Another spacing of the frequencies, asked by an agent. */
  onFrequencyScaleChange?: (
    scale: WaveformFrequencyScale,
    details: ChangeDetails
  ) => void;
  /** An agent asked for other guides, or for none. */
  onGuidesChange?: (
    guides: readonly WaveformGuide[],
    details: ChangeDetails
  ) => void;
  /** Another way of changing a range's length, by an Alt-click at its end. */
  onLengthModeChange?: (
    mode: WaveformLengthMode,
    details: ChangeDetails
  ) => void;
  /** The levels shown moved: by the wheel, a drag, a pinch or a key on their axis. */
  onLevelsChange?: (levels: WaveformLevels, details: ChangeDetails) => void;
  /**
   * A marker was put, moved, named or taken away; or an edit moved the sound
   * they are on, as `reason: "edit"`, right after `onEdit`: an app that undoes
   * its edits can leave that one out, and use `markersAfter`.
   */
  onMarkersChange?: (
    markers: readonly WaveformMarker[],
    details: ChangeDetails
  ) => void;
  /** The stretch shown moved: by the wheel, a pinch, a key, the scrollbar, or following the position. */
  onRangeChange?: (range: WaveformWindow, details: ChangeDetails) => void;
  /** A Shift + drag moved the selection: `[start, end]`, with `details.cancel()` to keep it. */
  onRegionChange?: (
    value: WaveformRegionValue,
    details: RegionChangeDetails
  ) => void;
  onRegionCommitted?: (
    value: WaveformRegionValue,
    details: RegionCommitDetails
  ) => void;
  /** The moment under the caret or an edge as it is held, and `null` on release: the engine plays it. */
  onScrub?: (time: number | null, heard: ScrubDetails) => void;
  /** A selection was made, moved or cleared (`null`). */
  onSelectionChange?: (range: Stretch | null, details: ChangeDetails) => void;
  onSelectionCommitted?: (
    range: Stretch | null,
    details: CommitDetails
  ) => void;
  /** The ranges and carets changed, the active one last; empty for a caret alone. */
  onSelectionsChange?: (
    list: readonly Stretch[],
    details: ChangeDetails
  ) => void;
  /** Another look of the spectrogram, asked by an agent, whole. */
  onSpectrogramLookChange?: (
    look: WaveformSpectrogramLook,
    details: ChangeDetails
  ) => void;
  /** Another track is edited, by a press in it, its name or a key: nothing is selected in it. */
  onTrackChange?: (name: string, details: ChangeDetails) => void;
  /** Called with what is set of every track, as one is changed. */
  onTrackSettingsChange?: (
    settings: WaveformTracksSettings,
    details: ChangeDetails
  ) => void;
  onValueChange?: (value: number, details: ChangeDetails) => void;
  onValueCommit?: (value: number, details: CommitDetails) => void;
  /** The rows show the other thing, asked by an agent. */
  onViewChange?: (view: WaveformViewKind, details: ChangeDetails) => void;
  /** Another look of the wave, asked by an agent, whole. */
  onWaveLookChange?: (look: WaveformWaveLook, details: ChangeDetails) => void;
  /** The painters of the sound: `wave` draws the `wave` part's canvas, `spectrogram` the `spectrogram` part's. `createWaveformPaint` from `@/lib/webgl/editor` paints both on the GPU. Left out, the sound is not drawn. */
  paint?: WaveformPaint;
  /** The silences the engine found: what a triple-click stops at. */
  pauses?: readonly Stretch[];
  /** The stretch of the audio shown, `[start, end]` in `duration` units. */
  range?: WaveformWindow;
  /** A take the app is recording: drawn over what it replaces as it comes, the window following it. Nothing is pressed or edited meanwhile. */
  recording?: WaveformRecording | null;
  /** Whether a press puts the caret and a drag selects, as in an audio editor, in place of a drag scrubbing. @default false */
  selectable?: boolean;
  /** The selected stretch, or `null` for none: the active one among several. */
  selection?: Stretch | null;
  /** Every range and caret, the active one last; a caret is `[time, time]`. In place of `selection`. */
  selections?: readonly Stretch[];
  /** A live position followed outside any render; takes precedence over `value`. */
  source?: PositionSource;
  /** How a spectrogram is drawn: its colours, gamma, depth in dB, FFT size and method, the keys given over audio.js's look. */
  spectrogramLook?: Partial<WaveformSpectrogramLook>;
  /** Step for the arrow keys. Defaults to a hundredth of `duration`. */
  step?: number;
  /** The name of the track edited, which holds the selection. */
  track?: string;
  /** What is set of each track, by its name: its colour, its height, whether it is muted or locked. */
  trackSettings?: WaveformTracksSettings;
  /** Sounds side by side in time, a row each under its name, in place of `channels`. */
  tracks?: readonly WaveformTrack[];
  value?: number;
  /** What the rows show: the sound's shape, or its frequencies over time. */
  view?: WaveformViewKind;
  /** How the wave is drawn: its colour by frequency, its fill, the colormap, its channels in a row each or in one, and the weighting of its levels, the keys given over audio.js's look. */
  waveLook?: Partial<WaveformWaveLook>;
  /** Whether the person can zoom and scroll through time, and through the levels or the frequencies on their axis: the wheel, Ctrl or ⌘ and the wheel, a pinch, the keys `+` `-` `0`, the scrollbar. @default false */
  zoomable?: boolean;
}

/** What a region's change reports. */
export interface RegionChangeDetails extends ChangeDetails {
  edge: WaveformRegionEdge;
  /** The name of the region that moved. */
  region: string;
}

/** What a region's commit reports. */
export interface RegionCommitDetails extends CommitDetails {
  edge: WaveformRegionEdge;
  region: string;
}

/** What `mod` held over an editor shows: where a press would go, and how far that is. */
export interface WaveformAim {
  /** The channel, or the track, pointed at, from 0; `null` for every channel, for the track edited, or with no level. */
  channel: number | null;
  /** The cue a press here takes, or `null` with none near. */
  cue: number | null;
  /** The cues in the window shown. */
  cues: readonly number[];
  /** The loudness of the spectrogram's cell pointed at, in dB, as it is drawn; `null` until it is read, and in the wave. */
  decibels: number | null;
  /** What lies between here and the selection, or the caret with none: one stretch, or two inside the selection. None during a drag. */
  distances: readonly Stretch[];
  /** The frequency pointed at in a spectrogram, in Hz; `null` with none, and in the wave. */
  frequency: number | null;
  /** The level pointed at, as a sample value; `null` with none, as on the ruler or between two channels, and in a spectrogram. */
  level: number | null;
  /** The time pointed at: the cue, when there is one. */
  time: number;
}

/** The drag that draws or resizes the selection, from the pointer's times. */
interface SelectionPull extends Pull {
  /** The end that stays, as the selection has it. */
  anchor: number;
  /** The end that stays, as the pointer left it. */
  base: number;
  /** The other ranges and carets, which stay beside it. */
  beside: readonly Stretch[];
  /** The edge dragged, which stops at the other; `null` for a selection being drawn. */
  edge: "end" | "start" | null;
}

export interface WaveformState extends MarkersState {
  /** The tracks what is selected runs through, more than one, in order; `null` for the edited one's alone. */
  across: readonly string[] | null;
  /** What is aimed at with `mod` held, or by an agent; `null` otherwise. */
  aim: WaveformAim | null;
  /** The band selected with the selection's time range, in Hz; `null` for none. */
  band: WaveformBand | null;
  /** Every box selected, the active one last: its range is the selection's, its band the band. */
  boxes: readonly WaveformBox[];
  /** The box a pointer is drawing on the spectrogram; `null` otherwise. */
  boxing: (WaveformBox & { beside: readonly WaveformBox[] }) | null;
  /** The samples the `wave` part draws, a row each: the channels, or each track's averaged. */
  channels: WaveformChannels | undefined;
  /** What was copied. */
  clip: WaveformClip | null;
  /** What the clip was copied from here, and the samples it was of: until others come, a paste is drawn from them. */
  clipped: { clip: WaveformClip; of: ArrayLike<number> | undefined } | null;
  /** Where the sound is at full scale or past it, a channel or a track at a time. */
  clipping: readonly WaveformClipping[];
  /** The cue moved, or the one the keys are on; `null` otherwise. */
  cue: number | null;
  /** The times a selection snaps to. */
  cues: readonly number[];
  /** The cue a press would take. */
  cueUnder: number | null;
  disabled: boolean;
  /** Where a drag has taken the position, held until release so a controlled position that lags cannot pull the waveform back. */
  draft: number | null;
  /** Whether a pointer is scrubbing or selecting. */
  dragging: boolean;
  /** The selection while a pointer draws or resizes it. */
  drawing: SpansDraft | null;
  duration: number;
  /** The edit being made, or said to the engine and not in its samples yet; `null` otherwise. */
  edit: WaveformEdit | null;
  editable: boolean;
  /** The handle an edit is being made from, by a drag or the keys. */
  editing: WaveformEditHandle | "cue" | "gain-line" | "length" | "pitch" | null;
  fadeCurve: WaveformFadeCurve;
  frameLook: WaveformFrameLook;
  /** The shares of the frequency axis a spectrogram shows, `[low, high]`, 0 at its floor and 1 at half the sample rate. */
  frequencies: WaveformFrequencies;
  /** How a spectrogram spaces its frequencies. */
  frequencyScale: WaveformFrequencyScale;
  /** The gain line of the samples; `null` with none. */
  gainLine: readonly WaveformGainPoint[] | null;
  /** The point of the gain line under the pointer or the keys, by its index. */
  gainPoint: number | null;
  /** What of the gain line a press would take. */
  gainUnder: "line" | "point" | null;
  /** What a drag from under the pointer carries: what is selected, or a copy of it; `null` off it. */
  grab: "copy" | "move" | "open" | null;
  /** The marks over the sound of what something sets. */
  guides: readonly WaveformGuide[];
  largeStep: number;
  /** How a range's length changes, by Alt at its end. */
  lengthMode: WaveformLengthMode;
  /** The sample values at the bottom and the top of each row. */
  levels: WaveformLevels;
  levelUnit: WaveformLevelUnit;
  /** The levels as ui-sdk's viewport reads them, written before each gesture. */
  levelView: { x: number; y: number; zoom: number };
  /** The cue a pointer's time went onto, while it holds it; `null` otherwise. */
  lit: number | null;
  loading: boolean;
  /** How what is selected is being moved. */
  moving: WaveformMoveWay;
  name: string | undefined;
  notes: readonly WaveformNote[];
  /** The painters of the wave and the spectrogram, as `paint` gives them. */
  paint: WaveformPaint | undefined;
  pauses: readonly Stretch[];
  /** The window as an agent reads it: each row's loudness across it, and its notes in the notes view. */
  picture: WaveformPicture | null;
  /** The handle the pointer is on, or the focus: what it does is written beside it. */
  pointed: WaveformEditHandle | null;
  /** What a press here does with the key held: Alt adds, Shift extends. */
  press: "add" | "extend" | null;
  /** How the selection's drag follows the pointer, from its press. */
  pull: SelectionPull | null;
  /** The stretch of the audio shown, as held: `null` shows all of it. Read it with `shownOf`. */
  range: WaveformWindow | null;
  recording: WaveformRecording | null;
  /** The stretch each region holds, by its name: what an agent reads. */
  regions: Record<string, WaveformRegionValue>;
  /** Counts the changes a region made, so the parts read them again. */
  revision: number;
  selectable: boolean;
  /** The selection held, as `createSpans` reads it: none or one. */
  selected: Span[];
  /** The selection held, as an app and an agent read it. */
  selection: Stretch | null;
  /** Every range and caret, the active one last; empty for a caret alone. */
  selections: readonly Stretch[];
  /** How long the sound is, as its samples are: `duration` is longer while a take goes past its end. */
  soundDuration: number;
  /** The live position the waveform follows, when it has one. */
  source: PositionSource | undefined;
  /** How a spectrogram is drawn. */
  spectrogramLook: WaveformSpectrogramLook;
  step: number;
  /** Where a take being recorded is, as an agent reads it. */
  take: WaveformTake | null;
  /** How far a time reaches for a cue, in `duration` units: a few pixels of the window as it was last pressed. */
  tolerance: number;
  /** The name of the track edited; `null` with none. */
  track: string | null;
  /** What an agent may edit. */
  trackNames: readonly string[];
  /** How far the tracks are scrolled up, in pixels, when they are more than fit. */
  trackScroll: number;
  trackSettings: WaveformTracksSettings;
  tracks: readonly WaveformTrack[];
  /** The position the app holds, or the waveform's own. */
  value: number;
  /** What the rows show. */
  view: WaveformViewKind;
  /** The window as ui-sdk's viewport reads it, written before each gesture. */
  viewport: { x: number; y: number; zoom: number };
  /** How the wave is drawn. */
  waveLook: WaveformWaveLook;
  zoomable: boolean;
}

/** What a view draws a waveform from. */
export interface WaveformView {
  disabled: boolean;
  dragging: boolean;
  duration: number;
  largeStep: number;
  loading: boolean;
  range: readonly [number, number];
  step: number;
  /** The position as displayed: the dragged one while a pointer moves it, or the live source's. */
  value: number;
}

/** What a part reads of the waveform. */
export interface WaveformPublicState {
  disabled: boolean;
  /** Whether a pointer is scrubbing the waveform. */
  dragging: boolean;
  /** Whether the audio is still on its way: there is nothing to seek yet. */
  loading: boolean;
}

/** What a region's parts read of it. */
export interface RegionPublicState extends WaveformPublicState {
  /** The region, as `[start, end]`. */
  value: WaveformRegionValue;
}

/** The props every part takes. */
interface PartProps {
  id?: string;
}

/** The props of a region part: its name, and what it holds. */
export interface RegionProps extends PartProps {
  defaultValue?: WaveformRegionValue;
  disabled?: boolean;
  minLength?: number;
  movable?: boolean;
  /** The name of the region: what keys it and what its changes report. */
  region: string;
  value?: WaveformRegionValue;
}

/** What a region reads, and every way of moving it. */
export interface RegionHandle {
  /** How far an edge can go: the limits of its position, which stop short of the other edge. */
  edgeRange: (edge: WaveformRegionEdge) => readonly [number, number];
  getSnapshot: () => RegionView;
  /** Handles a key on an edge's input: arrows and Page keys move it, Home and End go to its ends. Returns whether the edge took the key. */
  keyDown: (edge: WaveformRegionEdge, event: KeyboardEvent) => boolean;
  /** Starts a drag of `edge` (or of the whole region, `"both"`) from `handle`; `track` is the element the region sits on, which turns pixels into `duration` units. */
  press: (
    edge: WaveformRegionEdge,
    event: PointerEvent,
    handle: HTMLElement,
    track: Element | null
  ) => void;
  /** Moves an edge to a position from an input. */
  typeAt: (edge: WaveformRegionEdge, position: number, event: Event) => void;
}

/** What a view draws a region from. */
export interface RegionView {
  disabled: boolean;
  dragging: boolean;
  duration: number;
  largeStep: number;
  minLength: number;
  step: number;
  /** The region as displayed: the dragged one while a pointer moves it. */
  value: WaveformRegionValue;
}

/** What a waveform's `api` gives an adapter. */
export interface WaveformApi {
  /** Selects a box beside those there are, which becomes the active one. */
  addBox: (range: Stretch, band: WaveformBand) => boolean;
  /** Adds a caret beside what is selected, and makes it the active one. */
  addCaret: (time: number) => void;
  /** Puts a cue at a time: an edge goes onto it, a double-click stops at it, and it can be moved. */
  addCue: (time: number) => boolean;
  /** Puts a marker over the selection, or at the caret, or at the time given. */
  addMarker: (marker?: WaveformMarkerChange & { track?: string }) => boolean;
  /** Adds the next stretch like the one selected: a fragment, a sound between pauses, or a pause. With a caret, takes the fragment it is in. */
  addNext: () => void;
  /** Adds a range beside what is selected, and makes it the active one. */
  addSelection: (range: Stretch) => void;
  /** Aims at a time, and a level, as the pointer does with `mod` held: shows the cues, the one a press would take, the distance, and the level on its axis, in one channel (from 0) or in all; with tracks, in one of them. In a spectrogram the level is a frequency, in Hz, and the cell's loudness is read there. */
  aim: (time: number, level?: number, channel?: number) => void;
  /** Moves or resizes the band selected from a key; returns whether it took the key. */
  bandKey: (event: KeyboardEvent) => boolean;
  /** Joins the element the selection is. */
  bindSpan: (element: HTMLElement) => () => void;
  /** Joins a track a selection is drawn on. */
  bindTrack: (element: HTMLElement, track: string) => () => void;
  /** Stops aiming. */
  clearAim: () => void;
  /** Lets the band go: the time range stays, of time alone. */
  clearBand: () => boolean;
  /** Clears the selection. */
  clearSelection: () => void;
  /** A click's count on the surface: a second takes the fragment under it, a third the sound between the pauses. */
  clicks: (event: MouseEvent, element: HTMLElement) => void;
  /** Copies every range selected, for a paste. */
  copySelection: () => boolean;
  /** Asks the engine to keep the selection alone. */
  cropSelection: () => boolean;
  /** Asks the engine for a crossfade: the `duration` before the selection (`"in"`) or after it (`"out"`) goes, and what is either side crossfades over its length. */
  crossfade: (edge: WaveformFadeEdge, duration: number) => boolean;
  /** Handles a key on the input of the cues. Returns whether they took it. */
  cueKey: (event: KeyboardEvent) => boolean;
  /** Copies every range selected and asks the engine to take them out. */
  cutSelection: () => boolean;
  /** How the position is announced; set by the input. */
  describe: { current: DescribeValue };
  /** Handles a key on a selection's edge input. Returns whether the edge took it. */
  edgeKey: (edge: "end" | "start", event: KeyboardEvent) => boolean;
  /** Handles a key on the input of an edit's handle. Returns whether it took the key. */
  editKey: (handle: WaveformEditHandle, event: KeyboardEvent) => boolean;
  /** Reaches the selection, or the caret, out to a time, from where it was begun. */
  extendSelection: (time: number) => void;
  /** Asks the engine to fade the selection: in from its start, or out to its end, over `duration`. */
  fade: (
    edge: WaveformFadeEdge,
    duration: number,
    curve?: WaveformFadeCurve
  ) => boolean;
  /** Starts a drag, or a pinch, of the levels from a row of their ruler. */
  /** Has the window go on under a drag at its edge, for the presses inside an element. */
  followEdges: (element: HTMLElement) => () => void;
  /** Handles a key on a track's foot. Returns whether it took it. */
  footKey: (event: KeyboardEvent, name: string) => boolean;
  /** Asks the engine for the selection's level, up or down by decibels. */
  gain: (db: number) => boolean;
  /** The position under the pointer while it hovers, in `duration` units, or null. */
  hover: Store<number | null>;
  /** Sets the hover from a pointer over `element`, and with `mod` held what it aims at. */
  hoverAt: (event: PointerEvent, element: Element) => void;
  /** Asks the engine to put the sound at `source`, a URL, in at `time`, the caret's when left out: what a file pasted from the system does. */
  insertAudio: (source: string, time?: number) => boolean;
  /** Puts silence in at the caret, what is after it coming later. */
  insertSilence: (length: number) => boolean;
  /** Handles a key on the seekable surface's input. Returns whether the seek took the key. */
  keyDown: (event: KeyboardEvent) => boolean;
  /** The pointer left the surface: the hover goes. */
  leave: () => void;
  /** The focus left the end of the selection: a length not asked yet is dropped. */
  leaveEdge: () => void;
  /** Handles a key on the level ruler's input. Returns whether it moved the levels. */
  levelKey: (event: KeyboardEvent) => boolean;
  levelPress: (event: PointerEvent, row: HTMLElement) => void;
  /** Takes a wheel over a row of the level ruler: with Ctrl or ⌘ it zooms the levels under the pointer, else it scrolls them. Returns whether they could move. */
  levelWheel: (event: WheelEvent, row: HTMLElement) => boolean;
  /** Handles a key on the gain line's input. Returns whether the line took it. */
  lineKey: (event: KeyboardEvent) => boolean;
  /** The markers' gestures and keys. */
  markerKit: ReturnType<typeof createMarkers<WaveformState>>;
  /** Asks the engine to move what is selected, its start at a time of the sound once it is moved: put in there, the rest closing up and making room, or `over` what is there, with silence where it was. With `copy`, it stays where it was too. */
  move: (
    to: number,
    way?: Partial<WaveformMoveWay> & {
      /** Into this track, over what is there, or a new one under the last with `null`. */
      into?: string | null;
    }
  ) => boolean;
  /** Asks the engine to move a cue to a time: what sounds there goes with it, and the sound between it and the cues either side stretches. `aim` gives the cues. */
  moveCue: (from: number, to: number) => boolean;
  /** Asks the engine to put in what was copied: at `time`, or at every caret and at the start of every range. */
  paste: (time?: number) => boolean;
  /** Takes a paste from the system that holds an audio file: put in at the first caret or range. False when it holds none. */
  pasteFiles: (event: ClipboardEvent) => boolean;
  /** Asks the engine to make the selection higher or lower by so many semitones, as long as it was. */
  pitch: (semitones: number) => boolean;
  /** The focus came to the cues from the keys, or left them: left, a move not asked yet is dropped. */
  pointCue: (on: boolean) => void;
  /** The pointer or the focus came to an edit's handle, or left it: left by the focus, an edit not asked yet is dropped. */
  pointEdit: (handle: WaveformEditHandle, on: boolean, focus?: boolean) => void;
  /** The focus came to the gain line from the keys, or left it: left, a line not asked yet is dropped. */
  pointLine: (on: boolean) => void;
  /** The played share, 0 to 1, observable outside any render. */
  position: Store<number>;
  /** Starts a resize of the selection from one of its edges. */
  pressEdge: (event: PointerEvent) => void;
  /** Starts a drag of an edit's handle; only clicked, a fade's takes the next curve. */
  pressEdit: (
    handle: PulledHandle,
    event: PointerEvent,
    element: HTMLElement
  ) => void;
  /** Drags the height of a track's row from its foot. With Alt, every track's. */
  pressFoot: (event: PointerEvent, name: string, element: HTMLElement) => void;
  /** Starts a resize of another range from one of its edges, and makes it the active one. */
  pressOther: (event: PointerEvent) => void;
  /** A press on the ruler: the caret goes there and the selection stays; a drag selects. */
  pressRuler: (event: PointerEvent, element: HTMLElement) => void;
  /** Starts a press on `element`: a press seeks, a drag scrubs; with Shift held and a selection listener, a drag selects a stretch instead. */
  pressSeek: (event: PointerEvent, element: HTMLElement) => void;
  /** Starts a drag of the tracks' scrollbar. */
  pressTrackScroll: (event: PointerEvent, element: HTMLElement) => void;
  /** Puts a point on the gain line, or gives the one at that time another gain. */
  putGainPoint: (time: number, db: number) => boolean;
  /** The region named in `props`, with the latest props when they are the region part's own. */
  regionFor: (
    props: RegionProps | RegionPartProps,
    /** Whether `props` are the region part's own, which hold what the region is given. */
    owner?: boolean
  ) => RegionHandle;
  /** Asks the engine to take every box selected out: what is above and below its band stays. */
  removeBand: () => boolean;
  /** Takes off the cue at a time. `aim` gives the cues. */
  removeCue: (time: number) => boolean;
  /** Takes a point off the gain line, by its time. */
  removeGainPoint: (time: number) => boolean;
  removeMarker: (id: string) => boolean;
  /** Asks the engine to take out every range selected, what follows coming sooner. */
  removeSelection: () => boolean;
  /** Asks the engine to rebuild every box selected from what is around it. */
  repairBand: () => boolean;
  /** Asks the engine to make the selection `length` long from its start, what follows it coming sooner or later: trimmed (back, or with silence after it), stretched with its pitch kept, or sped with its pitch changed. */
  resize: (length: number, mode?: WaveformLengthMode) => boolean;
  /** Handles a key on the scrollbar's input. Returns whether it scrolled. */
  scrollKey: (event: KeyboardEvent) => boolean;
  /** Brings a level to the middle of each row. */
  scrollLevelsTo: (middle: number, reason: string, event?: Event) => boolean;
  /** Starts a drag of the scrollbar from `element`, its track; a press off the thumb brings the window there first. */
  scrollPress: (event: PointerEvent, element: HTMLElement) => void;
  /** Moves the window so it starts at `start`, keeping its length. */
  scrollTo: (start: number, reason: string, event?: Event) => boolean;
  /** Scrolls the tracks, when they are more than fit, to so many pixels from their top. */
  scrollTracks: (to: number) => boolean;
  /** Selects a stretch, or clears the selection with `null`. */
  select: (range: Stretch | null, reason?: string, event?: Event) => boolean;
  /** Has what is selected run through these tracks, the edited one among them, so an edit is made in each; `null` for the edited one's alone. */
  selectAcross: (names: readonly string[] | null) => boolean;
  /** Selects a box of a spectrogram: a time range, `[start, end]`, and a band of frequencies, `[low, high]` in Hz. */
  selectBox: (range: Stretch, band: WaveformBand) => boolean;
  /** Selects the fragment around a time: between the cues either side. */
  selectFragment: (time: number) => void;
  /** Selects a marker's place, and that of every other of its name. */
  selectMarker: (id: string) => boolean;
  /** Selects the sound around a time: between the pauses either side. */
  selectPhrase: (time: number) => void;
  /** Sets the band selected with the time range, in Hz, or lets it go with `null`. */
  setBand: (band: WaveformBand | null) => boolean;
  /** Selects these boxes, the last one active; none with `[]`. */
  setBoxes: (boxes: readonly WaveformBox[]) => boolean;
  /** Sets the curve of the fades made from the selection's corners. */
  setFadeCurve: (
    curve: WaveformFadeCurve,
    reason?: string,
    event?: Event
  ) => boolean;
  /** Changes what stands around the sound, the keys left out staying as they are. */
  setFrameLook: (look: Partial<WaveformFrameLook>) => boolean;
  /** Shows a part of a spectrogram's frequency axis, `[low, high]` as shares of it, 0 at its floor and 1 at half the sample rate. */
  setFrequencies: (frequencies: WaveformFrequencies) => boolean;
  /** Spaces a spectrogram's frequencies by octave, mel, auditory filter or hertz. */
  setFrequencyScale: (scale: WaveformFrequencyScale) => boolean;
  /** Asks the engine for a gain line, as `[time, decibels]` points; none takes it away. */
  setGainLine: (points: readonly WaveformGainPoint[]) => boolean;
  /** Shows these marks over the sound in place of those there; none with `[]`. */
  setGuides: (guides: readonly WaveformGuide[]) => boolean;
  /** Sets how a range's length changes from its end. */
  setLengthMode: (
    mode: WaveformLengthMode,
    reason?: string,
    event?: Event
  ) => boolean;
  /** Shows levels, `[low, high]` in sample values: a little of them magnifies a quiet sound, more than full scale shows what clips. */
  setLevels: (levels: WaveformLevels) => boolean;
  /** Puts these markers in place of those there are. */
  setMarkers: (markers: readonly WaveformMarker[]) => boolean;
  /** Shows a stretch of the audio: zooms and scrolls to it. */
  setRange: (range: Stretch) => boolean;
  /** Moves a region, by its name. */
  setRegion: (name: string, range: WaveformRegionValue) => void;
  /** Selects `[start, end]` and puts the caret at its start. */
  setSelection: (range: Stretch) => void;
  /** Selects several ranges and carets, `[time, time]`, the last one active. */
  setSelections: (list: readonly Stretch[]) => void;
  /** Draws a spectrogram in another look: the keys given change, the rest stay. */
  setSpectrogramLook: (look: Partial<WaveformSpectrogramLook>) => boolean;
  /** Edits another track, by its name, with nothing selected in it. */
  setTrack: (name: string, reason?: string, event?: Event) => boolean;
  /** Sets the position as typed, or as an agent sets it: reporting an `"input-change"` change and commit. */
  setValue: (value: number, event?: Event) => void;
  /** Shows the sound's shape, or its frequencies over time. */
  setView: (view: WaveformViewKind) => boolean;
  /** Draws the wave in another look: the keys given change, the rest stay. */
  setWaveLook: (look: Partial<WaveformWaveLook>) => boolean;
  /** Shows the whole audio. */
  showAll: () => boolean;
  /** Shows full scale, each row from -1 to 1. */
  showAllLevels: (reason?: string, event?: Event) => boolean;
  /** Has a track heard alone, the others muted; every one when it is alone already. */
  soloTrack: (name: string) => boolean;
  /** A press on a track's mute or its lock: with Alt, on its mute, it is heard alone. */
  toggleTrack: (
    name: string,
    toggle: "lock" | "mute" | "solo",
    event: MouseEvent
  ) => void;
  /** Sets the position from an input, reporting an `"input-change"` change and commit. */
  typeAt: (value: number, event: Event) => void;
  /** Draws the cue the keys are on at a time, as its input gives it. */
  typeCue: (time: number) => void;
  /** Moves a selection's edge to a position from its input. */
  typeEdge: (edge: "end" | "start", position: number, event: Event) => void;
  /** Takes an edit's handle to a time, or to decibels, from its input: it is asked with Enter. */
  typeEdit: (handle: WaveformEditHandle, value: number) => void;
  /** Takes the point the keys are on to a gain, from its input: it is asked with Enter. */
  typeLine: (db: number) => void;
  /** Changes a marker's name, its time or its length: 0 for a moment. */
  updateMarker: (id: string, change: WaveformMarkerChange) => boolean;
  /** Changes what is set of a track, the keys left out staying as they are: its `color`, its `height` in pixels (0 for its share), whether it is `muted` or `locked`. */
  updateTrack: (name: string, change: WaveformTrackSettings) => boolean;
  /** The position as displayed. */
  value: () => number;
  /** Takes a wheel: with Ctrl or ⌘ it zooms under the pointer, else it scrolls. Returns whether the window could move. */
  wheel: (event: WheelEvent) => boolean;
}

/** The props of a region's edge parts. */
export interface RegionPartProps extends PartProps {
  getAriaValueText?: DescribeValue;
  region: string;
}

/** Says an edit being made, or what a handle does with `null`. */
export type DescribeEdit = (
  edit: WaveformEdit | null,
  curve: WaveformFadeCurve
) => string;

/** The views, in the order a setting lists them. */
export const VIEW_KINDS: readonly WaveformViewKind[] = [
  "wave",
  "spectrogram",
  "notes",
];

/** Says the cue the keys are on, its time or `null` with none, by its index among `count`. */
/** Says the band selected, in Hz, or none. */
export type DescribeBand = (band: WaveformBand | null) => string;

export type DescribeCue = (
  time: number | null,
  index: number,
  count: number
) => string;

/** Says a point of the gain line, `null` with none, by its index among `count`. */
export type DescribeGainPoint = (
  point: WaveformGainPoint | null,
  index: number,
  count: number
) => string;

/** Says the marker the keys are on; `null` with none. */
export type DescribeMarker = (
  marker: WaveformMarker | null,
  index: number,
  count: number
) => string;

/** Says the levels shown, `low` and `high` in sample values. */
export type DescribeLevels = (low: number, high: number) => string;

/** Writes a time; `step` is the least that tells two apart, such as a pixel of the window. */
export type TimeFormat = (value: number, step: number) => string;

type Slot<Props, Public = WaveformPublicState> = SlotDefinition<
  WaveformState,
  WaveformApi,
  Props,
  Public
>;

/** The waveform's slots, by name, with the props and the public state of each. */
export type WaveformSlots = {
  spectrogram: Slot<PartProps>;
  notes: Slot<PartProps>;
  take: Slot<PartProps>;
  wave: Slot<PartProps>;
  control: Slot<PartProps>;
  cues: Slot<PartProps>;
  edit: Slot<PartProps & { describe?: DescribeEdit }>;
  "fade-in": Slot<PartProps>;
  "fade-in-input": Slot<
    PartProps & { getAriaValueText?: DescribeEdit },
    object
  >;
  "fade-out": Slot<PartProps>;
  "fade-out-input": Slot<
    PartProps & { getAriaValueText?: DescribeEdit },
    object
  >;
  warp: Slot<PartProps>;
  box: Slot<PartProps>;
  "box-input": Slot<PartProps & { getAriaValueText?: DescribeBand }, object>;
  "warp-input": Slot<PartProps & { getAriaValueText?: DescribeCue }, object>;
  gain: Slot<PartProps>;
  "gain-input": Slot<PartProps & { getAriaValueText?: DescribeEdit }, object>;
  "gain-line": Slot<PartProps>;
  "gain-line-input": Slot<
    PartProps & { getAriaValueText?: DescribeGainPoint },
    object
  >;
  move: Slot<PartProps>;
  "move-input": Slot<PartProps & { getAriaValueText?: DescribeEdit }, object>;
  gaps: Slot<PartProps>;
  clipping: Slot<PartProps>;
  edges: Slot<PartProps>;
  grid: Slot<PartProps>;
  guides: Slot<PartProps>;
  hover: Slot<PartProps & { format?: TimeFormat }>;
  input: Slot<PartProps & { getAriaValueText?: DescribeValue }, object>;
  "level-input": Slot<
    PartProps & { getAriaValueText?: DescribeLevels },
    object
  >;
  "level-lines": Slot<PartProps>;
  "level-ruler": Slot<PartProps>;
  marker: Slot<PartProps & { value: number }>;
  "marker-lines": Slot<PartProps>;
  markers: Slot<PartProps>;
  "markers-input": Slot<
    PartProps & { getAriaValueText?: DescribeMarker },
    object
  >;
  measure: Slot<PartProps & { format?: TimeFormat }>;
  others: Slot<PartProps>;
  playhead: Slot<PartProps>;
  ruler: Slot<PartProps & { format?: TimeFormat }>;
  scrollbar: Slot<PartProps>;
  "scroll-input": Slot<
    PartProps & { getAriaValueText?: DescribeValue },
    object
  >;
  "scroll-thumb": Slot<PartProps>;
  region: Slot<RegionProps, RegionPublicState>;
  "region-end": Slot<RegionPartProps, RegionPublicState>;
  "region-end-input": Slot<RegionPartProps, object>;
  "region-start": Slot<RegionPartProps, RegionPublicState>;
  "region-start-input": Slot<RegionPartProps, object>;
  root: Slot<PartProps>;
  thumb: Slot<PartProps>;
  /** The line under a track's row, dragged to change how high it is. */
  "track-foot": Slot<PartProps & { value: string }>;
  "track-head": Slot<PartProps & { value: string }>;
  "track-lock": Slot<PartProps & { value: string }>;
  "track-mute": Slot<PartProps & { value: string }>;
  "track-scrollbar": Slot<PartProps>;
  "track-solo": Slot<PartProps & { value: string }>;
  selection: Slot<PartProps>;
  snap: Slot<PartProps>;
  "selection-end": Slot<PartProps>;
  "selection-end-input": Slot<
    PartProps & { getAriaValueText?: DescribeValue },
    object
  >;
  "selection-start": Slot<PartProps>;
  "selection-start-input": Slot<
    PartProps & { getAriaValueText?: DescribeValue },
    object
  >;
};

/** The type of `waveform`, written out so a declaration can print it. */
export interface WaveformPrimitive {
  options: Record<string, PropSpec> | undefined;
  slots: WaveformSlots;
  (
    initialOptions: WaveformPrimitiveOptions & { id: string }
  ): Omit<PrimitiveInstance, "api" | "get" | "types"> & {
    api: WaveformApi;
    get: () => WaveformState;
    types: {
      api: WaveformApi;
      options: WaveformPrimitiveOptions;
      slots: WaveformSlots;
      state: WaveformState;
    };
  };
}

/** The position the waveform shows: the dragged one, or the live source's, or the held one. */
const positionOf = (state: WaveformState) =>
  state.draft ??
  clampFinite(
    state.source ? state.source.getSnapshot() : state.value,
    0,
    state.duration
  );

/** `value` within `min` and `max`, or `min` when it is not a number. */
const clampFinite = (value: number, min: number, max: number) =>
  Number.isFinite(value) ? clamp(value, min, max) : min;

const views = new WeakMap<WaveformState, WaveformView>();

/** What the parts draw from `state`, worked out once per state. */
export function viewOf(state: WaveformState): WaveformView {
  const cached = views.get(state);
  if (cached) {
    return cached;
  }
  const view: WaveformView = {
    disabled: state.disabled,
    dragging: state.dragging,
    duration: state.duration,
    largeStep: state.largeStep,
    loading: state.loading,
    range: shownOf(state),
    step: state.step,
    value: positionOf(state),
  };
  views.set(state, view);
  return view;
}

/** The stretch of the audio shown. */
export const shownOf = (state: WaveformState) =>
  shownWindow(state.range, state.duration);

/** `[start, end]` as a span of `createSpans`, in order and inside the sound; none for a stretch of no length. */
function spansOf(range: Stretch | null | undefined, duration: number): Span[] {
  if (!range) {
    return [];
  }
  const [start, end] = normalizeRange(range, duration);
  return end > start ? [{ end, id: "selection", start, track: "sound" }] : [];
}

/** A selection as the keys that hold it: the active range, as `createSpans` and as an app read it. */
function selectionState(
  range: Stretch | null | undefined,
  duration: number
): { selected: Span[]; selection: Stretch | null } {
  const selected = spansOf(range, duration);
  const [span] = selected;
  return { selected, selection: span ? [span.start, span.end] : null };
}

/** Several ranges and carets as the keys that hold them. */
function selectionsState(list: readonly Stretch[], duration: number) {
  const selections = heldList(list, duration);
  return { ...selectionState(selections.at(-1), duration), selections };
}

/** What an options object selects, or nothing when it leaves it to the waveform. */
function selectionAsked({
  duration = 1,
  selection,
  selections,
}: WaveformPrimitiveOptions) {
  if (selections) {
    return selectionsState(selections, duration);
  }
  return selection === undefined
    ? undefined
    : selectionState(selection, duration);
}

/** The boxes an options object selects, with their active one as the selection and the band; nothing when it leaves them. */
function boxesAsked(
  boxes: readonly WaveformBox[] | undefined,
  duration = 1
): Partial<WaveformState> {
  if (!boxes) {
    return {};
  }
  const active = boxes.at(-1);
  return {
    band: active?.band ?? null,
    boxes,
    ...selectionsState(active ? [active.range] : [], duration),
  };
}

/** What is selected at first. */
function initialSelection(options: WaveformPrimitiveOptions) {
  const { defaultSelection, defaultSelections, duration = 1 } = options;
  const { selection, selections } = options;
  const one = selection === undefined ? defaultSelection : selection;
  return selectionsState(
    selections ?? defaultSelections ?? (one ? [one] : []),
    duration
  );
}

/** The ranges and carets beside the active one. */
export const othersOf = (state: WaveformState) => state.selections.slice(0, -1);

/** The ranges and carets to draw beside the active one: during a drag, those it leaves. */
const othersShown = (state: WaveformState) =>
  state.drawing && state.pull ? state.pull.beside : othersOf(state);

/** The row of the track edited: the first while none is named. */
const editedOf = ({ track, tracks }: WaveformState) =>
  Math.max(
    0,
    tracks.findIndex(({ name }) => name === track)
  );

/** The row the pointer aims at, the edited track's when it is over none. */
const aimedOf = (state: WaveformState) => state.aim?.channel ?? editedOf(state);

/** What the engine found in the track at `row`, or in the sound with no tracks; a cue asked elsewhere is there already. */
function foundIn(state: WaveformState, row = editedOf(state)) {
  const { edit, editing, tracks } = state;
  const track = tracks[row];
  const cues = track?.cues ?? state.cues;
  const asked =
    edit?.type === "warp" && !editing && edit.track === (track?.name ?? null);
  return {
    cues: asked ? cuesAfter(cues, edit) : cues,
    pauses: track?.pauses ?? state.pauses,
  };
}

/** The same with the markers of the row among the cues: what a time goes onto, and what a double-click stops at. */
function heardOf(state: WaveformState, row = editedOf(state)) {
  const { cues, pauses } = foundIn(state, row);
  const track = state.tracks[row]?.name ?? null;
  return { cues: timesWith(cues, state.markers, track), pauses };
}

/** Where the sound of a row ends: a track may be shorter than another. */
function endOf({ channels = [], soundDuration }: WaveformState, row: number) {
  const longest = Math.max(0, ...channels.map(({ length }) => length));
  return longest && channels[row]
    ? (soundDuration * channels[row].length) / longest
    : soundDuration;
}

/** The cues of a row that can be moved. */
const cuesHeld = (state: WaveformState, row = editedOf(state)) =>
  state.editable && state.selectable
    ? movableCues(foundIn(state, row).cues, endOf(state, row))
    : [];

/** The cue the keys are on, with where it can go: the nearest to the caret at first. `null` with none to move. */
function cueOf(state: WaveformState) {
  const cues = cuesHeld(state);
  const cue = nearestCue(
    state.cue ?? positionOf(state),
    cues,
    Number.POSITIVE_INFINITY
  );
  return cue === null
    ? null
    : {
        ...roomOf(cue, cues, endOf(state, editedOf(state))),
        count: cues.length,
        index: cues.indexOf(cue),
      };
}

/** Where the cue moved is, or the one the keys are on. */
const cueShown = ({ cue, edit, editing }: WaveformState) =>
  editing === "cue" && edit?.type === "warp" ? edit.to : cue;

const describeCue: DescribeCue = (time, index, count) =>
  time === null
    ? "No cues"
    : `${formatTime(time, 0.01)}, cue ${index + 1} of ${count}`;

/** Half the sample rate the samples were taken at: the top of a spectrogram's frequencies. */
function nyquistOf({ channels = [], duration, tracks }: WaveformState) {
  const all = [...channels, ...tracks.flatMap((track) => track.channels)];
  const longest = Math.max(0, ...all.map(({ length }) => length));
  return duration > 0 && longest ? longest / duration / 2 : 22_050;
}

/** How many rows there are: a track each, or a channel each, or one for every channel in every view with `lanes` at `one`. */
const rowCount = ({ channels, tracks, waveLook }: WaveformState) =>
  !tracks.length && waveLook.lanes === "one" ? 1 : channels?.length || 1;

/** Whether a sound's channels share one row: they are drawn as one, the spectrogram of their mix. */
const merged = (state: WaveformState) =>
  rowCount(state) === 1 && (state.channels?.length ?? 0) > 1;

/** The channels averaged into one. */
function mixOf(channels: WaveformChannels): Float32Array {
  const length = Math.max(0, ...channels.map((channel) => channel.length));
  const mix = new Float32Array(length);
  for (const channel of channels) {
    for (let index = 0; index < channel.length; index += 1) {
      mix[index] = (mix[index] ?? 0) + (channel[index] ?? 0) / channels.length;
    }
  }
  return mix;
}

/** The rows of a surface `height` px high: the channels', or the tracks' under their names. */
const rowsOf = (state: WaveformState, height: number) =>
  state.tracks.length
    ? trackRows(height, layoutOf(state))
    : laneRows(height, rowCount(state));

/** How high the tracks' rows are, and how far they are scrolled. */
const layoutOf = ({
  trackNames,
  trackScroll,
  trackSettings,
}: WaveformState): TrackLayout =>
  layoutOfTracks(trackNames, trackSettings, trackScroll);

/** Holds a part to the track at `row`: what is selected is in one track. Nothing to hold it to with none. */
function inTrack(state: WaveformState, row: number) {
  if (!state.tracks.length) {
    return {};
  }
  const { bottom, top } = trackPlace(row, layoutOf(state));
  return { bottom, top };
}

/** The edits a selection through several tracks makes in each. */
const ACROSS: ReadonlySet<WaveformEdit["type"]> = new Set([
  "crop",
  "crossfade",
  "fade",
  "gain",
  "length",
  "move",
  "remove",
]);

/** The tracks an edit is made in, as rows, when they are more than its own; `undefined` for its own alone. */
function acrossRows(state: WaveformState, edit: WaveformEdit) {
  const names =
    edit.across ??
    (ACROSS.has(edit.type) && !intoOther(edit) ? state.across : null);
  return names?.map((name) => state.trackNames.indexOf(name));
}

/** Where the selection is drawn: the edited track's row, every row it runs through, or the one a move carries it to. */
function selectedRows(state: WaveformState) {
  const { across, edit, editing, trackNames, tracks } = state;
  if (!tracks.length) {
    return {};
  }
  const layout = layoutOf(state);
  if (editing === "move" && edit?.type === "move" && edit.into !== undefined) {
    if (edit.into === null) {
      const { foot } = trackPlace(tracks.length - 1, layout);
      return {
        bottom: "auto",
        height: `${LEAST_SHARE}px`,
        top: `calc(${foot} + ${ROW_GAP + TRACK_HEAD}px)`,
      };
    }
    return inTrack(state, trackNames.indexOf(edit.into));
  }
  const rows = (across ?? [])
    .map((name) => trackNames.indexOf(name))
    .filter((row) => row >= 0);
  if (rows.length < 2) {
    return inTrack(state, editedOf(state));
  }
  return {
    bottom: trackPlace(Math.max(...rows), layout).bottom,
    top: trackPlace(Math.min(...rows), layout).top,
  };
}

const cueNear = (state: WaveformState) => (time: number) =>
  nearestCue(time, heardOf(state).cues, state.tolerance) ?? time;

/** Where the pointer has the end of `span` that its drag moves: the one away from the end that stays. */
const pulledEnd = (span: Span, { base }: SelectionPull) =>
  Math.abs(span.end - base) >= Math.abs(span.start - base)
    ? span.end
    : span.start;

/** Where the dragged end of `span` is: on a cue when one is within reach, or finely where it was taken. */
function headOfSpan(span: Span, pull: SelectionPull, state: WaveformState) {
  const head = landed(pull, pulledEnd(span, pull), cueNear(state));
  return clamp(
    head,
    pull.edge === "end" ? pull.anchor : 0,
    pull.edge === "start" ? pull.anchor : state.duration
  );
}

/** The stretch a span under a drag is. */
function drawnStretch(span: Span, state: WaveformState): Stretch {
  const { pull } = state;
  if (!pull) {
    return [span.start, span.end];
  }
  const head = headOfSpan(span, pull, state);
  return [Math.min(head, pull.anchor), Math.max(head, pull.anchor)];
}

/** The span a pointer draws or resizes, if any. */
const drawnSpan = ({ drawing }: WaveformState) =>
  drawing?.spans.find((candidate) => candidate.id === drawing.id);

/** A handle dragged by itself: what is moved is dragged by the selection. */
type PulledHandle = Exclude<WaveformEditHandle, "move">;

/** What the pointer carries, or would. */
function grabOf({ dragging, editing, grab, moving }: WaveformState) {
  if (dragging && editing === "move") {
    return moving.copy ? "copy" : "move";
  }
  return dragging ? null : grab;
}

/** The end of the selection a fade's handle is at. */
const fadeEdge = (handle: "fade-in" | "fade-out"): WaveformFadeEdge =>
  handle === "fade-in" ? "in" : "out";

/** What a distance is measured from: the selection, or the caret with none. */
function measuredFrom(state: WaveformState): Stretch {
  const caret = positionOf(state);
  return state.selection ?? [caret, caret];
}

const sameAim = (a: WaveformAim | null, b: WaveformAim) =>
  a !== null &&
  a.time === b.time &&
  a.cue === b.cue &&
  a.cues === b.cues &&
  a.channel === b.channel &&
  a.level === b.level &&
  a.frequency === b.frequency &&
  a.decibels === b.decibels &&
  String(a.distances) === String(b.distances);

/** The selection as shown: the one being drawn, else the one held. `null` with none. */
export function selectionOf(state: WaveformState): Stretch | null {
  const { drawing } = state;
  const span = drawing ? drawnSpan(state) : state.selected[0];
  if (!span) {
    return null;
  }
  const [start, end] = drawing
    ? drawnStretch(span, state)
    : [span.start, span.end];
  return end > start ? [start, end] : null;
}

/** The selection as drawn: while a crossfade takes what is before it, it goes back by as much. */
function selectionShown(state: WaveformState): Stretch | null {
  const held = selectionOf(state);
  const { edit, editing } = state;
  if (!held && editing === "length" && edit?.type === "length") {
    // Silence opening at the caret.
    return [edit.range[0], edit.to];
  }
  return held && editing ? selectedAfter(held, edit) : held;
}

/** Where an edit's handle is: a time for a fade's, decibels for the gain's. */
function editAt(state: WaveformState, handle: WaveformEditHandle) {
  const edit = state.editing === handle ? state.edit : null;
  if (handle === "gain") {
    return edit?.type === "gain" || edit?.type === "band" ? (edit.db ?? 0) : 0;
  }
  if (handle === "move") {
    return edit?.type === "move" ? edit.to : (selectionOf(state)?.[0] ?? 0);
  }
  const edge = fadeEdge(handle);
  return (
    fadeHandleAt(edit, edge) ?? edgeOf(selectionShown(state) ?? [0, 0], edge)
  );
}

/** An edit in words, as it is announced and written. */
const editText = (edit: WaveformEdit) =>
  describeEdit(edit, (length) => formatTime(length, 0.01));

/** What a handle not dragged is at, to a screen reader, which knows its name. */
function restText(
  handle: WaveformEditHandle,
  { fadeCurve, moving }: WaveformState
) {
  if (handle === "move") {
    return describeWay(moving);
  }
  return handle === "gain" ? formatGain(0) : `None, ${CURVE_WORDS[fadeCurve]}`;
}

/** What an edit's handle says, its own words for one being made. */
function handleText(
  state: WaveformState,
  handle: WaveformEditHandle | "cue" | "length" | "pitch",
  describe?: DescribeEdit
) {
  const edit = state.editing === handle ? state.edit : null;
  if (describe) {
    return describe(edit, state.fadeCurve);
  }
  if (handle === "cue") {
    return edit ? editText(edit) : "Cue";
  }
  if (handle === "length") {
    return edit ? editText(edit) : LENGTH_WORDS[state.lengthMode];
  }
  if (handle === "pitch") {
    return edit ? editText(edit) : "Pitch";
  }
  return edit
    ? editText(edit)
    : describeHandle(handle, state.fadeCurve, state.moving);
}

/** The gain line the samples of a track have, or the sound's. */
const lineHeld = ({ gainLine, tracks }: WaveformState, track: string | null) =>
  (track === null
    ? gainLine
    : tracks.find(({ name }) => name === track)?.gainLine) ?? null;

/** The gain line as shown: the one being made, or asked, else the one held. */
function lineShown(state: WaveformState) {
  const { edit } = state;
  const track = state.tracks.length ? state.track : null;
  const held = state.editable ? lineHeld(state, track) : null;
  return held && edit?.type === "gain-line" && edit.track === track
    ? edit.points
    : held;
}

/** The point of the gain line the keys are on. */
const pointOf = (state: WaveformState) =>
  Math.min(state.gainPoint ?? 0, (lineShown(state)?.length ?? 0) - 1);

const describeGainPoint: DescribeGainPoint = (point, index, count) =>
  point
    ? `${formatGain(point[1])} at ${formatTime(point[0], 0.01)}, point ${index + 1} of ${count}`
    : "No points";

/** The first channel of a track, or of the sound: other samples are another. */
const sampledIn = ({ channels, tracks }: WaveformState, track: string | null) =>
  (track === null
    ? channels
    : tracks.find(({ name }) => name === track)?.channels)?.[0];

/** Whether the row a clip is pasted in still has what was copied. */
const clipKnown = (
  state: WaveformState,
  { clip, track }: Extract<WaveformEdit, { type: "paste" }>
) =>
  state.clipped !== null &&
  clip.track === track &&
  sameClip(clip, state.clipped.clip) &&
  state.clipped.of === sampledIn(state, track);

/** How long the window or the sound is still before an agent's picture is drawn again, in milliseconds. */
const PICTURE_PAUSE = 150;

/** The window as an agent reads it, a row a track or a channel. */
function pictureNow(state: WaveformState): WaveformPicture {
  const channels = state.channels ?? [];
  const longest = Math.max(0, ...channels.map(({ length }) => length));
  return pictureOf({
    channels,
    names: state.tracks.length
      ? state.trackNames
      : channels.map((_, index) => `Channel ${index + 1}`),
    notes:
      state.view === "notes"
        ? (index: number) => notesOfRow(state, index)
        : undefined,
    range: shownOf(state),
    rate: longest / Math.max(state.soundDuration, 1e-9),
  });
}

const withPicture = (state: WaveformState): WaveformState => ({
  ...state,
  picture: pictureNow(state),
});

/** The notes a row shows: its track's, or the sound's in each channel's row. */
const notesOfRow = (state: WaveformState, index: number) =>
  state.tracks.length ? (state.tracks[index]?.notes ?? NO_NOTES) : state.notes;

/** The notes lanes, a row each: a track's notes, or the sound's in every channel's row; a pitch being dragged moves those in its range. */
function notesLanes(state: WaveformState, height: number): NotesLane[] {
  const { edit, tracks } = state;
  return rowsOf(state, height).map((row, index) => {
    const track = tracks.length ? (tracks[index]?.name ?? null) : null;
    return {
      edited: track === null || track === state.track,
      notes: notesOfRow(state, index),
      pitch:
        edit?.type === "pitch" && edit.track === track
          ? { range: edit.range, semitones: edit.semitones }
          : null,
      row,
    };
  });
}

/** The row a take goes into: its track's, or every channel's with none. */
function takeRow(state: WaveformState) {
  if (!state.tracks.length) {
    return null;
  }
  const name = state.take?.track ?? state.track;
  return Math.max(0, state.trackNames.indexOf(name ?? ""));
}

/** The rows a take is drawn in, as `[channel, y, height]`: its track's, by its first channel, or each channel's. */
function takeRows(state: WaveformState, height: number) {
  const rows = rowsOf(state, height);
  const row = takeRow(state);
  if (row === null && merged(state)) {
    const [y, tall] = rows[0] ?? [0, height];
    return (state.channels ?? []).map((_, index) => [index, y, tall] as const);
  }
  if (row === null) {
    return rows.map(([y, tall], index) => [index, y, tall] as const);
  }
  const at = rows[row];
  return at ? [[0, at[0], at[1]] as const] : [];
}

/** What a take replaces, left out while it is recorded. */
function takeDraft(state: WaveformState) {
  const { duration, take } = state;
  if (!take) {
    return null;
  }
  return {
    boxes: null,
    pieces: [
      { from: [0, take.at] as const, gain: 1, to: 0 },
      { from: [take.at, take.end] as const, gain: 0, to: take.at },
      { from: [take.end, duration] as const, gain: 1, to: take.end },
    ].filter(({ from }) => from[1] > from[0]),
    row: takeRow(state),
  };
}

/** An edit drawn before the engine made it, in the row it is in. */
function draftOf(state: WaveformState) {
  const { duration, edit, trackNames } = state;
  if (!edit) {
    return takeDraft(state);
  }
  return edit
    ? {
        // What a box is rebuilt as is the engine's to say.
        boxes:
          edit.type === "band"
            ? {
                gain: edit.db === null ? 0 : 10 ** (edit.db / 20),
                of: edit.boxes,
              }
            : null,
        pieces: piecesOf(
          edit,
          duration,
          lineHeld(state, edit.track) ?? undefined,
          edit.type === "paste" && clipKnown(state, edit)
        ),
        row: edit.track === null ? null : trackNames.indexOf(edit.track),
        rows: acrossRows(state, edit),
      }
    : null;
}

/** How far across the shown stretch `value` is: 0 at its start, 1 at its end. */
function shareOf(state: WaveformState, value: number) {
  const [start, end] = shownOf(state);
  return end > start ? (value - start) / (end - start) : 0;
}

/** The value at `share` of the way across the shown stretch. */
function atShare(state: WaveformState, share: number) {
  const [start, end] = shownOf(state);
  return start + share * (end - start);
}

/** The samples of each row: a channel's, or all of a track's. */
const rowSamples = ({
  channels,
  tracks,
}: Pick<WaveformPrimitiveOptions, "channels" | "tracks">) =>
  tracks?.length
    ? tracks.map((track) => track.channels)
    : (channels ?? []).map((channel) => [channel]);

/** The state an options object asks for, with the defaults of the waveform. */
/** What `make` gives for an object, made once for it: a sync that gives the same options again changes nothing. */
function keptBy<K extends object, V>(make: (key: K) => V) {
  const kept = new WeakMap<K, V>();
  return (key: K) => {
    if (!kept.has(key)) {
      kept.set(key, make(key));
    }
    return kept.get(key) as V;
  };
}

const NO_NAMES: readonly string[] = [];
const NO_NOTES: readonly WaveformNote[] = [];
const NO_TRACKS: readonly WaveformTrack[] = [];
const namesOf = keptBy((tracks: readonly WaveformTrack[]) =>
  tracks.map(({ name }) => name)
);
const keptWaveLook = keptBy(waveLookOf);
const keptFrameLook = keptBy(frameLookOf);
const keptSpectrogramLook = keptBy(lookOf);

function stateOf(options: WaveformPrimitiveOptions) {
  const sound = options.duration ?? 1;
  const recording = options.recording ?? null;
  const take = takeOf(recording);
  const duration = Math.max(sound, take?.end ?? 0);
  const rows = rowSamples(options);
  const longest = Math.max(1, ...rows.flat().map(({ length }) => length));
  return {
    notes: options.notes ?? NO_NOTES,
    paint: options.paint,
    recording,
    soundDuration: sound,
    take,
    channels: options.tracks?.length
      ? options.tracks.map(({ channels }) => mixed(channels))
      : options.channels,
    clipping: clippingIn(rows, longest / Math.max(sound, 1e-9)),
    cues: options.cues ?? [],
    pauses: options.pauses ?? [],
    selectable: options.selectable ?? false,
    disabled: options.disabled ?? false,
    duration,
    editable: options.editable ?? false,
    largeStep: options.largeStep ?? duration / 10,
    levelUnit: options.levelUnit ?? "db",
    loading: options.loading ?? false,
    name: options.name,
    source: options.source,
    step: options.step ?? duration / 100,
    trackNames: options.tracks ? namesOf(options.tracks) : NO_NAMES,
    tracks: options.tracks ?? NO_TRACKS,
    zoomable: options.zoomable ?? false,
  };
}

const publicState = (state: WaveformState): WaveformPublicState => ({
  disabled: state.disabled,
  dragging: state.dragging,
  loading: state.loading,
});

const stateAttrs = (state: WaveformState) => ({
  "data-disabled": state.disabled ? "" : undefined,
  "data-dragging": state.dragging ? "" : undefined,
  "data-loading": state.loading ? "" : undefined,
});

const percentOf = (share: number) =>
  `${Math.min(1, Math.max(0, share)) * 100}%`;

/** The share of the window the playhead stands at: while a crossfade is made, where its sound is drawn. */
const drawnShare = (state: WaveformState) => {
  const { value } = viewOf(state);
  return shareOf(state, state.editing ? timeAfter(value, state.edit) : value);
};

/** The element a region's pixels are measured on: the track it is positioned in. */
const trackOf = (region: Element | null): Element | null =>
  region
    ? ((region as HTMLElement).offsetParent ?? region.parentElement)
    : null;

/**
 * Runs `attach` again whenever what it draws from changes: the root's state, a
 * part's props (written as `data-paint`), or the part's element.
 */
function repaint(
  el: HTMLElement,
  store: Store<WaveformState>,
  signature: () => unknown[],
  attach: () => () => void
) {
  let last: unknown[] = [];
  let detach: () => void = noop;
  const run = () => {
    const next = signature();
    if (
      next.length === last.length &&
      next.every((value, index) => Object.is(value, last[index]))
    ) {
      return;
    }
    last = next;
    detach();
    detach = attach();
  };
  run();
  const off = store.subscribe(run);
  const observer = new MutationObserver(run);
  observer.observe(el, { attributeFilter: ["data-paint"], attributes: true });
  return () => {
    off();
    observer.disconnect();
    detach();
    last = [];
  };
}

/** How tall a tick with no label stands from the top of the ruler, in px: a labelled one takes its whole height. */
const MINOR_HEIGHT = 4;

/** How strong a line of the grid is, a share of its ink: whole at a labelled time, half at one between them, a quarter at a square of paper. */
function gridAlpha({ fine, label }: RulerTick) {
  if (fine) {
    return 0.25;
  }
  return label === null ? 0.5 : 1;
}

/**
 * Rules `el` with the ticks of the window shown, on one canvas drawn again
 * whenever the window moves or the element is resized: the ruler's times and
 * the grid's lines fall at the same places, and a step of a zoom moves no
 * element. `ruled` says how a tick is drawn in a canvas so many px tall: as
 * tall as the element, or `tall` px stretched over it. Returns what empties it.
 */
function followTicks(
  el: HTMLElement,
  store: Store<WaveformState>,
  ticksOf: (state: WaveformState, width: number) => RulerTick[],
  ruled: (tick: RulerTick, height: number) => Omit<Ruled, "x">,
  tall?: number
) {
  const canvas = el.ownerDocument.createElement("canvas");
  canvas.style.height = "100%";
  canvas.style.left = "0";
  canvas.style.position = "absolute";
  canvas.style.top = "0";
  el.appendChild(canvas);
  const draw = rulerOn(canvas);
  let drawn = "";
  let inks: Inks | undefined;
  const size = sizeOf(el, () => paint());
  const paint = () => {
    const state = store.get();
    const [start, end] = shownOf(state);
    const box = size.get();
    const { width } = box;
    const height = tall ?? box.height;
    const { grid, ruler } = state.frameLook;
    const next = `${start} ${end} ${width} ${height} ${grid} ${ruler}`;
    // Nothing to draw on before it is laid out.
    if (next === drawn || !(width > 0 && height > 0)) {
      return;
    }
    drawn = next;
    canvas.style.width = `${width}px`;
    inks ??= inksOf(el);
    draw(
      ticksOf(state, width).map((tick) => ({
        ...ruled(tick, height),
        x: ((tick.value - start) / (end - start)) * width,
      })),
      { height, width },
      inks
    );
  };
  paint();
  const off = store.subscribe(paint);
  // Its look changes its inks once the attribute is on it, after the state.
  const offInks = watchInks(el, () => {
    inks = undefined;
    drawn = "";
    paint();
  }, ["data-grid"]);
  return () => {
    off();
    offInks();
    size.stop();
    canvas.remove();
  };
}

/** The level pointed at, and the channel it is read in. */
type Pointed = Pick<WaveformAim, "channel" | "frequency" | "level">;

/** The level the pointer aims at, as it is written beside its line. */
const aimedLevel = (state: WaveformState, level: number) =>
  formatLevel(level, state.levelUnit, state.levelUnit === "db" ? 1 : 3);

/** The frequency the pointer aims at, as it is written beside its line, with the loudness there once read under it in decibels, as the levels are written: `1.25k`, then `-32`. */
const aimedHz = (aim: WaveformAim | null) => {
  if (!aim || aim.frequency === null) {
    return "";
  }
  const hz = formatFrequency(aim.frequency);
  if (aim.decibels === null) {
    return hz;
  }
  return `${hz}\n${aim.decibels < SILENT_CELL ? "-∞" : Math.round(aim.decibels)}`;
};

/** Under this a cell of the spectrogram holds nothing. */
const SILENT_CELL = -140;

/** Puts a veil over each track that is not heard, whatever it is drawn in. */
function drawMuted(
  el: HTMLElement,
  rows: ReturnType<typeof laneRows>,
  state: WaveformState
) {
  for (const veil of el.querySelectorAll('[data-slot="waveform-muted"]')) {
    veil.remove();
  }
  for (const [index, name] of state.trackNames.entries()) {
    const row = rows[index];
    if (row && state.trackSettings[name]?.muted) {
      el.appendChild(
        markIn(el, "waveform-muted", {
          height: px(row[1]),
          insetInline: "0",
          pointerEvents: "none",
          top: px(row[0]),
        })
      );
    }
  }
}

/** Puts a strip over each gap between two channels, and behind each track's name, in `el`, in place of those before: nothing that runs through time is drawn there. */
function drawGaps(el: HTMLElement, rows: ReturnType<typeof laneRows>) {
  for (const gap of el.querySelectorAll('[data-slot="waveform-gap"]')) {
    gap.remove();
  }
  for (const [index, [top]] of rows.entries()) {
    const [above, length] = rows[index - 1] ?? [0, 0];
    if (top > above + length) {
      const gap = el.ownerDocument.createElement("span");
      gap.dataset.slot = "waveform-gap";
      gap.style.insetInline = "0";
      gap.style.pointerEvents = "none";
      gap.style.position = "absolute";
      gap.style.top = `${above + length}px`;
      gap.style.height = `${top - above - length}px`;
      el.appendChild(gap);
    }
  }
}

/** A mark a part draws for itself, placed in its surface. */
function markIn(el: HTMLElement, slot: string, style: Record<string, string>) {
  const mark = el.ownerDocument.createElement("span");
  mark.dataset.slot = slot;
  Object.assign(mark.style, { position: "absolute", ...style });
  return mark;
}

const px = (value: number) => `${value}px`;

/** What is past full scale in each row of a wave, when its levels show it. */
function oversOf(
  el: HTMLElement,
  rows: ReturnType<typeof laneRows>,
  levels: WaveformLevels
) {
  return rows.flatMap(([top, length]) => {
    const above = depthOf(levels, 1) * length;
    const below = depthOf(levels, -1) * length;
    return [
      { height: above, top },
      { height: length - below, top: top + below },
    ]
      .filter(({ height }) => height > 0)
      .map((place) =>
        markIn(el, "waveform-clipping-over", {
          height: px(place.height),
          insetInline: "0",
          top: px(place.top),
        })
      );
  });
}

/**
 * Draws where the sound clips in `el`: a line at the foot of its row along each
 * stretch, a cross where it goes past full scale, and a tint on what is past it
 * when the levels show it. Returns what empties it.
 */
function followClipping(el: HTMLElement, store: Store<WaveformState>) {
  let drawn: unknown[] = [];
  const size = sizeOf(el, () => paint());
  const stretches = (
    state: WaveformState,
    rows: ReturnType<typeof laneRows>
  ) => {
    const [start, end] = shownOf(state);
    const { width } = size.get();
    const across = (time: number) => ((time - start) / (end - start)) * width;
    const marks: HTMLElement[] = [];
    const taken = new Set<string>();
    const put = (slot: string, style: Record<string, string>) => {
      // Zoomed out, the stretches of a pixel are one mark.
      const key = `${slot} ${Object.values(style)}`;
      if (!taken.has(key)) {
        taken.add(key);
        marks.push(markIn(el, slot, style));
      }
    };
    for (const stretch of clippedRows(
      rowSamples(state),
      nyquistOf(state) * 2
    )) {
      const [from, to] = [across(stretch.range[0]), across(stretch.range[1])];
      // Channels in one lane are in its row.
      const [top, length] = rows[stretch.channel] ?? rows.at(-1) ?? [0, 0];
      if (to < 0 || from > width) {
        continue;
      }
      const left = Math.round(Math.max(from, 0));
      put("waveform-clipping-stretch", {
        left: px(left),
        top: px(top + length - 2),
        width: px(Math.max(Math.round(Math.min(to, width)) - left, 1)),
      });
      for (const [time, level] of [
        [stretch.over, 1],
        [stretch.under, -1],
      ] as const) {
        const depth = depthOf(state.levels, level);
        if (
          time !== null &&
          state.view === "wave" &&
          depth >= 0 &&
          depth <= 1
        ) {
          put("waveform-clipping-cross", {
            left: px(Math.round(across(time))),
            top: px(Math.round(top + depth * length)),
          });
        }
      }
    }
    return marks;
  };
  const paint = () => {
    const state = store.get();
    const { channels, clipping, edit, frameLook, levels, view } = state;
    const marked = frameLook.clipping === "marked" && clipping.length > 0;
    // With nothing to draw, nothing to measure.
    if (!marked) {
      if (drawn.length > 0) {
        drawn = [];
        el.replaceChildren();
      }
      return;
    }
    const { height, width } = size.get();
    const rows = rowsOf(state, height);
    const all = [
      ...[clipping, channels?.length, marked, edit, levels, view],
      ...[String(shownOf(state)), width, String(rows)],
    ];
    if (all.every((each, index) => each === drawn[index])) {
      return;
    }
    drawn = all;
    // An edit being made moves the sound: its marks come with its samples.
    el.replaceChildren(
      ...(marked && view === "wave" ? oversOf(el, rows, levels) : []),
      ...(marked && !edit ? stretches(state, rows) : [])
    );
  };
  paint();
  const off = store.subscribe(paint);
  return () => {
    off();
    size.stop();
    el.replaceChildren();
  };
}

/** The colour set of a track, for its parts to wear. */
function colorOf(state: WaveformState, name: string): Record<string, string> {
  const color = state.trackSettings[name]?.color;
  return color ? { "--waveform-track-color": color } : {};
}

/** Draws in `el` how much of the tracks is seen, and hides it while they fit. Returns what empties it. */
function followTrackScroll(el: HTMLElement, store: Store<WaveformState>) {
  const thumb = markIn(el, "waveform-track-scroll-thumb", {
    insetInline: "0",
  });
  el.appendChild(thumb);
  const surface = el.parentElement;
  const size = surface ? sizeOf(surface, () => paint()) : undefined;
  const paint = () => {
    const state = store.get();
    // With no tracks, nothing to measure.
    const height = state.tracks.length ? (size?.get().height ?? 0) : 0;
    const spare = state.tracks.length ? spareOf(height, layoutOf(state)) : 0;
    el.toggleAttribute("hidden", spare === 0);
    if (spare > 0) {
      const all = height + spare;
      thumb.style.height = `${(height / all) * 100}%`;
      thumb.style.top = `${(Math.min(state.trackScroll, spare) / all) * 100}%`;
    }
  };
  paint();
  const off = store.subscribe(paint);
  return () => {
    off();
    size?.stop();
    thumb.remove();
  };
}

/** Keeps a strip over each gap between two channels. Returns what empties `el`. */
function followGaps(el: HTMLElement, store: Store<WaveformState>) {
  let drawn = "";
  const size = sizeOf(el, () => paint());
  const paint = () => {
    const state = store.get();
    const rows = rowsOf(state, size.get().height);
    const muted = state.trackNames.filter(
      (name) => state.trackSettings[name]?.muted
    );
    const next = `${rows} ${muted}`;
    if (next !== drawn) {
      drawn = next;
      drawGaps(el, rows);
      drawMuted(el, rows, state);
    }
  };
  paint();
  const off = store.subscribe(paint);
  return () => {
    off();
    size.stop();
    el.replaceChildren();
  };
}

/**
 * Fills `el` with a row for each channel, and each row with a mark for each
 * level it shows, and one for the level aimed at: the ruler's and the lines
 * behind the sound fall at the same places. `labelled` writes them. The rows
 * stay while their marks change, as a drag holds one. Returns what empties it.
 */
function followLevels(
  el: HTMLElement,
  store: Store<WaveformState>,
  labelled: boolean
) {
  const make = (slot: string) => {
    const element = el.ownerDocument.createElement("span");
    element.dataset.slot = slot;
    element.style.position = "absolute";
    return element;
  };
  /** Puts a mark down its row, with its label when there are labels: at the top or the bottom of the row, it stays inside. */
  const placed = (
    mark: HTMLElement,
    depth: number,
    length: number,
    text: string
  ) => {
    mark.style.top = `${depth * 100}%`;
    if (labelled) {
      mark.textContent = text;
      if (depth * length < LEVEL_PIXELS) {
        mark.dataset.edge = "top";
      } else if ((1 - depth) * length < LEVEL_PIXELS) {
        mark.dataset.edge = "bottom";
      }
    }
    return mark;
  };
  const hzMark = (
    each: { depth: number; hz: number; label: string },
    length: number
  ) => {
    const mark = placed(make("waveform-level"), each.depth, length, each.label);
    mark.dataset.frequency = String(each.hz);
    return mark;
  };
  const levelsOf = (state: WaveformState, length: number, aimed: boolean) => {
    const { aim, levels, levelUnit } = state;
    const place = (slot: string, value: number, text: string) =>
      placed(make(slot), depthOf(levels, value), length, text);
    const ruled = labelled || state.frameLook.grid !== "none";
    const marks = (ruled ? levelMarks(levels, length, levelUnit) : []).map(
      (each) => {
        const mark = place("waveform-level", each.value, each.label);
        mark.toggleAttribute("data-full", each.full);
        mark.toggleAttribute("data-silence", each.value === 0);
        return mark;
      }
    );
    const level = aim?.level ?? null;
    if (level !== null && aimed) {
      marks.push(place("waveform-level-aim", level, aimedLevel(state, level)));
    }
    return marks;
  };
  const hzMarksOf = (state: WaveformState, length: number, aimed: boolean) => {
    const { aim, frequencies, frequencyScale } = state;
    const top = nyquistOf(state);
    const ruled = labelled || state.frameLook.grid !== "none";
    const marks = (
      ruled ? frequencyMarks(frequencies, frequencyScale, top, length) : []
    ).map((each) => hzMark(each, length));
    const hz = aim?.frequency ?? null;
    if (hz !== null && aimed) {
      const [low, high] = frequencies;
      const depth =
        (high - shareOfFrequency(frequencyScale, hz, top)) / (high - low);
      if (depth >= 0 && depth <= 1) {
        marks.push(
          placed(make("waveform-level-aim"), depth, length, aimedHz(aim))
        );
      }
    }
    return marks;
  };
  /** Each C of the keys a notes lane shows, named. */
  const noteMarksOf = (state: WaveformState, length: number, index: number) => {
    const keys = keysOf(notesOfRow(state, index));
    const ruled = labelled || state.frameLook.grid !== "none";
    const marks: HTMLElement[] = [];
    for (
      let midi = Math.ceil(keys[0] / 12) * 12;
      ruled && midi <= keys[1];
      midi += 12
    ) {
      const depth = keyY(midi, [0, 1], keys);
      const mark = placed(
        make("waveform-level"),
        depth,
        length,
        `C${midi / 12 - 1}`
      );
      mark.dataset.note = String(midi);
      marks.push(mark);
    }
    return marks;
  };
  const rowMarks = (state: WaveformState, length: number, index: number) => {
    const aimed = (state.aim?.channel ?? index) === index;
    if (state.view === "notes") {
      return noteMarksOf(state, length, index);
    }
    return state.view === "spectrogram"
      ? hzMarksOf(state, length, aimed)
      : levelsOf(state, length, aimed);
  };
  let rows: HTMLElement[] = [];
  let drawn = "";
  const size = sizeOf(el, () => paint());
  const paint = () => {
    const state = store.get();
    const { aim, levels, levelUnit } = state;
    const { height } = size.get();
    const places = rowsOf(state, height);
    const count = places.length;
    const edited = state.tracks.length ? editedOf(state) : null;
    const { channel, level } = aim ?? { channel: null, level: null };
    const { frequencies, frequencyScale, view } = state;
    const next = `${levels} ${levelUnit} ${height} ${places} ${edited} ${level} ${channel} ${view} ${frequencies} ${frequencyScale} ${aimedHz(aim)} ${state.frameLook.grid} ${view === "notes" ? places.map((_, index) => keysOf(notesOfRow(state, index))).join(" ") : ""}`;
    if (next === drawn) {
      return;
    }
    drawn = next;
    if (rows.length !== count) {
      for (const row of rows) {
        row.remove();
      }
      rows = Array.from({ length: count }, () => {
        const row = make("waveform-level-row");
        row.style.insetInline = "0";
        row.style.overflow = "hidden";
        el.appendChild(row);
        return row;
      });
    }
    if (labelled) {
      drawGaps(el, places);
    }
    for (const [index, row] of rows.entries()) {
      const [top, length] = places[index] ?? [0, height];
      row.toggleAttribute("data-edited", index === edited);
      row.style.top = `${top}px`;
      row.style.height = `${length}px`;
      row.replaceChildren(...rowMarks(state, length, index));
    }
  };
  paint();
  const off = store.subscribe(paint);
  return () => {
    off();
    size.stop();
    drawGaps(el, []);
    for (const row of rows) {
      row.remove();
    }
  };
}

/** The marker an event in the strip is on, with the edge of it. */
function markerAt(event: Event) {
  const target = event.target as Element | null;
  const tag = target?.closest<HTMLElement>("[data-marker]");
  const { edge } =
    target?.closest<HTMLElement>("[data-edge]")?.dataset ??
    ({} as DOMStringMap);
  return {
    edge: edge === "start" || edge === "end" ? edge : null,
    id: tag?.dataset.marker ?? null,
  } as const;
}

/** What draws the markers, from the state. */
const markersView = (state: WaveformState) => ({
  edited: state.tracks.length ? (state.track ?? null) : null,
  marker: state.marker,
  markerDraft: state.markerDraft,
  markers: state.markers,
  markerUnder: state.markerUnder,
  naming: state.naming,
  share: (time: number) => shareOf(state, time),
  window: String(shownOf(state)),
});

/** The time a pixel of `el` is of the window shown. */
const pixelOf = (state: WaveformState, el: Element) => {
  const [start, end] = shownOf(state);
  return (end - start) / Math.max(el.clientWidth, 1);
};

/**
 * Fills `el` with the ranges and carets beside the active one: a range has an
 * edge at each end to take it by. Returns what empties it.
 */
function followOthers(el: HTMLElement, store: Store<WaveformState>) {
  let drawn = "";
  const make = (slot: string) => {
    const element = el.ownerDocument.createElement("span");
    element.dataset.slot = slot;
    element.style.position = "absolute";
    return element;
  };
  const paint = () => {
    const state = store.get();
    const others = othersShown(state);
    const next = JSON.stringify([shownOf(state), others]);
    if (next === drawn) {
      return;
    }
    drawn = next;
    el.replaceChildren(
      ...others.map((other) => {
        const [start, end] = other;
        const mark = make("waveform-other");
        const left = shareOf(state, start);
        mark.style.left = `${left * 100}%`;
        if (isCaret(other)) {
          mark.dataset.caret = "";
          return mark;
        }
        mark.style.width = `${(shareOf(state, end) - left) * 100}%`;
        for (const edge of ["start", "end"]) {
          const handle = make("waveform-other-edge");
          handle.dataset.edge = edge;
          handle.dataset.spanEdge = edge;
          handle.dataset.time = String(start);
          handle.style.pointerEvents = "auto";
          handle.style.touchAction = "none";
          mark.appendChild(handle);
        }
        return mark;
      })
    );
  };
  paint();
  const off = store.subscribe(paint);
  return () => {
    off();
    el.replaceChildren();
  };
}

const SVG = "http://www.w3.org/2000/svg";

/** The ramps of an edit over `el`, `height` px high, each mirrored about silence as the sound is. */
function drawRamps(
  el: HTMLElement,
  state: WaveformState,
  edit: WaveformEdit,
  height: number
) {
  const [start, end] = shownOf(state);
  const rows = state.tracks.length
    ? [[0, height] as const]
    : rowsOf(state, height);
  return rows.map(([top, length]) => {
    const svg = el.ownerDocument.createElementNS(SVG, "svg");
    svg.dataset.slot = "waveform-ramp";
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("viewBox", "0 0 1 1");
    svg.style.position = "absolute";
    svg.style.left = "0";
    svg.style.top = `${top}px`;
    svg.style.width = "100%";
    svg.style.height = `${length}px`;
    for (const { gains, range } of rampsOf(edit, state.duration)) {
      for (const side of [1, -1]) {
        const path = el.ownerDocument.createElementNS(SVG, "path");
        const step = (range[1] - range[0]) / (gains.length - 1);
        path.setAttribute(
          "d",
          gains
            .map((gain, index) => {
              const x = (range[0] + index * step - start) / (end - start);
              const y = depthOf(state.levels, side * gain);
              return `${index ? "L" : "M"}${x.toFixed(5)} ${y.toFixed(4)}`;
            })
            .join("")
        );
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", "currentColor");
        path.setAttribute("vector-effect", "non-scaling-stroke");
        svg.appendChild(path);
      }
    }
    return svg;
  });
}

/** The time the words of an edit are written at: its handle's, or the middle of what its level changes. `null` with nothing to write. */
function labelledAt(
  state: WaveformState,
  handle: WaveformEditHandle | "cue" | "length" | "pitch" | null
) {
  if (handle === "cue") {
    return cueShown(state);
  }
  const held = selectionShown(state);
  if (handle === "length" || handle === "pitch") {
    return held?.[1] ?? null;
  }
  if (!(handle && held && state.editable)) {
    return null;
  }
  return handle === "gain" ? (held[0] + held[1]) / 2 : editAt(state, handle);
}

/** Places `label` clear of its edge's line, at `share` of a surface `width` px wide: after it, or before it with no room left in the window. */
function placeClear(label: HTMLElement, share: number, width: number) {
  const edge = share * width;
  const after = edge + LABEL_GAP;
  const left =
    after + label.offsetWidth > width
      ? edge - LABEL_GAP - label.offsetWidth
      : after;
  label.style.left = `${Math.max(left, LABEL_GAP)}px`;
}

/**
 * Writes in `el` what the handle of an edit does while the pointer or the
 * focus is on it, and draws the edit being made from it, with its words.
 * Returns what empties it.
 */
function followEdit(
  el: HTMLElement,
  store: Store<WaveformState>,
  describe: () => DescribeEdit | undefined
) {
  let drawn: unknown[] = [];
  // Its label is placed in pixels: placed again with the surface.
  const size = sizeOf(el, () => paint());
  const clear = () => {
    if (drawn.length > 0) {
      drawn = [];
      el.replaceChildren();
    }
  };
  const paint = () => {
    const state = store.get();
    const { cue, duration, edit, editing } = state;
    const { fadeCurve, levels, moving, pointed } = state;
    const handle = editing === "gain-line" ? null : (editing ?? pointed);
    // With nothing to label, nothing to measure.
    if (!handle) {
      clear();
      return;
    }
    const held = selectionShown(state);
    const next = [duration, edit, editing, fadeCurve, levels, moving, handle];
    const { height, width } = size.get();
    const window = [...shownOf(state), ...(held ?? []), height];
    const all = [...next, cue, ...window];
    if (
      all.length === drawn.length &&
      all.every((each, index) => each === drawn[index])
    ) {
      return;
    }
    drawn = all;
    const at = labelledAt(state, handle);
    if (at === null) {
      el.replaceChildren();
      return;
    }
    const label = el.ownerDocument.createElement("span");
    label.dataset.slot = "waveform-edit-label";
    label.dataset.handle = handle;
    label.style.position = "absolute";
    const share = shareOf(state, at);
    label.style.left = `${share * 100}%`;
    label.textContent = handleText(state, handle, describe());
    el.replaceChildren(
      ...(editing && edit && state.view === "wave"
        ? drawRamps(el, state, edit, height)
        : []),
      label
    );
    if (handle === "move" || handle === "cue" || handle === "length") {
      placeClear(label, share, width);
    }
  };
  paint();
  const off = store.subscribe(paint);
  return () => {
    off();
    size.stop();
    el.replaceChildren();
  };
}

/** How each of a guide's paths is drawn: a style can say otherwise. */
const GUIDE_PATHS: Record<GuideKind, Record<string, string>> = {
  bar: { fill: "currentColor" },
  before: { fill: "none", stroke: "currentColor", "stroke-dasharray": "4 3" },
  faint: { fill: "none", stroke: "currentColor", "stroke-opacity": "0.4" },
  line: { fill: "none", stroke: "currentColor" },
  veil: { fill: "currentColor", "fill-opacity": "0.25" },
};

/** The rows a guide is over: its track's, the one edited, or all of them. */
function guidedRows(state: WaveformState, { every, track }: WaveformGuide) {
  const rows = [...new Array(rowCount(state)).keys()];
  if (every || !state.tracks.length) {
    return rows;
  }
  return [
    track === undefined
      ? editedOf(state)
      : state.tracks.findIndex(({ name }) => name === track),
  ];
}

/** Draws the guides in `el`, each in its rows, its words once. Returns what empties it. */
function followGuides(el: HTMLElement, store: Store<WaveformState>) {
  const page = el.ownerDocument;
  const pathsIn = (
    [top, height]: readonly [number, number],
    { paths }: GuideMarks
  ) => {
    const svg = page.createElementNS(SVG, "svg");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("viewBox", "0 0 1 1");
    Object.assign(svg.style, {
      height: `${height}px`,
      left: "0",
      position: "absolute",
      top: `${top}px`,
      width: "100%",
    });
    for (const { d, kind } of paths) {
      const path = page.createElementNS(SVG, "path");
      path.dataset.kind = kind;
      path.setAttribute("d", d);
      path.setAttribute("vector-effect", "non-scaling-stroke");
      for (const [name, value] of Object.entries(GUIDE_PATHS[kind])) {
        path.setAttribute(name, value);
      }
      svg.appendChild(path);
    }
    return svg;
  };
  /** Words by their place, kept inside the window and their row. */
  const write = (
    into: HTMLElement,
    [top, height]: readonly [number, number],
    { side, text, x, y }: GuideMarks["tags"][number]
  ) => {
    const tag = page.createElement("span");
    tag.dataset.slot = "waveform-guide-label";
    tag.style.position = "absolute";
    // Over every guide's lines.
    tag.style.zIndex = "1";
    tag.textContent = text;
    into.appendChild(tag);
    const { offsetHeight: tall, offsetWidth: wide } = tag;
    const { width } = surface.get();
    const at = x * width;
    const left = side === "after" ? at + LABEL_GAP : at - LABEL_GAP - wide;
    const most = width - wide - LABEL_GAP;
    tag.style.left = `${Math.max(Math.min(left, most), LABEL_GAP)}px`;
    const over = Math.min(Math.max(y * height - tall / 2, 0), height - tall);
    tag.style.top = `${top + over}px`;
  };
  const draw = (
    state: WaveformState,
    rows: ReturnType<typeof rowsOf>,
    guide: WaveformGuide
  ) => {
    const group = page.createElement("div");
    group.dataset.slot = "waveform-guide";
    group.dataset.type = guide.type;
    group.toggleAttribute("data-quiet", guide.quiet === true);
    el.appendChild(group);
    const [low, high] = state.frequencies;
    const top = nyquistOf(state);
    for (const [index, row] of guidedRows(state, guide).entries()) {
      const place = rows[row];
      if (!place || place[1] <= 0) {
        continue;
      }
      const marks = marksOf(guide, {
        across: (time) => shareOf(state, time),
        deep: (hz) =>
          (high - shareOfFrequency(state.frequencyScale, hz, top)) /
          (high - low),
        down: (level) => depthOf(state.levels, level),
        height: place[1],
        spectral: state.view === "spectrogram",
      });
      group.appendChild(pathsIn(place, marks));
      for (const tag of index ? [] : marks.tags) {
        write(group, place, tag);
      }
    }
  };
  let drawn: unknown[] = [];
  // Their words are placed in pixels: they are placed again with the surface.
  const surface = sizeOf(el, () => paint());
  const paint = () => {
    const state = store.get();
    const { channels, duration, frequencies, frequencyScale } = state;
    const { guides, levels, track, tracks, view } = state;
    // With nothing to draw, nothing to measure.
    if (guides.length === 0) {
      if (drawn.length > 0) {
        drawn = [];
        el.replaceChildren();
      }
      return;
    }
    const { height, width } = surface.get();
    const size = [width, String(rowsOf(state, height))];
    const next = [
      ...[channels, duration, frequencies, frequencyScale, guides, levels],
      ...[track, tracks, view, ...shownOf(state), ...size],
    ];
    if (
      next.length === drawn.length &&
      next.every((each, index) => each === drawn[index])
    ) {
      return;
    }
    drawn = next;
    el.replaceChildren();
    const rows = rowsOf(state, height);
    for (const guide of guides) {
      draw(state, rows, guide);
    }
  };
  paint();
  const off = store.subscribe(paint);
  return () => {
    off();
    surface.stop();
    el.replaceChildren();
  };
}

/** Draws the gain line in `el`, over each channel or in the track edited, with its points, and the gain of the one under the pointer or the keys. Returns what empties it. */
function followGainLine(el: HTMLElement, store: Store<WaveformState>) {
  const { ownerDocument: page } = el;
  const place = (name: string, left: string, top: number) => {
    const mark = page.createElement("span");
    mark.dataset.slot = name;
    mark.style.position = "absolute";
    mark.style.left = left;
    mark.style.top = `${top}px`;
    return mark;
  };
  const pathOf = (points: readonly WaveformGainPoint[], state: WaveformState) =>
    [
      [0, points[0]?.[1] ?? 0] as const,
      ...points,
      [state.duration, points.at(-1)?.[1] ?? 0] as const,
    ].map(
      ([time, db]) =>
        [shareOf(state, time), (db - LINE_LEAST) / LINE_SPAN / 2] as const
    );
  const rowOf = (
    state: WaveformState,
    points: readonly WaveformGainPoint[],
    [top, length]: readonly [number, number]
  ) => {
    const svg = page.createElementNS(SVG, "svg");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("viewBox", "0 0 1 1");
    svg.style.position = "absolute";
    svg.style.left = "0";
    svg.style.top = `${top}px`;
    svg.style.width = "100%";
    svg.style.height = `${length}px`;
    const line = pathOf(points, state);
    for (const side of [1, -1]) {
      const path = page.createElementNS(SVG, "path");
      path.setAttribute(
        "d",
        line
          .map(
            ([x, y], index) =>
              `${index ? "L" : "M"}${x.toFixed(5)} ${(0.5 - side * y).toFixed(4)}`
          )
          .join("")
      );
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", "currentColor");
      path.setAttribute("vector-effect", "non-scaling-stroke");
      path.toggleAttribute("data-mirrored", side < 0);
      svg.appendChild(path);
    }
    const marks = points.flatMap(([time, db], index) => {
      const share = shareOf(state, time);
      if (share < 0 || share > 1) {
        return [];
      }
      const y = top + (0.5 - (db - LINE_LEAST) / LINE_SPAN / 2) * length;
      const left = `${share * 100}%`;
      const mark = place("waveform-gain-point", left, y);
      if (index !== state.gainPoint) {
        return [mark];
      }
      mark.dataset.active = "";
      const label = place("waveform-gain-label", left, y);
      label.textContent = formatGain(db);
      // Inside the row, and the window.
      label.toggleAttribute("data-under", y - top < LABEL_ROOM);
      label.toggleAttribute(
        "data-before",
        (1 - share) * surface.get().width < LABEL_PIXELS
      );
      return [mark, label];
    });
    return [svg, ...marks];
  };
  let drawn: unknown[] = [];
  // The points are placed in pixels: they are placed again with the surface.
  const surface = sizeOf(el, () => paint());
  const paint = () => {
    const state = store.get();
    const points = lineShown(state);
    const { duration, gainPoint } = state;
    // With nothing to draw, nothing to measure.
    if (!points) {
      if (drawn.length > 0) {
        drawn = [];
        el.replaceChildren();
      }
      return;
    }
    const { height, width } = surface.get();
    const size = [width, String(rowsOf(state, height))];
    const next = [points, duration, gainPoint, ...shownOf(state), ...size];
    if (
      next.length === drawn.length &&
      next.every((each, index) => each === drawn[index])
    ) {
      return;
    }
    drawn = next;
    const rows = state.tracks.length
      ? [[0, height] as const]
      : rowsOf(state, height);
    el.replaceChildren(
      ...(points ? rows.flatMap((row) => rowOf(state, points, row)) : [])
    );
  };
  paint();
  const off = store.subscribe(paint);
  return () => {
    off();
    surface.stop();
    el.replaceChildren();
  };
}

const LEVEL_ROW = '[data-slot="waveform-level-row"]';

/** The row of the level ruler an event is over. */
const levelRowOf = (event: Event) =>
  (event.target as Element | null)?.closest<HTMLElement>(LEVEL_ROW) ?? null;

const TOGGLE_WORDS = { lock: "Lock", mute: "Mute", solo: "Solo" };

/** The parts over a track that take their own presses. */
const TRACK_PARTS = ["foot", "head", "lock", "mute", "scrollbar", "solo"]
  .map((part) => `[data-slot="waveform-track-${part}"]`)
  .join(", ");

/** Whether an event is a track's name's, or a part's beside it: the surface leaves it alone. React hears it there too, whatever the name stopped. */
const onTrackHead = (event: Event) =>
  Boolean((event.target as Element | null)?.closest(TRACK_PARTS));

/** The pixels between an edge and the words beside it. */
const LABEL_GAP = 6;

/** Half the height of a level's label. */
const LEVEL_PIXELS = 7;

/** Closer than this to the top of its row, a point's gain is written under it. */
const LABEL_ROOM = 24;

/** Fewer pixels than this, and a time is written beside its line, or on its other side, not over it. */
const LABEL_PIXELS = 64;

/** Fills `el` with a line at each cue while the pointer aims, one a pixel at most. Returns what empties it. */
function followCues(el: HTMLElement, store: Store<WaveformState>) {
  let drawn = "";
  const paint = () => {
    const state = store.get();
    const cues = state.aim?.cues ?? [];
    // With no cue, nothing to measure.
    if (!cues.length) {
      if (drawn) {
        drawn = "";
        el.replaceChildren();
      }
      return;
    }
    const [start, end] = shownOf(state);
    const pixel = pixelOf(state, el);
    const next = `${start} ${end} ${pixel} ${cues}`;
    if (next === drawn) {
      return;
    }
    drawn = next;
    const lines = new Map(
      cues.map((cue) => [Math.round((cue - start) / pixel), cue])
    );
    el.replaceChildren(
      ...[...lines.values()].map((cue) => {
        const line = el.ownerDocument.createElement("span");
        line.dataset.slot = "waveform-cue";
        line.style.position = "absolute";
        line.style.left = `${shareOf(state, cue) * 100}%`;
        return line;
      })
    );
  };
  paint();
  const off = store.subscribe(paint);
  return () => {
    off();
    el.replaceChildren();
  };
}

/** The box shown: the one being drawn, else the selection with its band; `null` with none, and in the wave. */
function boxOf(state: WaveformState) {
  if (state.view !== "spectrogram") {
    return null;
  }
  if (state.boxing) {
    return state.boxing;
  }
  const range = selectionOf(state);
  return range && state.band ? { band: state.band, range } : null;
}

/** Every box shown, the active one last. */
function boxesOf(state: WaveformState): readonly WaveformBox[] {
  const box = boxOf(state);
  if (!box) {
    return [];
  }
  const beside = state.boxing?.beside ?? state.boxes.slice(0, -1);
  return [...beside, { band: box.band, range: box.range }];
}

/** The band in words: `1k to 4k Hz`. */
const describeBand = (band: WaveformBand | null) =>
  band ? bandText(band) : "No band";

/** How far down its row a frequency is, from 0 to 1. */
function bandDepth(state: WaveformState, hz: number) {
  const [low, high] = state.frequencies;
  const share = shareOfFrequency(state.frequencyScale, hz, nyquistOf(state));
  return clampFinite((high - share) / (high - low), 0, 1);
}

/** Where the top of the box is in the selection, which is over every channel or in its track. */
function boxTop(state: WaveformState) {
  const box = boxOf(state);
  if (!box) {
    return;
  }
  const rows = state.tracks.length ? 1 : rowCount(state);
  const depth = bandDepth(state, box.band[1]);
  return `calc((100% - ${(rows - 1) * ROW_GAP}px) * ${depth / rows})`;
}

/** Draws in `el` the boxes shown, each a rectangle in each row it is in: the track edited's, or every channel's. Returns what empties it. */
function followBox(el: HTMLElement, store: Store<WaveformState>) {
  let drawn = "";
  const size = sizeOf(el, () => paint());
  const paint = () => {
    const state = store.get();
    const boxes = boxesOf(state);
    // With nothing to draw, nothing to measure.
    if (boxes.length === 0) {
      if (drawn) {
        drawn = "";
        el.replaceChildren();
      }
      return;
    }
    const { height } = size.get();
    const rows = rowsOf(state, height);
    const next = `${rows} ${JSON.stringify(boxes)} ${height} ${shownOf(state)} ${state.frequencies} ${state.frequencyScale} ${editedOf(state)}`;
    if (next === drawn) {
      return;
    }
    drawn = next;
    const [from, to] = shownOf(state);
    const depth = (hz: number) => bandDepth(state, hz);
    const span = Math.max(to - from, Number.EPSILON);
    const shown = state.tracks.length ? [rows[editedOf(state)]] : rows;
    el.replaceChildren(
      ...shown.flatMap((row) =>
        boxes.map((box, index) => {
          const [rowTop, rowHeight] = row ?? [0, 0];
          const rect = el.ownerDocument.createElement("span");
          rect.dataset.slot = "waveform-box-rect";
          if (index < boxes.length - 1) {
            rect.dataset.beside = "";
          }
          Object.assign(rect.style, {
            height: `${(depth(box.band[0]) - depth(box.band[1])) * rowHeight}px`,
            left: `${((box.range[0] - from) / span) * 100}%`,
            position: "absolute",
            top: `${rowTop + depth(box.band[1]) * rowHeight}px`,
            width: `${((box.range[1] - box.range[0]) / span) * 100}%`,
          });
          return rect;
        })
      )
    );
  };
  paint();
  const off = store.subscribe(paint);
  return () => {
    off();
    size.stop();
    el.replaceChildren();
  };
}

/** Draws in `el` the cue moved, or the one the keys are on, and the cues it stays between. Returns what empties it. */
function followCue(el: HTMLElement, store: Store<WaveformState>) {
  let drawn = "";
  const paint = () => {
    const state = store.get();
    const at = cueShown(state);
    const { cue, edit, editing } = state;
    const pins = editing === "cue" && edit?.type === "warp" ? edit.pins : [];
    const next = `${at} ${cue} ${pins} ${shownOf(state)}`;
    if (next === drawn) {
      return;
    }
    drawn = next;
    const lineAt = (time: number, pinned: boolean) => {
      const line = el.ownerDocument.createElement("span");
      line.dataset.slot = "waveform-warp-line";
      line.toggleAttribute("data-pinned", pinned);
      line.style.position = "absolute";
      line.style.left = `${shareOf(state, time) * 100}%`;
      return line;
    };
    el.replaceChildren(
      ...pins.map((pin) => lineAt(pin, true)),
      ...(at === null ? [] : [lineAt(at, false)])
    );
  };
  paint();
  const off = store.subscribe(paint);
  return () => {
    off();
    el.replaceChildren();
  };
}

/**
 * Draws in `el` what lies between the time aimed at and the selection or the
 * caret: a line for each stretch, with its length written on it, or beside it
 * where it is too short. Follows a caret that plays. Returns what empties it.
 */
function followDistances(
  el: HTMLElement,
  store: Store<WaveformState>,
  position: Store<number>,
  format: () => TimeFormat | undefined
) {
  const paint = () => {
    const state = store.get();
    const { aim } = state;
    if (!aim?.distances.length) {
      if (el.firstChild) {
        el.replaceChildren();
      }
      return;
    }
    const [start, end] = shownOf(state);
    const pixel = pixelOf(state, el);
    const stretches = measured(aim.time, measuredFrom(state));
    el.replaceChildren(
      ...stretches.map(([from, to], index) => {
        // Only what is in view is drawn; the length is the whole one.
        const [left, right] = [clamp(from, start, end), clamp(to, start, end)];
        const line = el.ownerDocument.createElement("span");
        line.dataset.slot = "waveform-distance";
        line.style.position = "absolute";
        line.style.left = `${shareOf(state, left) * 100}%`;
        line.style.width = `${((right - left) / (end - start)) * 100}%`;
        if ((right - left) / pixel < LABEL_PIXELS) {
          const before =
            stretches.length > 1
              ? index === 0
              : (end - right) / pixel < LABEL_PIXELS;
          line.dataset.beside = before ? "start" : "end";
        }
        const label = el.ownerDocument.createElement("span");
        label.textContent = (format() ?? formatTime)(to - from, pixel);
        line.appendChild(label);
        return line;
      })
    );
  };
  paint();
  const offs = [store.subscribe(paint), position.subscribe(paint)];
  return () => {
    for (const off of offs) {
      off();
    }
    el.replaceChildren();
  };
}

/** One pointer gesture on the waveform: a seek, or a Shift + drag selection. */
interface SeekGesture {
  /** Where a selection began. */
  anchor: number;
  /** Whether it moved the position, or selected a stretch, at least once; if so its end commits. */
  changed: boolean;
  kind: "seek" | "select";
  /** Whether the pointer moved after the press: the commit reason is "drag", else "press". */
  moved: boolean;
  /** The stretch selected so far. */
  selected: readonly [number, number] | null;
}

/** One drag of a region or of one of its edges. */
interface RegionGesture {
  changed: boolean;
  edge: WaveformRegionEdge;
  /** The region when the pointer went down: the drag is measured from it. */
  origin: WaveformRegionValue;
  startX: number;
  /** The last region the drag applied, which its end commits. */
  value: WaveformRegionValue | null;
}

/** What the waveform keeps of one region. */
interface RegionState {
  dragging: boolean;
  gestures: ReturnType<typeof createGestures<RegionGesture>>;
  /** The region as the gesture under way left it: a controlled region that lags behind must not pull it back mid-drag. */
  latest: WaveformRegionValue | null;
  /** The props of the region part's newest render. */
  props: RegionProps;
  snapshot: RegionView | null;
  /** Held by the region, unless its `value` is given. */
  uncontrolled: WaveformRegionValue | undefined;
}

/** A region's state, and the handle its parts read it through. */
interface RegionRecord extends RegionState {
  handle: RegionHandle;
  /** The stretch held, whatever a drag shows. */
  held: () => WaveformRegionValue;
  /** Moves the whole region at once, as an agent does. */
  moveTo: (next: WaveformRegionValue, event: Event) => void;
}

export const waveform: WaveformPrimitive = definePrimitive({
  agent: {
    actions: [
      "setValue",
      "setSelection",
      "setSelections",
      "addSelection",
      "addCaret",
      "addNext",
      "extendSelection",
      "clearSelection",
      "fade",
      "crossfade",
      "gain",
      "move",
      "selectAcross",
      "pitch",
      "insertAudio",
      "setGainLine",
      "putGainPoint",
      "removeGainPoint",
      "addCue",
      "removeCue",
      "moveCue",
      "insertSilence",
      "resize",
      "setLengthMode",
      "setFadeCurve",
      "selectFragment",
      "selectPhrase",
      "aim",
      "clearAim",
      "setRange",
      "showAll",
      "setTrack",
      "setLevels",
      "showAllLevels",
      "setView",
      "setFrequencyScale",
      "setSpectrogramLook",
      "setWaveLook",
      "setFrameLook",
      "setGuides",
      "addMarker",
      "updateMarker",
      "updateTrack",
      "soloTrack",
      "scrollTracks",
      "removeMarker",
      "selectMarker",
      "setMarkers",
      "setFrequencies",
      "selectBox",
      "setBand",
      "addBox",
      "setBoxes",
      "clearBand",
      "removeBand",
      "removeSelection",
      "copySelection",
      "cutSelection",
      "paste",
      "cropSelection",
      "repairBand",
      "setRegion",
    ],
  },
  api: (context) => {
    const { commit, report, setAtOnce, state } = createReporter(
      context,
      positionOf,
      Object.is
    );
    const changeKey = createChange(context);
    const set = (next: Partial<WaveformState>) => context.store.set(next);
    const options = () => context.options() as WaveformPrimitiveOptions;
    const gestures = createGestures<SeekGesture>(context);
    const hover = createStore<number | null>(null);
    const position = createStore(shareOf(state(), positionOf(state())));
    const inert = () =>
      state().disabled || state().loading || state().recording !== null;
    const lockedNow = (name: string | null) =>
      name !== null && Boolean(state().trackSettings[name]?.locked);

    // ---- the window shown

    const surfaces = () =>
      context.element("control") ?? context.element("root") ?? null;
    const surfaceWidth = () => surfaces()?.getBoundingClientRect().width ?? 0;
    const mostZoom = () => {
      const samples = Math.max(
        0,
        ...(state().channels ?? []).map(({ length }) => length)
      );
      const width = surfaceWidth();
      return samples && width
        ? Math.max(1, (samples * SAMPLE_PIXELS) / width)
        : MOST_ZOOM;
    };
    const showWindow = (
      next: WaveformWindow,
      reason: string,
      event?: Event
    ) => {
      const [start, end] = shownOf(state());
      if (next[0] === start && next[1] === end) {
        return false;
      }
      return changeKey("range", next, detailsOf(reason, event));
    };
    // ui-sdk's viewport does the gestures; this waveform keeps what it asks for inside the audio, on one axis.
    const viewport = createViewport(context, {
      key: "viewport",
      maxZoom: mostZoom,
      message: (zoom) => `Zoom ${Math.round(zoom * 100)}%`,
      minZoom: () => 1,
      set: (next, { event, reason }) => {
        const { duration } = state();
        const width = surfaceWidth();
        const wanted = windowOf(next, duration, width);
        const moved = showWindow(wanted, reason, event);
        set({ viewport: viewportOf(shownOf(state()), duration, width) });
        return moved;
      },
      surface: surfaces,
    });
    /** Tells the viewport where the window is, which an app may have moved since. */
    const syncViewport = () =>
      set({
        viewport: viewportOf(
          shownOf(state()),
          state().duration,
          surfaceWidth()
        ),
      });
    const scrollTo = (start: number, reason: string, event?: Event) => {
      const [from, to] = shownOf(state());
      return showWindow(
        windowAt(start, to - from, state().duration),
        reason,
        event
      );
    };
    // A take being recorded is followed, its head a tenth short of the window's end.
    let followed: number | null = null;
    context.onDestroy(
      context.store.subscribe(() => {
        const end = state().take?.end ?? null;
        if (end === null || end === followed) {
          followed = end;
          return;
        }
        followed = end;
        const [from, to] = shownOf(state());
        const span = to - from;
        if (end > from + span * 0.9 || end < from) {
          scrollTo(end - span * 0.9, "recording");
        }
      })
    );
    // The picture an agent reads, drawn again a little after the window or the sound stops changing.
    let pictured: unknown[] = [];
    let picturing: ReturnType<typeof setTimeout> | undefined;
    context.onDestroy(() => clearTimeout(picturing));
    context.onDestroy(
      context.store.subscribe(() => {
        const now = state();
        const next = [
          now.channels,
          ...shownOf(now),
          now.view,
          now.notes,
          now.tracks,
        ];
        if (next.every((each, index) => each === pictured[index])) {
          return;
        }
        pictured = next;
        clearTimeout(picturing);
        picturing = setTimeout(() => {
          context.store.set({ picture: pictureNow(state()) });
        }, PICTURE_PAUSE);
      })
    );
    // ---- the levels shown, or the frequencies in a spectrogram

    /** Whether the vertical axis is the frequencies. */
    const spectral = () => state().view === "spectrogram";
    /** What the vertical axis shows: the levels, or the shares of the frequencies. */
    const verticalShown = () =>
      spectral() ? state().frequencies : state().levels;
    const showLevels = (
      next: WaveformLevels,
      reason: string,
      event?: Event
    ) => {
      const [low, high] = verticalShown();
      if (next[0] === low && next[1] === high) {
        return false;
      }
      return spectral()
        ? changeKey("frequencies", next, detailsOf(reason, event))
        : changeKey("levels", next, detailsOf(reason, event));
    };
    /** `span` of the vertical axis around `middle`, kept to what it can show. */
    const verticalAround = (middle: number, span: number) =>
      spectral() ? frequenciesAround(middle, span) : levelsAround(middle, span);
    /** The row a gesture on the levels is over, which they are measured on. */
    let levelRow: HTMLElement | null = null;
    const rowHeight = () => levelRow?.getBoundingClientRect().height ?? 0;
    const syncLevels = () =>
      set({
        levelView: spectral()
          ? frequencyViewport(state().frequencies, rowHeight())
          : levelViewport(state().levels, rowHeight()),
      });
    // The same viewport on the other axis.
    const levelViews = createViewport(context, {
      key: "levelView",
      maxZoom: () => (spectral() ? MOST_FREQUENCY_ZOOM : MOST_LEVEL_ZOOM),
      message: (zoom) =>
        `${spectral() ? "Frequencies" : "Levels"} ${Math.round(zoom * 100)}%`,
      minZoom: () => (spectral() ? 1 : LEAST_LEVEL_ZOOM),
      set: (next, { event, reason }) => {
        const moved = showLevels(
          spectral()
            ? frequenciesIn(next, rowHeight(), state().frequencies)
            : levelsIn(next, rowHeight(), state().levels),
          reason,
          event
        );
        syncLevels();
        return moved;
      },
      surface: () => levelRow,
    });
    const scrollLevelsTo = (middle: number, reason: string, event?: Event) => {
      const [low, high] = verticalShown();
      return showLevels(verticalAround(middle, high - low), reason, event);
    };
    const showAllLevels = (reason = "imperative", event?: Event) => {
      need("zoomable");
      return showLevels(
        spectral() ? FULL_FREQUENCIES : shownLevels(undefined),
        reason,
        event
      );
    };
    /** Scrolls the levels by `pixels` of a row `height` px high. */
    const scrollLevels = (pixels: number, height: number, event: Event) => {
      const [low, high] = verticalShown();
      return scrollLevelsTo(
        (low + high) / 2 - (pixels / Math.max(height, 1)) * (high - low),
        "wheel",
        event
      );
    };
    /** Whether the vertical axis shows less than all of it, so there is more above and below. */
    const verticalZoomed = () => {
      const [low, high] = verticalShown();
      return high - low < (spectral() ? 1 : FULL_SPAN);
    };
    const scrolls = createGestures<null>(context);
    const sums = createGestures<true>(context);

    // ---- the selection

    const setCaret = (time: number, event?: Event) =>
      setAtOnce(clampFinite(time, 0, state().duration), "press", event);

    /** Whether the selection is being changed here, so what is held is between two states. */
    let choosing = false;
    /**
     * Makes `active`, a range or a caret, the active one with `others` beside
     * it, what it meets going into it. Gives what it became, or `null` when an
     * app refused.
     */
    // ---- a box: the selection's time range with a band of frequencies

    const setBandTo = (
      band: WaveformBand | null,
      reason: string,
      event?: Event
    ) => {
      const before = state().band;
      if (
        band === before ||
        (band && before && band[0] === before[0] && band[1] === before[1])
      ) {
        return false;
      }
      const changed = changeKey("band", band, detailsOf(reason, event));
      tellBoxes(reason, event);
      return changed;
    };
    /** The boxes an app was last told of. */
    let told = state().boxes;
    /** Whether several keys are being changed for one change of the boxes. */
    let boxed = false;
    const tellBoxes = (reason: string, event?: Event) => {
      const { boxes } = state();
      if (!(boxed || sameBoxes(boxes, told))) {
        told = boxes;
        dispatch(context, "onBoxesChange", boxes, detailsOf(reason, event));
      }
    };
    // The active box is the selection with the band, whoever changes them.
    const holdBoxes = () => {
      const { band, boxes, selection } = state();
      const active = selection && band ? { band, range: selection } : null;
      const next = withActive(boxes, active);
      if (!(boxed || sameBoxes(next, boxes))) {
        set({ boxes: next });
      }
    };
    holdBoxes();
    told = state().boxes;
    context.store.subscribe(holdBoxes);
    /** Selects `boxes`, the last one active, in place of what is. */
    const chooseBoxes = (
      boxes: readonly WaveformBox[],
      reason: string,
      event?: Event
    ) => {
      const active = boxes.at(-1);
      const { boxes: before } = state();
      if (sameBoxes(boxes, before)) {
        return false;
      }
      boxed = true;
      try {
        const range: Stretch = active?.range ?? [
          positionOf(state()),
          positionOf(state()),
        ];
        if (!choose(range, [], reason, event)) {
          return false;
        }
        if (active) {
          setCaret(active.range[0], event);
        }
        setBandTo(active?.band ?? null, reason, event);
        set({ boxes });
      } finally {
        boxed = false;
      }
      holdBoxes();
      tellBoxes(reason, event);
      return true;
    };
    const choose = (
      active: Stretch,
      others: readonly Stretch[],
      reason: string,
      event?: Event
    ): Stretch | null => {
      const { duration, selection: before, selections: listBefore } = state();
      const next = selectionsState(joined(others, active), duration);
      const became = next.selections.at(-1) ?? active;
      const moved = !sameStretch(before, next.selection);
      const listed = String(listBefore) !== String(next.selections);
      if (!(moved || listed)) {
        return became;
      }
      const details = detailsOf(reason, event);
      choosing = true;
      try {
        if (listed && !changeKey("selections", next.selections, details)) {
          return null;
        }
        if (moved && !changeKey("selection", next.selection, details)) {
          set({ selections: listBefore });
          return null;
        }
        // What the state kept: an app that holds the selection keeps its own.
        set(
          selectionAsked(options()) ??
            selectionState(state().selection, duration)
        );
      } finally {
        choosing = false;
      }
      look();
      if (moved) {
        dispatch(context, "onSelectionCommitted", next.selection, details);
        if (reason === "resize" || reason === "keyboard") {
          markerKit.reshape(before, next.selection, reason, event);
        }
      }
      // A caret holds no band, and is in the edited track alone.
      if (!next.selection) {
        setBandTo(null, reason, event);
        setAcross(null);
      }
      tellBoxes(reason, event);
      return became;
    };
    /** The active range, or the caret. */
    const activeOf = (): Stretch => measuredFrom(state());
    /** Selects one stretch alone, or none. */
    const select = (
      range: Stretch | null,
      reason = "imperative",
      event?: Event
    ) => {
      const caret = positionOf(state());
      const active: Stretch = range === null ? [caret, caret] : range;
      return choose(active, [], reason, event) !== null;
    };
    /** The same, with the caret put at its start. */
    const chooseAtStart = (
      range: Stretch,
      others: readonly Stretch[],
      reason: string,
      event?: Event
    ) => {
      const became = choose(range, others, reason, event);
      if (became) {
        setAtOnce(became[0], "press", event);
      }
      return became;
    };
    /** The caret went to `time`: it is the active one still, with the others beside it. */
    const keepCaret = (time: number, event?: Event) => {
      if (state().selections.length > 0 && !state().selection) {
        choose([time, time], othersOf(state()), "press", event);
      }
    };
    const inAll = () => {
      const length = Math.max(state().selections.length, state().boxes.length);
      return length > 1 ? `, ${length} in all` : "";
    };
    const spans = createSpans<WaveformState, Span>(context, {
      axis: "x",
      create: (span) => {
        if (!state().selectable || inert()) {
          return null;
        }
        // A range drawn anew is of time alone.
        setBandTo(null, "drag");
        return { ...span, id: "selection-drawn" };
      },
      createAutoScroll: false,
      disabled: () => inert(),
      draft: "drawing",
      key: "selected",
      label: () => "Selection",
      max: () => shownOf(state())[1],
      // Longer than what is shown: the window goes on under a drag.
      maxSize: () => state().duration,
      message: ({ span, type }) => {
        const [start, end] = drawnStretch(span, state());
        return type === "cancel"
          ? "Selection put back"
          : `Selected ${formatTime(start, 0.01)} to ${formatTime(end, 0.01)}${inAll()}`;
      },
      min: () => shownOf(state())[0],
      minSize: () => 0,
      set: (next, { action, event, id }) => {
        const span = next.find((candidate) => candidate.id === id);
        if (!span) {
          select(null, "keyboard", event);
          return true;
        }
        const { pull } = state();
        const stretch = drawnStretch(span, state());
        // Under a pixel the edges have met: no selection, a caret where they did. A fine drag may leave less than one.
        const least = pull?.fine ? 0 : reach() / SNAP_PIXELS;
        const met = stretch[1] - stretch[0] <= least;
        const became = choose(
          met ? [stretch[0], stretch[0]] : stretch,
          pull?.beside ?? [],
          action === "draw" ? "drag" : "resize",
          event
        );
        if (became && (met || action === "draw")) {
          // A selection puts the caret at its start.
          queueMicrotask(() => setCaret(became[0], event));
        }
        return true;
      },
      step: () => state().duration / SELECTION_STEPS,
    });
    /** The reach of a press, from the pixels of the window as it is now. */
    const reach = () => {
      const [start, end] = shownOf(state());
      return ((end - start) * SNAP_PIXELS) / Math.max(surfaceWidth(), 1);
    };
    const snapped = (time: number) => cueNear(state())(time);
    /** Lights the cue a time went onto, while a pointer holds it. */
    const light = (time: number | null) => {
      const lit =
        time !== null && heardOf(state(), aimedOf(state())).cues.includes(time)
          ? time
          : null;
      if (lit !== state().lit) {
        set({ lit });
      }
    };

    // ---- what the pointer reads, and aims at with `mod` held

    /** The pointer over the sound or its ruler. */
    let over: { clientX: number; clientY: number; element: Element } | null =
      null;
    /** The level under the pointer: none over the times, and none during a drag. */
    const pointedLevel = () => {
      const sound = context.element("control");
      if (heldAt !== null || !over || over.element !== sound) {
        return null;
      }
      const { height, top } = over.element.getBoundingClientRect();
      const rows = rowsOf(state(), height);
      if (spectral()) {
        const at = levelAt(over.clientY - top, rows, state().frequencies);
        return (
          at && {
            channel: at.channel,
            frequency: frequencyAt(
              state().frequencyScale,
              at.level,
              nyquistOf(state())
            ),
            level: null,
          }
        );
      }
      const at = levelAt(over.clientY - top, rows, state().levels);
      return at && { ...at, frequency: null };
    };
    let mod = false;
    /** Reads the keys held off an event: what a press would do is said before the pointer moves. */
    const readKeys = (event: KeyboardEvent | PointerEvent | null) => {
      mod = event !== null && modHeld(event);
      const press = event && state().selectable ? pressOf(event) : null;
      if (press !== state().press) {
        set({ press });
      }
    };
    /** Whether the selection or the caret is under a press. */
    let dragging = false;
    /** The moment a drag holds, which is what the pointer reads during it. */
    let heldAt: number | null = null;
    /** Follows the keys while what is selected is carried: which way it goes may change on the way. */
    let carrying: ((keys: KeyboardEvent) => void) | null = null;
    /** Whether the pointer is on the handle of an edit. */
    let overHandle = false;
    /** The time an agent aims at. */
    let askedAim: (Pointed & { time: number }) | null = null;
    /** The cues in the window shown, the same list while neither changes. */
    let inView: { all?: readonly number[]; cues: number[]; window: string } = {
      cues: [],
      window: "",
    };
    const cuesInView = (all: readonly number[]) => {
      const [start, end] = shownOf(state());
      const window = `${start} ${end}`;
      if (inView.all !== all || inView.window !== window) {
        const cues = all.filter((cue) => cue >= start && cue <= end);
        inView = { all, cues, window };
      }
      return inView.cues;
    };
    const showAim = (time: number | null, pointed: Pointed | null) => {
      if (time === null) {
        if (state().aim) {
          set({ aim: null });
          if (heldAt === null) {
            light(null);
          }
        }
        return;
      }
      const heard = heardOf(state(), pointed?.channel ?? editedOf(state()));
      const cue =
        heldAt === null ? nearestCue(time, heard.cues, reach()) : state().lit;
      const aim: WaveformAim = {
        cue,
        cues: cuesInView(heard.cues),
        distances:
          heldAt === null ? measured(cue ?? time, measuredFrom(state())) : [],
        channel: null,
        level: null,
        frequency: null,
        ...pointed,
        decibels: null,
        time: cue ?? time,
      };
      if (!sameAim(state().aim, aim)) {
        set({ aim });
      }
      if (heldAt === null) {
        light(cue);
      }
    };
    /** Whether a press at `time` carries what is selected. */
    const carries = (time: number) => {
      const held = selectionOf(state());
      return (
        state().editable &&
        state().press !== "extend" &&
        // A box is a band of its time: the audio it is in stays where it is.
        !boxOf(state()) &&
        held !== null &&
        time >= held[0] &&
        time <= held[1]
      );
    };
    /** Whether the pointer is over the track edited, or over the sound with none. */
    const overEdited = (by: { clientY: number; element: Element }) => {
      if (by.element !== context.element("control")) {
        return false;
      }
      const { height, top } = by.element.getBoundingClientRect();
      return (
        !state().tracks.length ||
        trackAt(by.clientY - top, rowsOf(state(), height)) === editedOf(state())
      );
    };
    /** What of the gain line is under the pointer, and how it is dragged from there; `null` off it. */
    const lineAt = (
      {
        clientX,
        clientY,
        pointerType,
      }: { clientX: number; clientY: number; pointerType?: string },
      element: Element
    ) => {
      const points = lineShown(state());
      if (!points || inert()) {
        return null;
      }
      const { height, top } = element.getBoundingClientRect();
      const rows = rowsOf(state(), height);
      const y = clientY - top;
      const row = state().tracks.length
        ? rows[editedOf(state())]
        : rows.find(([from, length]) => y >= from && y <= from + length);
      if (!row || y < row[0] || y > row[0] + row[1]) {
        return null;
      }
      const half = row[1] / 2;
      const off = y - row[0] - half;
      const perPixel = LINE_SPAN / Math.max(half, 1);
      // As the line is, either side of the middle.
      const db = LINE_LEAST + Math.abs(off) * perPixel;
      const pixels = pointerType === "touch" ? TOUCH_REACH : SNAP_PIXELS;
      const under = lineUnder(points, [valueAt(element, clientX), db], {
        db: pixels * perPixel,
        time: (reach() / SNAP_PIXELS) * pixels,
      });
      return under === null
        ? null
        : { perPixel, points, side: off <= 0 ? 1 : -1, under };
    };
    /** The cue a press with `mod` held would take at `time` in a row: none in what is selected, which it carries. */
    const cueAt = (time: number, row = editedOf(state())) =>
      inert() || (row === editedOf(state()) && carries(time))
        ? null
        : nearestCue(time, cuesHeld(state(), row), reach());
    /** Says which cue a press would take. */
    const lookCue = () => {
      const { cueUnder, editing, press, tracks } = state();
      const sound = context.element("control");
      let next: number | null = null;
      if (
        mod &&
        over &&
        over.element === sound &&
        !(overHandle || press || editing)
      ) {
        const { height, top } = over.element.getBoundingClientRect();
        next = cueAt(
          valueAt(over.element, over.clientX),
          tracks.length
            ? trackAt(over.clientY - top, rowsOf(state(), height))
            : undefined
        );
      }
      if (next !== cueUnder) {
        set({ cueUnder: next });
      }
    };
    /** Says what of the gain line a press would take. */
    const lookLine = () => {
      const { cueUnder, editing, gainPoint, gainUnder, press } = state();
      if (editing) {
        return;
      }
      const at =
        over && !(overHandle || press) && cueUnder === null && overEdited(over)
          ? lineAt(over, over.element)
          : null;
      const point = typeof at?.under === "number" ? at.under : null;
      const line = at ? "line" : null;
      const next = point === null ? line : "point";
      // Off the line, the point the keys are on stays.
      const active = next || gainUnder ? point : gainPoint;
      if (next !== gainUnder || active !== gainPoint) {
        set({ gainPoint: active, gainUnder: next });
      }
    };
    /** The caret whose line is within reach of `time`: the active one, or one of the others. */
    const caretAt = (time: number) => {
      const near = (each: number) => Math.abs(time - each) <= reach();
      const active = positionOf(state());
      if (near(active) && !selectionOf(state())) {
        return active;
      }
      return (
        othersOf(state()).find((each) => isCaret(each) && near(each[0]))?.[0] ??
        null
      );
    };
    /** Says what a drag from under the pointer would carry. */
    const lookGrab = () => {
      const { grab, press } = state();
      const on =
        over !== null &&
        state().gainUnder === null &&
        overEdited(over) &&
        !(overHandle || inert()) &&
        carries(valueAt(over.element, over.clientX));
      const carried = press === "add" ? "copy" : "move";
      const opens =
        !on &&
        press === "add" &&
        over !== null &&
        state().editable &&
        overEdited(over) &&
        !(overHandle || inert()) &&
        caretAt(valueAt(over.element, over.clientX)) !== null;
      const opened = opens ? "open" : null;
      const next = on ? carried : opened;
      if (next !== grab) {
        set({ grab: next });
      }
    };
    const look = () => {
      lookCue();
      lookLine();
      lookGrab();
      const pointed =
        heldAt ?? (over ? valueAt(over.element, over.clientX) : null);
      const aiming =
        mod &&
        over !== null &&
        state().selectable &&
        state().editing !== "move" &&
        state().editing !== "cue" &&
        !inert();
      if (aiming) {
        showAim(pointed, pointedLevel());
      } else {
        showAim(askedAim?.time ?? null, askedAim);
      }
      // On an edit's handle, or a point, the time gives way to what it does.
      const onHandle =
        (overHandle && selectionOf(state()) !== null) ||
        state().gainUnder === "point";
      hover.set(
        state().editing || onHandle ? null : (state().aim?.time ?? pointed)
      );
    };
    const scrub = (time: number | null) => {
      heldAt = time;
      options().onScrub?.(time, {
        band: boxOf(state())?.band ?? null,
        track: trackNow(),
      });
      look();
    };
    /** The press on the sound a range is being drawn from. */
    let drawnFrom: { element: HTMLElement; event: PointerEvent } | null = null;
    /** Where the pointer last was. */
    let lastPoint: { clientX: number; clientY: number } | null = null;
    /** Hears a key pressed and let go while the pointer is still, and turns a selection's drag fine or back from where it is. */
    /** Keeps where the pointer is: a range being drawn runs through the tracks it reaches. */
    const notePoint = ({ clientX, clientY }: PointerEvent) => {
      lastPoint = { clientX, clientY };
      if (drawnFrom && dragging) {
        spanAcross(clientY);
      }
    };
    const heed = (event: KeyboardEvent | PointerEvent) => {
      const was = mod;
      if ("clientX" in event) {
        notePoint(event);
      }
      const { press } = state();
      readKeys(event);
      if (carrying) {
        // A move of the pointer comes by the drag, with its own keys.
        if ("key" in event) {
          carrying(event);
        }
        return;
      }
      if (state().press !== press) {
        lookCue();
        lookLine();
        lookGrab();
      }
      if (mod === was) {
        return;
      }
      const { pull } = state();
      if (pull && dragging && !(mod && turnToBox())) {
        const span = drawnSpan(state());
        const raw = span ? pulledEnd(span, pull) : pull.at;
        set({ pull: turned(pull, raw, mod, snapped) });
      }
      look();
    };
    let unwatch: (() => void) | null = null;
    const watch = (element: Element) => {
      const view = element.ownerDocument.defaultView;
      if (unwatch || !view) {
        return;
      }
      // A page left with the key down never hears it come up.
      const blur = () => {
        readKeys(null);
        look();
      };
      view.addEventListener("keydown", heed, true);
      view.addEventListener("keyup", heed, true);
      // Before the drag's own listeners, so a move is measured with the key as it is.
      view.addEventListener("pointermove", heed, true);
      view.addEventListener("blur", blur);
      unwatch = () => {
        view.removeEventListener("keydown", heed, true);
        view.removeEventListener("keyup", heed, true);
        view.removeEventListener("pointermove", heed, true);
        view.removeEventListener("blur", blur);
        unwatch = null;
      };
    };
    context.onDestroy(() => unwatch?.());
    /** What an aim is read from, other than the pointer: it is read again when one changes. */
    const read = () => {
      const { cues, duration, levels, range } = state();
      const { selection, track, tracks, value } = state();
      return [cues, duration, levels, range, selection, track, tracks, value];
    };
    // The tracks may come after the waveform, or the one edited may go.
    const nameTrack = () => {
      const { track, trackNames } = state();
      const next =
        track !== null && trackNames.includes(track)
          ? track
          : (trackNames.find((name) => !lockedNow(name)) ??
            trackNames[0] ??
            null);
      if (next !== track) {
        set({ track: next });
      }
    };
    nameTrack();
    context.store.subscribe(nameTrack);
    // With tracks, the line is the one of the track edited: what an agent reads.
    const holdLine = () => {
      const { gainLine, track, tracks } = state();
      const next = tracks.length ? lineHeld(state(), track) : gainLine;
      if (next !== gainLine) {
        set({ gainLine: next });
      }
    };
    holdLine();
    context.store.subscribe(holdLine);
    let lastRead = read();
    let lastSelection = state().selection;
    context.store.subscribe(() => {
      if (choosing) {
        return;
      }
      const next = read();
      if (next.some((each, index) => each !== lastRead[index])) {
        const given = state().selection;
        const changed = !sameStretch(given, lastSelection);
        lastRead = next;
        lastSelection = given;
        // An app that gave another selection gave it alone.
        const active = state().selections.at(-1);
        if (
          changed &&
          !sameStretch(given, active && isCaret(active) ? null : active)
        ) {
          set({ selections: given ? [given] : [] });
        }
        look();
      }
    });
    const leave = () => {
      over = null;
      if (!dragging) {
        unwatch?.();
      }
      look();
    };

    /** The press that is heard until its pointer lifts; `null` with none. */
    let hearing: { pointerId: number; stop: () => void } | null = null;
    /** Whether another pointer is heard: a press beside it does nothing. */
    const heardByAnother = (event: PointerEvent) =>
      hearing !== null && hearing.pointerId !== event.pointerId;
    /** Its pointer lifting, or being taken, ends what is heard. */
    const heardUntilRelease = (event: PointerEvent) => {
      hearing?.stop();
      const target = event.target as Element | null;
      const view = target?.ownerDocument.defaultView;
      dragging = true;
      readKeys(event);
      if (target) {
        watch(target);
      }
      let unsubscribe: () => void = noop;
      const stop = () => {
        hearing = null;
        unsubscribe();
        view?.removeEventListener("pointerup", release);
        view?.removeEventListener("pointercancel", release);
        dragging = false;
        drawnFrom = null;
        if (!over) {
          unwatch?.();
        }
        light(null);
        scrub(null);
      };
      const release = (by: PointerEvent) => {
        if (by.pointerId === event.pointerId) {
          stop();
        }
      };
      hearing = { pointerId: event.pointerId, stop };
      // While a selection is drawn or resized, the edge that moves is the one heard.
      let last: number | null = null;
      unsubscribe = context.store.subscribe(() => {
        const { pull } = state();
        const span = drawnSpan(state());
        const head = span && pull ? headOfSpan(span, pull, state()) : null;
        if (head !== null && head !== last) {
          last = head;
          light(head);
          scrub(head);
        }
      });
      view?.addEventListener("pointerup", release);
      view?.addEventListener("pointercancel", release);
    };
    /** Follows a drag begun at `event`: onto the cues in an editor, or finely with `mod` held, from where the press went. */
    const steer = (event: PointerEvent, element: Element) => {
      const snap = state().selectable ? snapped : (time: number) => time;
      const at = valueAt(element, event.clientX);
      const fine = modHeld(event);
      const go = followDrag({ at, fine, to: fine ? snap(at) : at }, snap);
      return (by: PointerEvent) =>
        go(valueAt(element, by.clientX), modHeld(by));
    };
    /** Starts the drag that draws a selection from a press at `pressed`, put at `from`. */
    const pullFrom = (
      event: PointerEvent,
      pressed: number,
      from: number,
      beside: readonly Stretch[] = []
    ) => {
      const fine = modHeld(event);
      set({
        pull: {
          anchor: from,
          at: pressed,
          base: pressed,
          beside,
          edge: null,
          fine,
          to: fine ? from : pressed,
        },
      });
    };
    /** Where the selection was begun, which Shift reaches from. */
    let anchor: number | null = null;
    const edgeLimits = (edge: "end" | "start"): Stretch => {
      const [start, end] = selectionOf(state()) ?? [0, state().duration];
      return edge === "start" ? [0, end] : [start, state().duration];
    };
    const moveEdge = (
      edge: "end" | "start",
      time: number,
      reason: string,
      event: Event
    ) => {
      const held = selectionOf(state());
      if (!held || inert()) {
        return;
      }
      const [min, max] = edgeLimits(edge);
      const at = clamp(time, min, max);
      const range = edge === "start" ? [at, held[1]] : [held[0], at];
      const [start = at, end = at] = range;
      choose([start, end], othersOf(state()), reason, event);
      if (start === end) {
        setCaret(at, event);
      }
      scrub(at);
      scrub(null);
    };
    const toDuration = (value: number) =>
      clampFinite(value, 0, state().duration);
    /** The end of the selection it was begun from, or the caret with none. */
    const begunAt = () => {
      const held = state().selection;
      if (!held) {
        return positionOf(state());
      }
      const near = (state().duration / SELECTION_STEPS) * 2;
      return anchor !== null && Math.abs(anchor - held[1]) <= near
        ? held[1]
        : held[0];
    };
    /** The end of the selection that was not begun from: what Shift moves. */
    const headOf = () => {
      const held = state().selection;
      if (!held) {
        return positionOf(state());
      }
      return held[0] === begunAt() ? held[1] : held[0];
    };
    /** Shift sums: the selection, or the caret, out to `to` from where it was begun. */
    const extendTo = (
      to: number,
      reason: string,
      event?: Event,
      from = begunAt(),
      others: readonly Stretch[] = othersOf(state())
    ) => {
      anchor = from;
      const range = [Math.min(from, to), Math.max(from, to)] as const;
      chooseAtStart(range, others, reason, event);
    };
    const valueAt = (element: Element, clientX: number) => {
      const rect = element.getBoundingClientRect();
      return atShare(
        state(),
        clamp((clientX - rect.left) / Math.max(rect.width, 1), 0, 1)
      );
    };

    /** Proposes a position during a gesture; keeps it unless refused, and says whether it was applied. */
    const moveTo = (raw: number, reason: string, event: Event) => {
      const next = toDuration(raw);
      if (next === positionOf(state()) || !report(next, reason, event)) {
        return false;
      }
      set({ draft: next });
      return true;
    };

    /** Ends a gesture, committing what it changed. */
    const finish = (gesture: SeekGesture, end: PointerEvent) => {
      firstTouch = null;
      if (gesture.kind === "seek") {
        // Read before settling: the position falls back to the known value after.
        const committed = positionOf(state());
        set({ dragging: false, draft: null });
        if (gesture.changed) {
          commit(committed, gesture.moved ? "drag" : "press", end);
        }
        if (state().selectable) {
          // Dragged, the caret stays among the others; only clicked, it is there alone.
          choose(
            [committed, committed],
            gesture.moved ? othersOf(state()) : [],
            "press",
            end
          );
        }
        return;
      }
      set({ dragging: false });
      if (gesture.changed && gesture.selected) {
        dispatch(context, "onSelectionCommitted", gesture.selected, {
          event: end,
          reason: "drag",
        });
      }
    };

    // ---- what an agent, or an app, asks without a gesture

    const need = (option: "editable" | "selectable" | "zoomable") => {
      if (!state()[option]) {
        throw new Error(
          `This waveform is not ${option}: set \`${option}\` on it.`
        );
      }
    };
    /** A stretch as asked, refused with what one is. */
    const stretchOf = (asked: unknown): Stretch => {
      const [start, end] = Array.isArray(asked) ? asked : [];
      if (
        !(typeof start === "number" && typeof end === "number" && end > start)
      ) {
        throw new Error(
          `A stretch is [start, end] between 0 and ${state().duration}, start before end.`
        );
      }
      return normalizeRange([start, end], state().duration);
    };
    /** Selects what `find` reads around a time, as a double or triple click does; with Shift, takes it in. */
    const take = (
      time: number,
      find: typeof fragmentAt,
      reason: string,
      event?: Event,
      how: WaveformState["press"] = null
    ) => {
      const { duration, selections } = state();
      const { cues, pauses } = heardOf(state());
      const found = find(toDuration(time), duration, cues, pauses);
      if (how === "add") {
        // The caret its clicks left goes into it.
        chooseAtStart(found, selections, reason, event);
      } else if (how === "extend") {
        const [from, to] = activeOf();
        chooseAtStart(
          [Math.min(from, found[0]), Math.max(to, found[1])],
          othersOf(state()),
          reason,
          event
        );
      } else {
        chooseAtStart(found, [], reason, event);
      }
    };
    /** Everything there is, for another to go beside: the active one too. */
    const besideAll = () => [...othersOf(state()), activeOf()];
    const addCaretAt = (time: number, reason: string, event?: Event) => {
      const became = chooseAtStart([time, time], besideAll(), reason, event);
      if (became && isCaret(became)) {
        announce(`Caret added at ${formatTime(time, 0.01)}${inAll()}`);
      }
    };
    const takeNext = (reason: string, event?: Event) => {
      const { duration, selection, selections } = state();
      const { cues, pauses } = heardOf(state());
      if (!selection) {
        take(positionOf(state()), fragmentAt, reason, event, "add");
        return;
      }
      const near = (duration / SELECTION_STEPS) * 3;
      const isPause = (found: Stretch) =>
        pauses.some((pause) => sameStretch(pause, found));
      const isOne = (around: typeof fragmentAt) =>
        sameStretch(
          around(selection[0] + near, duration, cues, pauses),
          selection
        );
      const find =
        isOne(phraseAt) && !isOne(fragmentAt) ? phraseAt : fragmentAt;
      const wanted = isPause(selection);
      let at = Math.max(...selections.map(([, end]) => end));
      while (at + near < duration) {
        const found = find(at + near, duration, cues, pauses);
        if (isPause(found) === wanted) {
          const became = chooseAtStart(found, selections, reason, event);
          if (became) {
            reveal(became[0], event);
            announce(
              `Selected ${formatTime(became[0], 0.01)} to ${formatTime(became[1], 0.01)}${inAll()}`
            );
          }
          return;
        }
        at = Math.max(found[1], at + near);
      }
    };
    const takeAsked = (time: number, find: typeof fragmentAt) => {
      need("selectable");
      if (!inert()) {
        take(time, find, "imperative");
      }
    };

    // ---- regions

    const records = new Map<string, RegionRecord>();
    let firstTouch: PointerEvent | null = null;
    const bump = () =>
      set({
        regions: Object.fromEntries(
          [...records].map(([name, record]) => [name, record.held()])
        ),
        revision: state().revision + 1,
      });

    const createRecord = (name: string, props: RegionProps) => {
      const record: RegionState = {
        dragging: false,
        gestures: createGestures<RegionGesture>(context),
        latest: null,
        props,
        snapshot: null,
        uncontrolled: undefined,
      };
      const limits = () => ({
        duration: state().duration,
        minLength: record.props.minLength ?? state().step,
      });
      const disabled = () => state().disabled || Boolean(record.props.disabled);
      const held = (): WaveformRegionValue =>
        normalizeRange(
          record.props.value ??
            record.uncontrolled ??
            record.props.defaultValue ?? [0, state().duration],
          state().duration
        );
      const current = () => record.latest ?? held();

      /** Proposes a region; keeps it unless refused. Returns the region applied, or null. */
      const change = (
        next: WaveformRegionValue,
        edge: WaveformRegionEdge,
        reason: string,
        event: Event
      ) => {
        const [start, end] = current();
        if (next[0] === start && next[1] === end) {
          return null;
        }
        const canceled = dispatch(context, "onRegionChange", next, {
          edge,
          event,
          reason,
          region: name,
        });
        if (canceled) {
          return null;
        }
        record.latest = next;
        if (record.props.value === undefined) {
          record.uncontrolled = next;
        }
        bump();
        return next;
      };
      // A commit reports the region just applied: the region may have been
      // drawn again, from props that lag, before it is made.
      const commitRegion = (
        value: WaveformRegionValue,
        edge: WaveformRegionEdge,
        reason: string,
        event: Event
      ) =>
        dispatch(context, "onRegionCommitted", value, {
          edge,
          event,
          reason,
          region: name,
        });
      const settle = (
        next: WaveformRegionValue,
        edge: WaveformRegionEdge,
        reason: string,
        event: Event
      ) => {
        const applied = change(next, edge, reason, event);
        if (applied) {
          commitRegion(applied, edge, reason, event);
        }
      };

      /** The region with `edge` moved to `position`, measured from the region as it is now, within its limits. */
      const withEdgeAt = (edge: WaveformRegionEdge, target: number) => {
        const now = current();
        return moveRange(
          now,
          edge,
          target - (edge === "start" ? now[0] : now[1]),
          limits()
        );
      };
      const edgeRange = (edge: WaveformRegionEdge) => {
        const [start, end] = current();
        const { duration } = state();
        const { minLength } = limits();
        return edge === "start"
          ? ([0, Math.max(0, end - minLength)] as const)
          : ([Math.min(duration, start + minLength), duration] as const);
      };
      const finishRegion = (gesture: RegionGesture, end: PointerEvent) => {
        record.dragging = false;
        record.latest = null;
        bump();
        if (gesture.changed && gesture.value) {
          commitRegion(gesture.value, gesture.edge, "drag", end);
        }
      };

      const regionHandle: RegionHandle = {
        edgeRange,
        getSnapshot: () => {
          const now = state();
          const next: RegionView = {
            disabled: disabled(),
            dragging: record.dragging,
            duration: now.duration,
            largeStep: now.largeStep,
            minLength: limits().minLength,
            step: now.step,
            value: record.dragging && record.latest ? record.latest : held(),
          };
          const known = record.snapshot;
          if (
            known &&
            known.value[0] === next.value[0] &&
            known.value[1] === next.value[1] &&
            known.disabled === next.disabled &&
            known.dragging === next.dragging &&
            known.duration === next.duration &&
            known.largeStep === next.largeStep &&
            known.minLength === next.minLength &&
            known.step === next.step
          ) {
            return known;
          }
          record.snapshot = next;
          return next;
        },
        keyDown: (edge, event) => {
          if (disabled()) {
            return false;
          }
          const [min, max] = edgeRange(edge);
          const now = current();
          const at = edge === "start" ? now[0] : now[1];
          const { largeStep, step } = state();
          const arrowStep = event.shiftKey ? largeStep : step;
          const target = {
            ArrowDown: at - arrowStep,
            ArrowLeft: at - arrowStep,
            ArrowRight: at + arrowStep,
            ArrowUp: at + arrowStep,
            End: max,
            Home: min,
            PageDown: at - largeStep,
            PageUp: at + largeStep,
          }[event.key];
          if (target === undefined) {
            return false;
          }
          settle(withEdgeAt(edge, target), edge, "keyboard", event);
          return true;
        },
        press: (edge, event, handle, track) => {
          if (
            disabled() ||
            event.button !== 0 ||
            !record.gestures.accepts(event, (stale) =>
              finishRegion(stale, event)
            )
          ) {
            return;
          }
          const gesture: RegionGesture = {
            changed: false,
            edge,
            origin: current(),
            startX: event.clientX,
            value: null,
          };
          record.dragging = true;
          bump();
          const [began] = shownOf(state());
          // Pixels become `duration` units by the stretch shown, over the track it sits on.
          const unitsPerPixel = () => {
            const width = track?.getBoundingClientRect().width ?? 0;
            const [from, to] = shownOf(state());
            return (to - from) / Math.max(width, 1);
          };
          const steered = followDrag(
            {
              at: event.clientX,
              fine: modHeld(event),
              to: event.clientX,
            },
            (x) => x
          );
          record.gestures.start(handle, event, gesture, {
            onEnd: (end) => finishRegion(gesture, end),
            onMove: (move) => {
              const x = steered(move.clientX, modHeld(move));
              const gone = shownOf(state())[0] - began;
              const delta = (x - gesture.startX) * unitsPerPixel() + gone;
              const applied = change(
                moveRange(gesture.origin, edge, delta, limits()),
                edge,
                "drag",
                move
              );
              if (applied) {
                gesture.changed = true;
                gesture.value = applied;
              }
            },
          });
        },
        typeAt: (edge, at, event) => {
          if (!state().disabled) {
            settle(withEdgeAt(edge, at), edge, "input-change", event);
          }
        },
      };
      return Object.assign(record, {
        handle: regionHandle,
        held,
        moveTo: (next: WaveformRegionValue, event: Event) => {
          if (!disabled()) {
            settle(next, "both", "imperative", event);
          }
        },
      });
    };

    /** Drags the caret from a press: it goes there at once, and is heard as it goes. */
    const dragCaret = (
      event: PointerEvent,
      element: HTMLElement,
      gesture: SeekGesture,
      held = false
    ) => {
      set({ dragging: true });
      // A finger on a zoomable surface may be the first of a pinch: it seeks once it drags, or on lifting.
      const { clientX } = event;
      const steered = steer(event, element);
      if (state().selectable && !held) {
        heardUntilRelease(event);
      }
      const seek = (by: PointerEvent, reason: string) => {
        const to = toDuration(steered(by));
        const moved = moveTo(to, reason, by);
        if (state().selectable) {
          light(to);
          scrub(to);
        }
        return moved;
      };
      let waiting = !held && event.pointerType === "touch" && state().zoomable;
      if (!waiting) {
        gesture.changed = seek(event, "press");
      }
      gestures.start(element, event, gesture, {
        onEnd: (end, _gesture, canceled) => {
          if (waiting && !canceled) {
            gesture.changed = moveTo(valueAt(element, clientX), "press", end);
          }
          finish(gesture, end);
        },
        onMove: (move) => {
          if (waiting && Math.abs(move.clientX - clientX) < TOUCH_SLOP) {
            return;
          }
          waiting = false;
          gesture.moved = true;
          if (seek(move, "drag")) {
            gesture.changed = true;
          }
        },
      });
    };
    let letHoldGo: () => void = noop;
    context.onDestroy(() => letHoldGo());
    /** A press held still where it is takes the caret: dragged from there, it moves it, and draws nothing. */
    const holdCaret = (
      event: PointerEvent,
      element: HTMLElement,
      place: () => void
    ) => {
      const view = element.ownerDocument.defaultView;
      if (!view) {
        return;
      }
      const slop = event.pointerType === "touch" ? TOUCH_SLOP : CLICK_SLOP;
      const hold = () => {
        letHoldGo();
        spans.cancel();
        gestures.cancel();
        drawnFrom = null;
        set({ pull: null });
        place();
        dragCaret(
          event,
          element,
          {
            anchor: 0,
            changed: false,
            kind: "seek",
            moved: false,
            selected: null,
          },
          true
        );
      };
      const timer = view.setTimeout(hold, HOLD);
      const move = (by: PointerEvent) => {
        if (
          Math.hypot(by.clientX - event.clientX, by.clientY - event.clientY) >=
          slop
        ) {
          letHoldGo();
        }
      };
      const release = () => letHoldGo();
      view.addEventListener("pointermove", move, true);
      view.addEventListener("pointerup", release, true);
      view.addEventListener("pointercancel", release, true);
      letHoldGo = () => {
        view.clearTimeout(timer);
        view.removeEventListener("pointermove", move, true);
        view.removeEventListener("pointerup", release, true);
        view.removeEventListener("pointercancel", release, true);
        letHoldGo = noop;
      };
    };
    /** A second finger on a zoomable surface: the seek stops where it is and both go to ui-sdk's viewport, which pinches. */
    const handedToPinch = (event: PointerEvent) => {
      const first = firstTouch;
      const second =
        first !== null &&
        state().zoomable &&
        event.pointerType === "touch" &&
        event.pointerId !== first.pointerId;
      firstTouch =
        event.pointerType === "touch" && !(second || heardByAnother(event))
          ? event
          : null;
      if (!(first && second)) {
        return false;
      }
      letHoldGo();
      hearing?.stop();
      gestures.cancel();
      spans.cancel();
      dropEdit();
      set({ dragging: false, draft: null });
      syncViewport();
      viewport.pointerdown(first);
      viewport.pointerdown(event);
      return true;
    };

    /** A Shift press sums at once, and a drag goes on with it. */
    const extendPress = (event: PointerEvent, element: HTMLElement) => {
      set({ tolerance: reach() });
      heardUntilRelease(event);
      const steered = steer(event, element);
      // As they were at the press: a drag that goes over another range and back leaves it.
      const from = begunAt();
      const others = othersOf(state());
      const reachTo = (by: PointerEvent) => {
        const to = toDuration(steered(by));
        extendTo(to, by === event ? "press" : "drag", by, from, others);
        light(to);
        scrub(to);
      };
      reachTo(event);
      sums.start(element, event, true, { onEnd: noop, onMove: reachTo });
    };

    /** Makes one of the others the active one; the one there was goes among them. */
    const activate = (other: Stretch, event: Event) => {
      anchor = null;
      const rest = besideAll().filter((each) => !sameStretch(each, other));
      chooseAtStart(other, rest, "press", event);
    };

    const removeCaret = (other: Stretch, event: Event) => {
      const rest = othersOf(state()).filter((each) => each !== other);
      choose(activeOf(), rest, "press", event);
      announce(`Caret removed at ${formatTime(other[0], 0.01)}`);
    };
    /** An Alt press adds a caret at once, and a drag from it a range; on a caret there already, it takes it away. */
    const addPress = (
      event: PointerEvent,
      element: HTMLElement,
      other?: Stretch,
      onCaret = false
    ) => {
      set({ tolerance: reach() });
      if (other) {
        removeCaret(other, event);
        return;
      }
      const pressed = valueAt(element, event.clientX);
      // On the active caret's own line there is none to add: a drag goes from it.
      const at = onCaret ? positionOf(state()) : toDuration(snapped(pressed));
      pullFrom(event, pressed, at, besideAll());
      heardUntilRelease(event);
      addCaretAt(at, "press", event);
      anchor = at;
      light(at);
      scrub(at);
      drawnFrom = element === surfaces() ? { element, event } : null;
      spans.trackPointerdown(event, drawnFrom ? "sound" : "ruler");
    };

    /**
     * A press on what is selected: a drag carries it, as selected text is
     * carried, and a click puts the caret there. The keys say which way it
     * goes, as it goes: Alt a copy, `mod` over what is there.
     */
    const carryPress = (
      event: PointerEvent,
      element: HTMLElement,
      held: Stretch
    ) => {
      if (!pulls.accepts(event, () => dropEdit())) {
        return;
      }
      const pressed = valueAt(element, event.clientX);
      const slop = event.pointerType === "touch" ? TOUCH_SLOP : CLICK_SLOP;
      let at = pressed;
      let moved = false;
      const carry = (keys: KeyboardEvent | PointerEvent) => {
        const { duration, tolerance } = state();
        const into = carriedInto(
          "clientY" in keys ? keys.clientY : lastPoint?.clientY
        );
        // Into another track, it goes over what is there.
        const way = {
          copy: keys.altKey,
          over: into !== undefined || modHeld(keys),
        };
        const { cue, to } = landedMove(held, held[0] + at - pressed, way, {
          cues: heardOf(state()).cues,
          duration,
          within: tolerance,
        });
        heldAt = to;
        set({ moving: way });
        if (into === undefined) {
          draftEdit("move", to);
        } else {
          draftedOn = held;
          set({
            edit: {
              ...way,
              into,
              range: held,
              to,
              track: trackNow(),
              type: "move",
            },
            editing: "move",
          });
        }
        light(cue);
        look();
      };
      dragging = true;
      watch(element);
      pulls.start(element, event, true, {
        onEnd: (end, _data, canceled) => {
          firstTouch = null;
          putDown();
          if (canceled) {
            dropEdit();
          } else if (moved) {
            settleEdit("drag", end);
          } else {
            const time = toDuration(snapped(pressed));
            anchor = time;
            if (event.altKey) {
              addCaretAt(time, "press", end);
            } else {
              choose([time, time], [], "press", end);
              setAtOnce(time, "press", end);
            }
          }
        },
        onMove: (move) => {
          // With tracks, up or down carries it too: into another.
          const across = state().tracks.length
            ? move.clientY - event.clientY
            : 0;
          if (
            !moved &&
            Math.hypot(move.clientX - event.clientX, across) < slop
          ) {
            return;
          }
          if (!moved) {
            moved = true;
            carrying = carry;
            set({ dragging: true });
          }
          at = valueAt(element, move.clientX);
          carry(move);
        },
      });
    };

    /**
     * A press on what is selected in the notes view: up or down makes it
     * higher or lower, a semitone a key, in cents with `mod` held; a click
     * puts the caret there.
     */
    const pitchPress = (
      event: PointerEvent,
      element: HTMLElement,
      held: Stretch
    ) => {
      if (!pulls.accepts(event, () => dropEdit())) {
        return;
      }
      const pressed = valueAt(element, event.clientX);
      const slop = event.pointerType === "touch" ? TOUCH_SLOP : CLICK_SLOP;
      const key = keyOfLane(element);
      let moved = false;
      dragging = true;
      watch(element);
      pulls.start(element, event, true, {
        onEnd: (end, _data, canceled) => {
          firstTouch = null;
          putDown();
          if (canceled) {
            dropEdit();
          } else if (moved) {
            settleEdit("drag", end);
          } else {
            const time = toDuration(snapped(pressed));
            anchor = time;
            choose([time, time], [], "press", end);
            setAtOnce(time, "press", end);
          }
        },
        onMove: (move) => {
          const dy = event.clientY - move.clientY;
          if (!moved && Math.abs(dy) < slop) {
            return;
          }
          if (!moved) {
            moved = true;
            set({ dragging: true });
          }
          const exact = dy / key;
          const semitones = clamp(
            modHeld(move) ? Math.round(exact * 100) / 100 : Math.round(exact),
            -MOST_PITCH,
            MOST_PITCH
          );
          draftedOn = held;
          set({
            edit: semitones
              ? acrossOf({
                  range: held,
                  semitones,
                  track: trackNow(),
                  type: "pitch",
                })
              : null,
            editing: "pitch",
          });
          look();
        },
      });
    };
    /** How high a key is in the edited track's notes lane, in CSS px. */
    const keyOfLane = (element: HTMLElement) => {
      const now = state();
      const lanes = notesLanes(now, element.getBoundingClientRect().height);
      const lane = lanes.find((each) => each.edited) ?? lanes[0] ?? null;
      return lane ? Math.max(1, keyHeight(lane.row, keysOf(lane.notes))) : 8;
    };

    /** An Alt press opens silence from a caret's line, and adds a caret elsewhere. */
    const altPress = (
      event: PointerEvent,
      element: HTMLElement,
      onCaret: boolean,
      other?: Stretch
    ) => {
      const at = onCaret ? positionOf(state()) : other?.[0];
      if (at === undefined || !state().editable) {
        addPress(event, element, other, onCaret);
      } else {
        pressGap(event, element, at, other);
      }
    };
    /** The first finger may be of a pinch: the caret goes there on lifting, unless it dragged. */
    const placeOnLift = (
      event: PointerEvent,
      element: HTMLElement,
      gesture: SeekGesture,
      place: (by: PointerEvent) => void
    ) =>
      gestures.start(element, event, gesture, {
        onEnd: (end, _gesture, canceled) => {
          if (!(canceled || gesture.moved)) {
            place(end);
            scrub(null);
          }
          firstTouch = null;
        },
        onMove: (move) => {
          gesture.moved ||=
            Math.abs(move.clientX - event.clientX) >= TOUCH_SLOP;
        },
      });

    /**
     * A press in an editor: the caret goes there, the selection goes, and a
     * drag draws another. False on the caret's own line, where the press is
     * left to drag the caret.
     */
    const pressedInEditor = (
      event: PointerEvent,
      element: HTMLElement,
      gesture: SeekGesture
    ) => {
      // Wherever it is, the caret's own line too.
      if (event.shiftKey) {
        extendPress(event, element);
        return true;
      }
      set({ tolerance: reach() });
      const pressed = valueAt(element, event.clientX);
      const held = selectionOf(state());
      if (held && carries(pressed)) {
        if (state().view === "notes" && state().editable) {
          pitchPress(event, element, held);
        } else {
          carryPress(event, element, held);
        }
        return true;
      }
      const near = (time: number) =>
        Math.abs(pressed - time) <= state().tolerance;
      const onCaret = near(positionOf(state())) && !selectionOf(state());
      const other = othersOf(state()).find(
        (each) => isCaret(each) && near(each[0])
      );
      if (event.altKey) {
        altPress(event, element, onCaret, onCaret ? undefined : other);
        return true;
      }
      if (onCaret) {
        return false;
      }
      if (other) {
        activate(other, event);
        return false;
      }
      anchor = null;
      const at = toDuration(snapped(pressed));
      pullFrom(event, pressed, at);
      heardUntilRelease(event);
      const place = (by: PointerEvent) => {
        choose([at, at], [], "press", by);
        setAtOnce(at, "press", by);
        anchor = at;
        light(at);
        scrub(at);
      };
      if (event.pointerType === "touch" && state().zoomable) {
        placeOnLift(event, element, gesture, place);
      } else {
        place(event);
      }
      drawnFrom = { element, event };
      spans.trackPointerdown(event, "sound");
      holdCaret(event, element, () => place(event));
      return true;
    };

    // ---- the edits, said to the engine

    const pulls = createGestures<true>(context);
    const edgeScroll = createEdgeScroll({
      onDestroy: context.onDestroy,
      scroll: (pixels, event) => {
        const [start, end] = shownOf(state());
        const moved = pixels / Math.max(surfaceWidth(), 1);
        return scrollTo(start + moved * (end - start), "drag", event);
      },
      scrolls: () => {
        const { boxing, dragging: held, drawing, editing } = state();
        const pulled =
          pulls.active() !== null &&
          editing !== "gain" &&
          (held || state().markerDraft !== null || boxing !== null);
        return (
          state().zoomable &&
          (drawing !== null ||
            pulled ||
            sums.active() !== null ||
            (gestures.active() !== null && held) ||
            [...records.values()].some((record) => record.dragging))
        );
      },
      surface: surfaces,
    });
    const samplesOf = () => [...(state().channels ?? [])];
    const trackNow = () => (state().tracks.length ? state().track : null);
    const setFadeCurve = (
      curve: WaveformFadeCurve,
      reason = "imperative",
      event?: Event
    ) => {
      if (!FADE_CURVES.includes(curve)) {
        throw new Error(
          `No fade curve "${curve}". Curves: ${FADE_CURVES.join(", ")}.`
        );
      }
      return (
        curve !== state().fadeCurve &&
        changeKey("fadeCurve", curve, detailsOf(reason, event))
      );
    };
    /** Where silence is being opened, at a caret. */
    let gapAt: number | null = null;
    /** The selection as a draft started from it: one that moved under it drops it. */
    let draftedOn: Stretch | null = null;
    /** Where what was moved past the end is, once the longer sound comes: until then it is held as far as there is. */
    let landing: { held: string; to: readonly Stretch[] } | null = null;
    /** What was asked and is not in the samples yet: drawn again when a draft over it is dropped. */
    let pending: WaveformEdit | null = null;
    /** The keys are no longer followed: what was carried is let go, or dropped. */
    const putDown = () => {
      carrying = null;
      dragging = false;
      if (!over) {
        unwatch?.();
      }
    };
    /** Whether the keys are on a cue: it stays shown once it is moved. */
    let cueKeyed = false;
    const dropEdit = () => {
      pulls.cancel();
      if (carrying) {
        putDown();
      }
      heldAt = null;
      gapAt = null;
      light(null);
      if (state().editing) {
        set({ dragging: false, edit: pending, editing: null });
      }
      set({ cue: cueKeyed ? state().cue : null, moving: MOVE_WAYS[0] });
      look();
    };
    /** Draws the edit a handle asks at `value`, a time or decibels, before the engine hears of it. */
    const draftEdit = (handle: WaveformEditHandle, value: number) => {
      const held = selectionOf(state());
      if (!held) {
        return;
      }
      draftedOn = held;
      set({
        edit: overAll(editOf(held, handle, value), otherRanges()),
        editing: handle,
      });
    };
    /** The other ranges selected, in order: a level or a fade is over them too. */
    const otherRanges = () =>
      othersOf(state())
        .filter((each) => !isCaret(each))
        .toSorted(([a], [b]) => a - b);
    /** The level of what is selected, its band's alone for a box; `null` for none changed. */
    const leveled = (range: Stretch, db: number): WaveformEdit | null => {
      const boxes = boxesOf(state());
      const track = trackNow();
      if (db === 0) {
        return null;
      }
      return boxes.length
        ? { boxes, db, range: spanOf(boxes), track, type: "band" }
        : { db, range, track, type: "gain" };
    };
    const editOf = (
      held: Stretch,
      handle: WaveformEditHandle,
      value: number
    ): WaveformEdit | null => {
      const { duration, fadeCurve, moving } = state();
      const track = trackNow();
      if (handle === "gain") {
        return leveled(held, gainOf(value));
      }
      return handle === "move"
        ? movedTo(held, value, duration, moving, track)
        : fadedTo(held, fadeEdge(handle), toDuration(value), fadeCurve, track);
    };
    /** Selects where an edit puts its sound, the last one active: again once the longer sound it is in comes. */
    const land = (to: readonly Stretch[], reason: string, event?: Event) => {
      const last = to.at(-1);
      if (last) {
        chooseAtStart(last, to.slice(0, -1), reason, event);
        if (last[1] > state().duration) {
          landing = { held: String(state().selections), to };
        }
      }
    };
    /** The same edit in every track what is selected runs through but the locked ones, when they are more than one. */
    const acrossOf = (edit: WaveformEdit): WaveformEdit => {
      const names = state().across?.filter((name) => !lockedNow(name));
      return names &&
        names.length > 1 &&
        edit.track !== null &&
        names.includes(edit.track) &&
        ACROSS.has(edit.type) &&
        !intoOther(edit) &&
        selectionOf(state())
        ? { ...edit, across: names }
        : edit;
    };
    /** What went to another track is selected there, and that one edited; a new one is the app's to make. */
    const landInto = (edit: WaveformEdit, reason: string, event?: Event) => {
      if (edit.type !== "move" || typeof edit.into !== "string") {
        select(null, reason, event);
        return;
      }
      const length = edit.range[1] - edit.range[0];
      setTrack(edit.into, reason === "imperative" ? "edit" : reason, event);
      land([[edit.to, edit.to + length]], reason, event);
    };
    /** Asks for a stretch to go to another track, or a new one with `null`, over what is there. */
    const moveInto = (
      range: Stretch,
      to: number,
      copy: boolean,
      into: string | null
    ) => {
      const { duration, trackNames } = state();
      const track = trackNow();
      if (into !== null && !trackNames.includes(into)) {
        throw new Error(
          `No track "${into}". Tracks: ${trackNames.join(", ") || "none"}.`
        );
      }
      if (into === track) {
        throw new Error(
          "A move into a track is into another: leave into out to move in this one."
        );
      }
      if (into !== null && lockedNow(into)) {
        throw new Error(`${into} is locked: updateTrack unlocks it.`);
      }
      const edit: WaveformEdit = {
        copy,
        into,
        over: true,
        range,
        to: clamp(to, 0, duration),
        track,
        type: "move",
      };
      return !inert() && askEdit(edit, "imperative");
    };
    /** The markers go with the sound an edit moves. */
    const carryMarkers = (edit: WaveformEdit, event?: Event) => {
      const { duration, markers } = state();
      const next = markers && markersAfter(markers, edit, duration);
      if (next && next !== markers) {
        changeKey("markers", next, detailsOf("edit", event));
      }
    };
    /** Says an edit to the engine, and draws it until its samples come. */
    const askEdit = (wanted: WaveformEdit, reason: string, event?: Event) => {
      const edit = acrossOf(wanted);
      if (lockedNow(edit.track)) {
        dropEdit();
        if (reason === "imperative") {
          throw new Error(`${edit.track} is locked: updateTrack unlocks it.`);
        }
        announce(`${edit.track} is locked`);
        return false;
      }
      const held = selectionOf(state());
      heldAt = null;
      gapAt = null;
      light(null);
      landing = null;
      set({ dragging: false, edit, editing: null, moving: MOVE_WAYS[0] });
      pending = edit;
      if (dispatch(context, "onEdit", edit, detailsOf(reason, event))) {
        pending = null;
        set({ edit: null });
        look();
        return false;
      }
      announce(editText(edit));
      carryMarkers(edit, event);
      const after = held && selectedAfter(held, edit);
      if (intoOther(edit)) {
        landInto(edit, reason, event);
      } else if (edit.type === "paste") {
        land(pastedIn(edit), reason, event);
      } else if (after && !sameStretch(after, held)) {
        // Where it went, or back by what was taken before it: it is the same sound.
        land([after], reason, event);
      }
      look();
      return true;
    };
    const settleEdit = (reason: string, event: Event) => {
      const { edit } = state();
      if (edit) {
        askEdit(edit, reason, event);
      } else {
        dropEdit();
      }
    };
    /** Draws a cue at `to`, before the engine hears of it. */
    const draftCue = (room: CueRoom, to: number) => {
      const edit = warpedTo(room, to, trackNow());
      set({ cue: room.cue, edit, editing: "cue" });
      return edit;
    };
    /** Says where a cue goes, and leaves the keys on it. */
    const askCue = (edit: WaveformEdit, reason: string, event?: Event) => {
      const asked = askEdit(edit, reason, event);
      if (asked && edit.type === "warp") {
        set({ cue: cueKeyed ? edit.to : null });
      } else {
        set({ cue: cueKeyed ? state().cue : null });
      }
      return asked;
    };
    /** Says there is a cue at `time`, or none any longer. The app has the cues: what it gives is drawn. */
    const askCueAt = (
      time: number,
      on: boolean,
      reason: string,
      event?: Event
    ) => {
      const edit: WaveformEdit = {
        on,
        range: [time, time],
        time,
        track: trackNow(),
        type: "cue",
      };
      if (dispatch(context, "onEdit", edit, detailsOf(reason, event))) {
        return false;
      }
      announce(editText(edit));
      return true;
    };
    /** Takes off the cue within `reach` of `time`, or puts one there. */
    const toggleCue = (
      time: number,
      within: number,
      reason: string,
      event?: Event
    ) => {
      const near = nearestCue(time, foundIn(state()).cues, within);
      return askCueAt(near ?? time, near === null, reason, event);
    };
    /** A double-click with `mod` held puts a cue, or takes off the one there. */
    const cueClicked = (event: MouseEvent, element: HTMLElement) => {
      if (state().editable && state().selectable && !inert()) {
        const time = toDuration(valueAt(element, event.clientX));
        toggleCue(time, reach(), "double-click", event);
      }
    };
    const settleCue = (reason: string, event: Event) => {
      const { edit, editing } = state();
      if (editing && edit) {
        askCue(edit, reason, event);
      } else if (editing) {
        dropEdit();
      }
    };
    /**
     * A press on a cue with `mod` held: a drag moves it between the ones beside
     * it, and a click puts the caret on it. Returns whether it took the press.
     */
    const pressCue = (event: PointerEvent, element: HTMLElement) => {
      if (!modHeld(event) || event.shiftKey || event.altKey) {
        return false;
      }
      const pressed = valueAt(element, event.clientX);
      const cue = cueAt(pressed);
      if (cue === null || !pulls.accepts(event, () => dropEdit())) {
        return false;
      }
      const room = roomOf(
        cue,
        cuesHeld(state()),
        endOf(state(), editedOf(state()))
      );
      let moved = false;
      pulls.start(element, event, true, {
        onEnd: (end, _data, canceled) => {
          firstTouch = null;
          if (canceled) {
            dropEdit();
          } else if (moved) {
            settleCue("drag", end);
          } else {
            anchor = cue;
            choose([cue, cue], [], "press", end);
            setAtOnce(cue, "press", end);
          }
        },
        onMove: (move) => {
          if (!moved && Math.abs(move.clientX - event.clientX) < CLICK_SLOP) {
            return;
          }
          if (!moved) {
            moved = true;
            set({ dragging: true });
          }
          // From where it was pressed: the cue does not jump under the pointer.
          const to = cue + valueAt(element, move.clientX) - pressed;
          heldAt = draftCue(room, to)?.to ?? cue;
          // What lit it goes with it.
          set({ lit: heldAt });
          look();
        },
      });
      return true;
    };
    /**
     * Draws a box from a press on a spectrogram, a time range and a band of
     * frequencies in the row pressed. A click puts the caret; `adding`, the
     * box goes beside those there are, and a click takes away the one it is
     * on. Gives what draws it to a place of the pointer, or nothing off a row.
     */
    const drawBox = (
      event: PointerEvent,
      element: HTMLElement,
      adding: boolean
    ) => {
      const { height, top } = element.getBoundingClientRect();
      const rows = rowsOf(state(), height);
      const at = levelAt(event.clientY - top, rows, state().frequencies);
      if (!(at && pulls.accepts(event, () => dropEdit()))) {
        return;
      }
      const [rowTop, tall] = rows[at.channel] ?? [0, height];
      const [low, high] = state().frequencies;
      const shareAt = (clientY: number) =>
        high -
        clampFinite((clientY - top - rowTop) / tall, 0, 1) * (high - low);
      const hz = (share: number) =>
        frequencyAt(state().frequencyScale, share, nyquistOf(state()));
      const from = valueAt(element, event.clientX);
      const beside = adding ? boxesOf(state()) : [];
      let drawn: WaveformBox | null = null;
      const click = (end: Event) => {
        if (!adding) {
          choose([from, from], [], "press", end);
          setAtOnce(from, "press", end);
          return;
        }
        const on = boxAt(beside, from, hz(at.level));
        if (on) {
          chooseBoxes(
            beside.filter((each) => each !== on),
            "press",
            end
          );
          announce(`Box removed, ${boxesText(state().boxes)} left`);
        }
      };
      const draw = ({
        clientX,
        clientY,
      }: {
        clientX: number;
        clientY: number;
      }) => {
        if (
          !drawn &&
          Math.hypot(clientX - event.clientX, clientY - event.clientY) <
            CLICK_SLOP
        ) {
          return;
        }
        const to = valueAt(element, clientX);
        const shares = [at.level, shareAt(clientY)].sort((a, b) => a - b);
        drawn = {
          band: [hz(shares[0] ?? 0), hz(shares[1] ?? 1)],
          range: [Math.min(from, to), Math.max(from, to)],
        };
        set({ boxing: { ...drawn, beside }, dragging: true });
        // A press alone has no band to hear.
        if (drawn.range[1] > drawn.range[0] && drawn.band[1] > drawn.band[0]) {
          scrub(to);
        }
      };
      pulls.start(element, event, true, {
        onEnd: (end, _data, canceled) => {
          set({ boxing: null, dragging: false });
          if (canceled || !drawn) {
            if (!canceled) {
              click(end);
            }
          } else if (
            drawn.range[1] > drawn.range[0] &&
            drawn.band[1] > drawn.band[0] &&
            chooseBoxes([...beside, drawn], "drag", end)
          ) {
            announce(`Selected ${bandText(drawn.band)}${inAll()}`);
          }
          if (heldAt !== null) {
            scrub(null);
          }
        },
        onMove: draw,
      });
      return draw;
    };
    /**
     * A press that draws a box: with `mod` held on a spectrogram, and Alt too
     * to add one, or Alt alone once there is a box. Returns whether it took it.
     */
    const pressBox = (event: PointerEvent, element: HTMLElement) => {
      const wanted =
        modHeld(event) || (event.altKey && boxOf(state()) !== null);
      return (
        wanted &&
        spectral() &&
        state().selectable &&
        !event.shiftKey &&
        drawBox(event, element, event.altKey) !== undefined
      );
    };
    /** A range being drawn over a spectrogram, as `mod` goes down: a box from where it began, as though `mod` were held from the start. */
    const turnToBox = () => {
      const from = drawnFrom;
      if (!(from && lastPoint && spectral())) {
        return false;
      }
      drawnFrom = null;
      spans.cancel();
      set({ pull: null });
      drawBox(from.event, from.element, from.event.altKey)?.(lastPoint);
      return true;
    };
    /** A band an app or an agent asks for, held to the frequencies there are; a spectrogram's alone. */
    const bandAsked = (band: WaveformBand) => {
      const [low, high] = Array.isArray(band) ? band : [];
      const top = nyquistOf(state());
      if (
        !(typeof low === "number" && typeof high === "number" && high > low)
      ) {
        throw new Error(
          `A band is [low, high] in Hz, low under high, up to ${Math.round(top)} Hz.`
        );
      }
      if (!spectral()) {
        throw new Error(
          'A band is a spectrogram\'s: set the view to "spectrogram" first.'
        );
      }
      return [Math.max(0, low), Math.min(high, top)] as const;
    };
    /** Asks the engine to take the boxes selected out, or to rebuild them. */
    const askBox = (
      type: "band" | "repair",
      reason: string,
      event?: Event
    ): boolean => {
      const boxes = boxesOf(state());
      if (!boxes.length || inert()) {
        return false;
      }
      const at = { boxes, range: spanOf(boxes), track: trackNow() };
      return askEdit(
        type === "band" ? { ...at, db: null, type } : { ...at, type },
        reason,
        event
      );
    };
    /** The keys that let a box's band go, the other boxes first: Escape, and Delete where nothing is edited. */
    const letBandGo = (event: KeyboardEvent) =>
      (keyed(event, waveformShortcuts.clear) ||
        event.key === "Delete" ||
        event.key === "Backspace") &&
      (letOthersGo(event) || setBandTo(null, "keyboard", event));
    /** With several boxes, leaves the active one alone. */
    const letOthersGo = (event: KeyboardEvent) =>
      state().boxes.length > 1 &&
      chooseBoxes(state().boxes.slice(-1), "keyboard", event);
    /** The keys of a box that can be edited: Delete takes it out, R rebuilds it. */
    const boxKey = (event: KeyboardEvent) => {
      const modified =
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
      if (modified || state().boxing || !(state().editable && boxOf(state()))) {
        return false;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        askBox("band", "keyboard", event);
        return true;
      }
      if (event.key === "r") {
        askBox("repair", "keyboard", event);
        return true;
      }
      return false;
    };
    /** Moves or resizes the band from the keys: up and down by a tenth of it, Page Up and Page Down by all of it, `+` and `-` widen and narrow it, Escape lets it go. */
    const bandKey = (event: KeyboardEvent) => {
      const { band, frequencyScale } = state();
      if (!band || inert()) {
        return false;
      }
      if (boxKey(event) || letBandGo(event)) {
        return true;
      }
      const top = nyquistOf(state());
      const [low, high] = band.map((hz) =>
        shareOfFrequency(frequencyScale, hz, top)
      ) as [number, number];
      const span = high - low;
      const by = {
        ArrowDown: [-span / 10, -span / 10],
        ArrowUp: [span / 10, span / 10],
        PageDown: [-span, -span],
        PageUp: [span, span],
        "+": [-span / 10, span / 10],
        "=": [-span / 10, span / 10],
        "-": [span / 10, -span / 10],
      }[event.key];
      if (!by || (event.key === "-" && span < 0.02)) {
        return Boolean(by);
      }
      const moved = [low + (by[0] ?? 0), high + (by[1] ?? 0)];
      const shift =
        Math.max(0, -(moved[0] ?? 0)) - Math.max(0, (moved[1] ?? 1) - 1);
      const kept =
        event.key.startsWith("Arrow") || event.key.startsWith("Page")
          ? moved.map((share) => share + shift)
          : moved.map((share) => clampFinite(share, 0, 1));
      setBandTo(
        kept.map((share) => frequencyAt(frequencyScale, share, top)) as [
          number,
          number,
        ],
        "keyboard",
        event
      );
      return true;
    };
    /** The cue the keys move, with where it can go: as it was when they began. */
    let keyedRoom: CueRoom | null = null;
    const nudgeCue = (to: (at: number) => number) => {
      const room =
        state().editing === "cue" && keyedRoom ? keyedRoom : cueOf(state());
      if (room) {
        keyedRoom = room;
        draftCue(room, to(cueShown(state()) ?? room.cue));
      }
    };
    /** Where a key takes a cue, from where it is: by a step, or a tenth of one with Shift up and down. */
    const cueStride = ({ key, shiftKey }: KeyboardEvent) => {
      const { largeStep, step } = state();
      const fine = shiftKey ? step / 10 : step;
      return {
        ArrowDown: -fine,
        ArrowLeft: shiftKey ? -step : undefined,
        ArrowRight: shiftKey ? step : undefined,
        ArrowUp: fine,
        PageDown: -largeStep,
        PageUp: largeStep,
      }[key];
    };
    /** The keys go from cue to cue, across: one being moved and not asked goes back. */
    const goToCue = (event: KeyboardEvent) => {
      const at = cueOf(state());
      const cues = cuesHeld(state());
      const index =
        at &&
        {
          ArrowLeft: at.index - 1,
          ArrowRight: at.index + 1,
          End: cues.length - 1,
          Home: 0,
        }[event.key];
      if (typeof index !== "number") {
        return false;
      }
      if (state().editing) {
        dropEdit();
      }
      const cue = cues[clamp(index, 0, cues.length - 1)] ?? null;
      set({ cue });
      if (cue !== null) {
        reveal(cue, event);
      }
      return true;
    };
    const cueKey = (event: KeyboardEvent) => {
      if (inert() || !cueOf(state())) {
        return false;
      }
      if (state().editing && keyed(event, waveformShortcuts.clear)) {
        dropEdit();
        announce("Edit dropped");
        return true;
      }
      if (event.key === "Enter") {
        settleCue("keyboard", event);
        return true;
      }
      if (keyed(event, waveformShortcuts.remove) && !state().editing) {
        const cue = cueOf(state())?.cue;
        return cue !== undefined && askCueAt(cue, false, "keyboard", event);
      }
      if (event.altKey || event.ctrlKey || event.metaKey) {
        return selectionKey(event);
      }
      const by = cueStride(event);
      if (by !== undefined) {
        nudgeCue((at) => at + by);
        return true;
      }
      return goToCue(event) || selectionKey(event);
    };
    /** Draws the gain line with other points, before the engine hears of it. */
    const draftLine = (
      points: readonly WaveformGainPoint[],
      gainPoint: number | null
    ) => {
      draftedOn = selectionOf(state());
      const edit: WaveformEdit = {
        points,
        range: [0, state().duration],
        track: trackNow(),
        type: "gain-line",
      };
      set({ edit, editing: "gain-line", gainPoint });
      return edit;
    };
    const askLine = (
      points: readonly WaveformGainPoint[],
      gainPoint: number | null,
      reason: string,
      event?: Event
    ) => askEdit(draftLine(points, gainPoint), reason, event);
    /** Its points as an agent or an app edits them. */
    const editedLine = () => {
      need("editable");
      const points = lineShown(state());
      if (!points) {
        throw new Error("There is no gain line here: give one, `[]` to begin.");
      }
      return points;
    };
    const asPoint = (time: number, db: number): WaveformGainPoint => {
      if (!(Number.isFinite(time) && Number.isFinite(db))) {
        throw new Error(
          `A point is a time and a gain in decibels, from ${LINE_LEAST} to ${LINE_MOST}.`
        );
      }
      return [toDuration(time), lineGain(db)];
    };
    const samePoint = (points: readonly WaveformGainPoint[], time: number) =>
      points.findIndex((point) => Math.abs(point[0] - time) < 1e-6);
    /** A press on the gain line: on a point it drags it, between two it puts one there. Returns whether it took the press. */
    const pressLine = (event: PointerEvent, element: HTMLElement) => {
      const at = event.shiftKey || event.altKey ? null : lineAt(event, element);
      if (!(at && pulls.accepts(event, () => dropEdit()))) {
        return false;
      }
      set({ tolerance: reach() });
      const pressed = valueAt(element, event.clientX);
      const fine = modHeld(event);
      const put = toDuration(snapped(pressed));
      const { index, points } =
        typeof at.under === "number"
          ? { index: at.under, points: at.points }
          : withPoint(at.points, [put, lineGain(gainAt(at.points, put))]);
      const [time, db] = points[index] ?? [0, 0];
      const toTime = followDrag({ at: pressed, fine, to: time }, snapped);
      const toLevel = followDrag({ at: 0, fine, to: db }, (level) =>
        Math.abs(level) <= CLICK_SLOP * at.perPixel
          ? 0
          : Math.round(level * 10) / 10
      );
      let moved = false;
      if (points !== at.points) {
        draftLine(points, index);
      }
      pulls.start(element, event, true, {
        onEnd: (end, _data, canceled) => {
          firstTouch = null;
          const { edit } = state();
          const same =
            edit?.type === "gain-line" &&
            String(edit.points) === String(at.points);
          if (canceled || same) {
            dropEdit();
          } else if (state().editing) {
            settleEdit(moved ? "drag" : "press", end);
          }
        },
        onMove: (move) => {
          const across = Math.abs(move.clientX - event.clientX);
          const up = Math.abs(move.clientY - event.clientY);
          if (!moved && Math.max(across, up) < CLICK_SLOP) {
            return;
          }
          if (!moved) {
            moved = true;
            set({ dragging: true });
          }
          const by = modHeld(move);
          const free = [
            toTime(valueAt(element, move.clientX), by),
            toLevel(at.side * (event.clientY - move.clientY) * at.perPixel, by),
          ] as const;
          // Shift keeps it to the way it has gone further; a few pixels across are none.
          const held = move.shiftKey ? across < up : across < CLICK_SLOP;
          const next = withMoved(
            points,
            index,
            [held ? time : free[0], move.shiftKey && !held ? db : free[1]],
            state().duration
          );
          heldAt = next[index]?.[0] ?? null;
          light(heldAt);
          draftLine(next, index);
          look();
        },
      });
      return true;
    };
    /** A point of the line taken off it. */
    const removePoint = (index: number, reason: string, event?: Event) => {
      const points = lineShown(state()) ?? [];
      const left = points.toSpliced(index, 1);
      return askLine(left, left.length ? index : null, reason, event);
    };
    /** The keys go from point to point, across; up and down give one its gain, and Shift moves it in time. */
    const pointKey = (event: KeyboardEvent) => {
      const points = lineShown(state()) ?? [];
      const index = pointOf(state());
      const point = points[index];
      const last = points.length - 1;
      const { shiftKey } = event;
      const stride = shiftKey ? 0.1 : GAIN_STEP;
      const up = {
        ArrowDown: -stride,
        ArrowUp: stride,
        PageDown: -6,
        PageUp: 6,
      }[event.key];
      const across = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      const end = { End: last, Home: 0 }[event.key];
      if (up === undefined && across === undefined && end === undefined) {
        return false;
      }
      if (!point) {
        return true;
      }
      if (up !== undefined || (across && shiftKey)) {
        const to = [
          point[0] + (up === undefined ? (across ?? 0) * state().step : 0),
          point[1] + (up ?? 0),
        ] as const;
        draftLine(withMoved(points, index, to, state().duration), index);
      } else {
        const next = end ?? index + (across ?? 0);
        set({ gainPoint: clamp(next, 0, last) });
      }
      return true;
    };
    const putAtCaret = (
      points: readonly WaveformGainPoint[],
      event: KeyboardEvent
    ) => {
      const caret = positionOf(state());
      if (samePoint(points, caret) < 0) {
        const gain = lineGain(gainAt(points, caret));
        const put = withPoint(points, [caret, gain]);
        askLine(put.points, put.index, "keyboard", event);
      }
    };
    const lineKey = (event: KeyboardEvent) => {
      const points = lineShown(state());
      if (inert() || !points) {
        return false;
      }
      const { editing } = state();
      if (editing && keyed(event, waveformShortcuts.clear)) {
        dropEdit();
        announce("Edit dropped");
        return true;
      }
      if (event.key === "Enter") {
        if (editing) {
          settleEdit("keyboard", event);
        } else {
          putAtCaret(points, event);
        }
        return true;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        if (points.length) {
          removePoint(pointOf(state()), "keyboard", event);
        }
        return true;
      }
      const modified = event.altKey || event.ctrlKey || event.metaKey;
      return (!modified && pointKey(event)) || selectionKey(event);
    };
    /** The selection an agent or an app edits. */
    const editedStretch = (): Stretch => {
      need("selectable");
      need("editable");
      const held = selectionOf(state());
      if (!held) {
        throw new Error("Nothing is selected: select a stretch to edit first.");
      }
      return held;
    };
    /** What a copy is of, which changes nothing: a sound not to edit has it too. */
    const stretchesHeld = () => {
      need("selectable");
      if (boxOf(state())) {
        throw new Error(
          "A box is selected: use clearBand first to copy all of its time."
        );
      }
      if (!state().selection) {
        throw new Error("Nothing is selected: select a stretch to copy first.");
      }
    };
    /** The selection as a stretch of the whole sound: an edit of its times would go past the box's band. */
    const wholeStretch = () => {
      const held = editedStretch();
      if (boxOf(state())) {
        throw new Error(
          "A box is selected: set its level with gain, or use removeBand or repairBand. Use clearBand first to edit all of its time."
        );
      }
      return held;
    };
    /** The box an agent or an app edits. */
    const editedBox = () => {
      editedStretch();
      if (!boxOf(state())) {
        throw new Error("No band is selected: select a box first.");
      }
    };
    const askFade = (
      edge: WaveformFadeEdge,
      length: number,
      outward: boolean,
      curve: WaveformFadeCurve
    ) => {
      const held = wholeStretch();
      if (!((edge === "in" || edge === "out") && length > 0)) {
        throw new Error(
          'A fade is "in" or "out", and how long it is, more than 0.'
        );
      }
      if (!FADE_CURVES.includes(curve)) {
        throw new Error(
          `No fade curve "${curve}". Curves: ${FADE_CURVES.join(", ")}.`
        );
      }
      const to =
        edgeOf(held, edge) + ((edge === "in") === outward ? -length : length);
      const edit = overAll(
        fadedTo(held, edge, toDuration(to), curve, trackNow()),
        otherRanges()
      );
      return edit !== null && !inert() && askEdit(edit, "imperative");
    };
    /** Follows a drag of a handle: gives what it asks for each place of the pointer. */
    const followHandle = (
      handle: PulledHandle,
      event: PointerEvent,
      surface: Element
    ) => {
      const held = selectionOf(state()) ?? [0, 0];
      const fine = modHeld(event);
      if (handle === "gain") {
        const { height } = surface.getBoundingClientRect();
        const [row] = rowsOf(state(), height);
        const perPixel = GAIN_SPAN / Math.max(row?.[1] ?? height, 1);
        const go = followDrag(
          { at: 0, fine, to: 0 },
          (db) => Math.round(db / GAIN_STEP) * GAIN_STEP
        );
        return (by: PointerEvent) =>
          go((event.clientY - by.clientY) * perPixel, modHeld(by));
      }
      const edge = edgeOf(held, fadeEdge(handle));
      const at = valueAt(surface, event.clientX);
      const go = followDrag({ at, fine, to: edge }, snapped);
      const least = (reach() / SNAP_PIXELS) * CLICK_SLOP;
      return (by: PointerEvent) => {
        const to = toDuration(go(valueAt(surface, by.clientX), modHeld(by)));
        // Back where it began, give or take a few pixels: nothing.
        return !modHeld(by) && Math.abs(to - edge) < least ? edge : to;
      };
    };
    const pressEdit = (
      handle: PulledHandle,
      event: PointerEvent,
      element: HTMLElement
    ) => {
      const surface = surfaces();
      if (
        inert() ||
        !(surface && selectionOf(state())) ||
        !pulls.accepts(event, () => dropEdit())
      ) {
        return;
      }
      set({ tolerance: reach() });
      const follow = followHandle(handle, event, surface);
      let moved = false;
      pulls.start(element, event, true, {
        onEnd: (end, _data, canceled) => {
          if (canceled) {
            dropEdit();
          } else if (moved) {
            settleEdit("drag", end);
          } else if (handle !== "gain") {
            takeNextCurve("press", end);
          }
        },
        onMove: (move) => {
          const away = Math.max(
            Math.abs(move.clientX - event.clientX),
            Math.abs(move.clientY - event.clientY)
          );
          if (!moved && away < CLICK_SLOP) {
            return;
          }
          if (!moved) {
            moved = true;
            set({ dragging: true });
          }
          const to = follow(move);
          if (handle !== "gain") {
            heldAt = to;
            light(to);
          }
          draftEdit(handle, to);
          look();
        },
      });
    };
    const setLengthMode = (
      mode: WaveformLengthMode,
      reason = "imperative",
      event?: Event
    ) => {
      if (!LENGTH_MODES.includes(mode)) {
        throw new Error(
          `No length mode "${mode}". Modes: ${LENGTH_MODES.join(", ")}.`
        );
      }
      return (
        mode !== state().lengthMode &&
        changeKey("lengthMode", mode, detailsOf(reason, event))
      );
    };
    /** Draws the selection ending at `to`, before the engine hears of it. */
    const draftLength = (to: number) => {
      draftedOn = selectionOf(state());
      const held = gapAt === null ? draftedOn : ([gapAt, gapAt] as const);
      if (!held) {
        return;
      }
      const mode = gapAt === null ? state().lengthMode : "trim";
      const edit = lengthenedTo(held, to, mode, trackNow());
      set({ edit, editing: "length" });
    };
    /** Where the end is drawn: where the length being made takes it, or where it is. */
    const lengthEnd = () => {
      const { edit } = state();
      return edit?.type === "length"
        ? edit.to
        : (gapAt ?? selectionOf(state())?.[1] ?? 0);
    };
    /** The next way of changing the length, for the one being made too. */
    const takeNextLength = (reason: string, event: Event) => {
      const to = lengthEnd();
      if (
        setLengthMode(nextLengthMode(state().lengthMode), reason, event) &&
        state().editing === "length"
      ) {
        draftLength(to);
      }
    };
    /** Where the pointer is in time, past the window too: a length may go past the end of the sound. */
    const timeAt = (element: Element, clientX: number) => {
      const rect = element.getBoundingClientRect();
      return atShare(state(), (clientX - rect.left) / Math.max(rect.width, 1));
    };
    /**
     * An Alt press at the end of a range: a drag changes its length, trimmed,
     * stretched or sped, and a click takes the next way.
     */
    const pressLength = (
      event: PointerEvent,
      handle: HTMLElement,
      surface: HTMLElement,
      held: Stretch
    ) => {
      if (!pulls.accepts(event, () => dropEdit())) {
        return;
      }
      set({ tolerance: reach() });
      followLength(event, handle, surface, held[1], () =>
        takeNextLength("press", event)
      );
    };
    /** Follows a drag of the end of a range, or of the silence after a caret. */
    const followLength = (
      event: PointerEvent,
      handle: HTMLElement,
      surface: Element,
      end: number,
      click: () => void,
      begin: () => void = noop
    ) => {
      const at = timeAt(surface, event.clientX);
      const go = followDrag({ at, fine: modHeld(event), to: end }, snapped);
      let moved = false;
      pulls.start(handle, event, true, {
        onEnd: (lifted, _data, canceled) => {
          if (canceled) {
            dropEdit();
          } else if (moved) {
            settleEdit("drag", lifted);
          } else {
            click();
          }
        },
        onMove: (move) => {
          if (!moved && Math.abs(move.clientX - event.clientX) < CLICK_SLOP) {
            return;
          }
          if (!moved) {
            moved = true;
            begin();
            set({ dragging: true });
          }
          draftLength(go(timeAt(surface, move.clientX), modHeld(move)));
          heldAt = lengthEnd();
          light(heldAt);
          look();
        },
      });
    };
    /**
     * An Alt press on a caret's line: a drag opens silence there, what is after
     * it coming later, and a click takes the caret away, when there are others.
     */
    const pressGap = (
      event: PointerEvent,
      element: HTMLElement,
      at: number,
      other?: Stretch
    ) => {
      if (!pulls.accepts(event, () => dropEdit())) {
        return;
      }
      set({ tolerance: reach() });
      followLength(
        event,
        element,
        element,
        at,
        () => {
          if (other) {
            removeCaret(other, event);
          }
        },
        () => {
          if (other) {
            activate(other, event);
          }
          gapAt = at;
        }
      );
    };
    /** Opens silence at the caret by the keys: the arrows make it longer or shorter, Enter asks it. */
    const openSilence = () => {
      if (selectionOf(state())) {
        return false;
      }
      gapAt = positionOf(state());
      draftLength(gapAt + state().largeStep);
      return true;
    };
    const silenceKey = (event: KeyboardEvent) => {
      if (gapAt === null || pulls.active()) {
        return false;
      }
      if (keyed(event, waveformShortcuts.clear)) {
        dropEdit();
        announce("Edit dropped");
        return true;
      }
      if (event.key === "Enter") {
        settleEdit("keyboard", event);
        return true;
      }
      const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (by !== undefined) {
        const { largeStep, step } = state();
        draftLength(lengthEnd() + by * (event.shiftKey ? largeStep : step));
      }
      return by !== undefined;
    };
    /** The keys at the end of the selection: Alt and the arrows draw its length, Alt and Space take the next way, Enter asks it. Returns whether they took the key. */
    const lengthKey = (event: KeyboardEvent) => {
      const { editable, editing, largeStep, step } = state();
      if (!editable) {
        return false;
      }
      if (editing === "length" && keyed(event, waveformShortcuts.clear)) {
        dropEdit();
        announce("Edit dropped");
        return true;
      }
      if (editing === "length" && event.key === "Enter") {
        settleEdit("keyboard", event);
        return true;
      }
      if (!event.altKey) {
        return false;
      }
      if (event.key === " ") {
        takeNextLength("keyboard", event);
        return true;
      }
      const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (by === undefined) {
        return false;
      }
      draftLength(lengthEnd() + by * (event.shiftKey ? largeStep : step));
      return true;
    };
    /** What was last said of the edit being made, for the engine to play. */
    let auditioned: WaveformAudition | null = null;
    /** Says the edit being made each time it is another one, and `null` once it is let go or dropped. */
    const audition = () => {
      const { duration, edit, editing, gainPoint } = state();
      const track = trackNow();
      let next: WaveformAudition | null = null;
      if (editing && edit) {
        next = { edit, ...heardIn(edit, duration, gainPoint), track };
      } else if (editing && auditioned) {
        // Back where it was: the sound as it is, in the same place.
        next = { ...auditioned, edit: null };
      }
      if (JSON.stringify(next) !== JSON.stringify(auditioned)) {
        auditioned = next;
        options().onAudition?.(next);
      }
    };
    /** The next way of moving, for the move being made too. */
    const takeNextWay = () => {
      const at = editAt(state(), "move");
      set({ moving: nextWay(state().moving) });
      if (state().editing === "move") {
        draftEdit("move", at);
      }
    };
    /** The next curve, for the fade being made too. */
    const takeNextCurve = (reason: string, event: Event) => {
      const { editing } = state();
      if (!setFadeCurve(nextCurve(state().fadeCurve), reason, event)) {
        return;
      }
      if (editing === "fade-in" || editing === "fade-out") {
        draftEdit(editing, editAt(state(), editing));
      }
    };
    /** Another of what a handle does: a curve, or a way of moving. */
    const turnHandle = (handle: WaveformEditHandle, event: Event) => {
      if (handle === "move") {
        takeNextWay();
      } else if (handle !== "gain") {
        takeNextCurve("keyboard", event);
      }
      return handle !== "gain";
    };
    /** Where a key takes a handle: along the time for a fade's, by decibels for the gain's. */
    const editTarget = (handle: WaveformEditHandle, event: KeyboardEvent) => {
      const at = editAt(state(), handle);
      const { step } = state();
      const held = selectionOf(state()) ?? [0, 0];
      if (handle === "gain") {
        const stride = event.shiftKey ? 0.1 : GAIN_STEP;
        return {
          ArrowDown: at - stride,
          ArrowLeft: at - stride,
          ArrowRight: at + stride,
          ArrowUp: at + stride,
          End: MOST_GAIN,
          Home: LEAST_GAIN,
          PageDown: at - 6,
          PageUp: at + 6,
        }[event.key];
      }
      const { duration } = state();
      const [least, most] = {
        "fade-in": [0, held[1]] as const,
        "fade-out": [held[0], duration] as const,
        move: [0, duration] as const,
      }[handle];
      return keyTarget(
        event.key,
        at,
        event.shiftKey ? state().largeStep : step,
        [least, most]
      );
    };
    const editKey = (handle: WaveformEditHandle, event: KeyboardEvent) => {
      if (inert() || !selectionOf(state())) {
        return false;
      }
      const { editing } = state();
      if (editing && keyed(event, waveformShortcuts.clear)) {
        dropEdit();
        announce("Edit dropped");
        return true;
      }
      if (event.key === "Enter") {
        if (editing) {
          settleEdit("keyboard", event);
        }
        return true;
      }
      if (event.key === " " && turnHandle(handle, event)) {
        return true;
      }
      const modified = event.altKey || event.ctrlKey || event.metaKey;
      const target = modified ? undefined : editTarget(handle, event);
      if (target === undefined) {
        return selectionKey(event);
      }
      draftEdit(handle, target);
      return true;
    };
    /** Whether the samples have the line asked: they may be the same ones, when it changed nothing. */
    const lineCame = (edit: WaveformEdit) =>
      edit.type === "gain-line" &&
      String(lineHeld(state(), edit.track)) === String(edit.points);
    /** Whether what is being made no longer holds: the sound or what is selected is not the one it was begun on. */
    const isStale = (came: boolean) => {
      const { cue, editing } = state();
      // A line being made is the whole of it, whatever came meanwhile.
      if (editing === null || editing === "gain-line") {
        return false;
      }
      if (editing === "cue") {
        // It goes on where its cue is found again.
        const { cues } = heardOf(state());
        return came && nearestCue(cue ?? 0, cues, SAME_PLACE) === null;
      }
      const { edit } = state();
      return (
        came ||
        !sameStretch(selectionOf(state()), draftedOn) ||
        (edit?.type === "band" && !sameBoxes(edit.boxes, boxesOf(state())))
      );
    };
    // The engine's samples are in: what stood for them goes. What is selected moved: what was being made of it too.
    let lastSamples = samplesOf();
    context.store.subscribe(audition);
    context.store.subscribe(() => {
      const samples = samplesOf();
      const came =
        samples.length !== lastSamples.length ||
        samples.some((each, index) => each !== lastSamples[index]);
      lastSamples = samples;
      const { edit, editing } = state();
      if (came) {
        pending = null;
      }
      if (isStale(came)) {
        dropEdit();
      } else if (edit && !editing && (came || lineCame(edit))) {
        pending = null;
        set({ edit: null });
      }
      const past = landing;
      if (came && past) {
        landing = null;
        queueMicrotask(() => {
          if (String(state().selections) === past.held) {
            land(past.to, "imperative");
          }
        });
      }
    });

    const setAcross = (names: readonly string[] | null) => {
      if (String(names) !== String(state().across)) {
        set({ across: names });
        look();
      }
    };
    /** The row of the tracks at `clientY`, and the rows. */
    const rowAtY = (clientY: number) => {
      const control = context.element("control");
      if (!control) {
        return null;
      }
      const { height, top } = control.getBoundingClientRect();
      const rows = rowsOf(state(), height);
      const y = clientY - top;
      const last = rows.at(-1);
      return {
        below: last !== undefined && y > last[0] + last[1] + ROW_GAP,
        row: trackAt(y, rows),
      };
    };
    /** A range drawn from the edited track's row into another's runs through the tracks between, the locked ones left out; back in its own, it is its alone. */
    const spanAcross = (clientY: number) => {
      const { trackNames, tracks } = state();
      const at = tracks.length > 1 && selectionOf(state()) && rowAtY(clientY);
      if (!at) {
        return;
      }
      const edited = editedOf(state());
      const names = trackNames
        .slice(Math.min(at.row, edited), Math.max(at.row, edited) + 1)
        .filter((name) => !lockedNow(name));
      setAcross(names.length > 1 ? names : null);
    };
    /** The track a stretch carried to `clientY` goes to: another's row, not locked, or under the last for a new one (`null`); `undefined` in its own. */
    const carriedInto = (clientY: number | undefined) => {
      const { across, trackNames, tracks } = state();
      const at =
        clientY !== undefined && tracks.length && !across && rowAtY(clientY);
      if (!at) {
        return;
      }
      if (at.below) {
        return null;
      }
      const name = trackNames[at.row];
      return at.row === editedOf(state()) ||
        name === undefined ||
        lockedNow(name)
        ? undefined
        : name;
    };
    const setTrack = (name: string, reason = "imperative", event?: Event) => {
      const { track, trackNames } = state();
      if (!trackNames.includes(name)) {
        throw new Error(
          `No track "${name}". Tracks: ${trackNames.join(", ") || "none"}.`
        );
      }
      if (reason === "imperative" && lockedNow(name)) {
        throw new Error(`${name} is locked: updateTrack unlocks it.`);
      }
      if (
        inert() ||
        name === track ||
        lockedNow(name) ||
        !changeKey("track", name, detailsOf(reason, event))
      ) {
        return false;
      }
      revealTrack(name);
      // What was selected was in the other one.
      anchor = null;
      setAcross(null);
      select(null, reason, event);
      return true;
    };
    const surfaceHeight = () => surfaces()?.getBoundingClientRect().height ?? 0;
    const scrollTracks = (to: number) => {
      const most = spareOf(surfaceHeight(), layoutOf(state()));
      const next = Math.round(clamp(to, 0, most));
      if (next === Math.min(state().trackScroll, most)) {
        return false;
      }
      set({ trackScroll: next });
      return true;
    };
    /** Scrolls the tracks just enough for one to be seen, its name first. */
    const revealTrack = (name: string) => {
      const height = surfaceHeight();
      const [top, length] = rowsOf(state(), height)[
        state().trackNames.indexOf(name)
      ] ?? [0, 0];
      const { trackScroll } = state();
      if (top + length > height) {
        scrollTracks(
          trackScroll + Math.min(top + length - height, top - TRACK_HEAD)
        );
      } else if (top < TRACK_HEAD) {
        scrollTracks(trackScroll + top - TRACK_HEAD);
      }
    };
    const setSettings = (
      next: WaveformTracksSettings,
      reason: string,
      event?: Event
    ) =>
      JSON.stringify(next) !== JSON.stringify(state().trackSettings) &&
      changeKey("trackSettings", next, detailsOf(reason, event));
    /** The track the edits go to was locked: the next one that is not is edited, or the one before. Read from `settings`, which a controlled waveform has not taken yet. */
    const leaveLocked = (settings: WaveformTracksSettings, event?: Event) => {
      const { track, trackNames } = state();
      const locked = (name: string) => Boolean(settings[name]?.locked);
      if (track === null || !locked(track)) {
        return;
      }
      const at = trackNames.indexOf(track);
      const free = [
        ...trackNames.slice(at + 1),
        ...trackNames.slice(0, at).reverse(),
      ].find((name) => !locked(name));
      if (free !== undefined) {
        setTrack(free, "press", event);
      }
    };
    const setTrackSettings = (
      name: string,
      change: WaveformTrackSettings,
      reason: string,
      event?: Event
    ) => {
      const { trackNames, trackSettings } = state();
      if (!trackNames.includes(name)) {
        throw new Error(
          `No track "${name}". Tracks: ${trackNames.join(", ") || "none"}.`
        );
      }
      const refused = settingsRefused(change);
      if (refused) {
        throw new Error(refused);
      }
      const next = withSettings(trackSettings, name, change);
      if (inert() || !setSettings(next, reason, event)) {
        return false;
      }
      if (change.locked) {
        dropEdit();
        leaveLocked(next, event);
      }
      return true;
    };
    const soloTrack = (name: string, reason: string, event?: Event) => {
      const { trackNames, trackSettings } = state();
      if (!trackNames.includes(name)) {
        throw new Error(
          `No track "${name}". Tracks: ${trackNames.join(", ") || "none"}.`
        );
      }
      return (
        !inert() &&
        setSettings(soloed(trackSettings, trackNames, name), reason, event)
      );
    };
    const toggleTrack = (
      name: string,
      toggle: "lock" | "mute" | "solo",
      event: MouseEvent
    ) => {
      const { locked, muted } = state().trackSettings[name] ?? {};
      if (toggle === "lock") {
        setTrackSettings(name, { locked: !locked }, "press", event);
        announce(`${name} ${locked ? "unlocked" : "locked"}`);
      } else if (toggle === "solo" || event.altKey) {
        soloTrack(name, "press", event);
        const { trackNames, trackSettings } = state();
        const alone = isAlone(trackSettings, trackNames, name);
        announce(alone ? `${name} heard alone` : "Every track heard");
      } else {
        setTrackSettings(name, { muted: !muted }, "press", event);
        announce(`${name} ${muted ? "heard" : "muted"}`);
      }
    };
    /** Gives a height to a track, or with `all` to every one. */
    const setHeight = (
      name: string,
      height: number,
      all: boolean,
      event: Event
    ) => {
      const { trackNames, trackSettings } = state();
      const names = all ? trackNames : [name];
      setSettings(
        names.reduce(
          (next, each) => withSettings(next, each, { height }),
          trackSettings
        ),
        "drag",
        event
      );
    };
    const heightOf = (name: string) =>
      rowsOf(state(), surfaceHeight())[state().trackNames.indexOf(name)]?.[1] ??
      0;
    const pressFoot = (
      event: PointerEvent,
      name: string,
      element: HTMLElement
    ) => {
      if (inert() || !scrolls.accepts(event)) {
        return;
      }
      const from = heightOf(name);
      scrolls.start(element, event, null, {
        onEnd: noop,
        onMove: (move) =>
          setHeight(
            name,
            trackHeight(from + move.clientY - event.clientY),
            move.altKey,
            move
          ),
      });
    };
    const footKey = (event: KeyboardEvent, name: string) => {
      const by = {
        ArrowDown: 8,
        ArrowUp: -8,
        PageDown: 48,
        PageUp: -48,
      }[event.key];
      if (inert() || by === undefined) {
        return false;
      }
      setHeight(name, trackHeight(heightOf(name) + by), event.altKey, event);
      return true;
    };
    const pressTrackScroll = (event: PointerEvent, element: HTMLElement) => {
      if (inert() || !scrolls.accepts(event)) {
        return;
      }
      const height = surfaceHeight();
      const spare = spareOf(height, layoutOf(state()));
      const perPixel = (height + spare) / Math.max(height, 1);
      const { top } = element.getBoundingClientRect();
      const pressed = (event.clientY - top) * perPixel;
      const { trackScroll } = state();
      // Off the thumb, the tracks come centred under the pointer.
      if (pressed < trackScroll || pressed > trackScroll + height) {
        scrollTracks(pressed - height / 2);
      }
      const from = state().trackScroll;
      scrolls.start(element, event, null, {
        onEnd: noop,
        onMove: (move) =>
          scrollTracks(from + (move.clientY - event.clientY) * perPixel),
      });
    };
    /** A press in a track's band edits it, before the press does anything else. Returns whether it is locked, and takes no press. */
    const trackPress = (event: PointerEvent, element: HTMLElement) => {
      const { trackNames } = state();
      if (trackNames.length) {
        const { height, top } = element.getBoundingClientRect();
        const rows = rowsOf(state(), height);
        const name = trackNames[trackAt(event.clientY - top, rows)];
        if (name !== undefined && lockedNow(name)) {
          return true;
        }
        if (name !== undefined) {
          setTrack(name, "press", event);
        }
      }
      return false;
    };
    /** Up and down go through the tracks, when there are several. */
    const markerKit = createMarkers<WaveformState>({
      announce,
      change: (markers, reason, event) =>
        changeKey("markers", markers, detailsOf(reason, event)),
      choose: (ranges, reason, event) => {
        const last = ranges.at(-1);
        if (last && state().selectable) {
          chooseAtStart(last, ranges.slice(0, -1), reason, event);
        } else if (last) {
          setAtOnce(last[0], "press", event);
        }
      },
      clickSlop: CLICK_SLOP,
      context,
      cues: () => foundIn(state()).cues,
      drag: (element, event, { end, move }) => {
        if (!pulls.accepts(event, () => dropEdit())) {
          return false;
        }
        pulls.start(element, event, true, {
          onEnd: (lifted, _data, canceled) => {
            firstTouch = null;
            end(lifted, canceled);
          },
          onMove: move,
        });
        return true;
      },
      duration: () => state().duration,
      inert,
      light,
      modHeld,
      reveal: (time, event) => reveal(time, event),
      scrub,
      selections: () =>
        state().selections.length
          ? state().selections
          : [[positionOf(state()), positionOf(state())]],
      setTrack: (name, reason, event) => setTrack(name, reason, event),
      snap: (time, times) => nearestCue(time, times, reach()) ?? time,
      steps: () => state(),
      timeAt: (element, clientX) => valueAt(element, clientX),
      track: trackNow,
      tracks: () => state().trackNames,
    });
    const trackKey = (event: KeyboardEvent) => {
      const { trackNames } = state();
      const by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      const modified =
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
      if (by === undefined || modified || trackNames.length < 2) {
        return false;
      }
      // Past those that are locked.
      const past =
        by > 0
          ? trackNames.slice(editedOf(state()) + 1)
          : trackNames.slice(0, editedOf(state())).reverse();
      const name = past.find((each) => !lockedNow(each));
      if (name !== undefined && setTrack(name, "keyboard", event)) {
        announce(name);
      }
      return true;
    };

    /** `+`, `-` and `0`, which ui-sdk's viewport reads. */
    const zoomKey = (event: KeyboardEvent) => {
      if (!state().zoomable || event.ctrlKey || event.metaKey) {
        return false;
      }
      syncViewport();
      return viewport.keydown(event);
    };

    /** The position a key asks for from `from`, a `stride` at a time, within `[start, end]`. */
    const keyTarget = (
      key: string,
      from: number,
      stride: number,
      [start, end]: Stretch
    ) => {
      const { largeStep } = state();
      return {
        ArrowDown: from - stride,
        ArrowLeft: from - stride,
        ArrowRight: from + stride,
        ArrowUp: from + stride,
        End: end,
        Home: start,
        PageDown: from - largeStep,
        PageUp: from + largeStep,
      }[key];
    };

    /** A window the person moves lets the keys leave it, and follows them; one the app set holds them. */
    const keyBounds = (): Stretch =>
      state().zoomable ? [0, state().duration] : shownOf(state());

    const reveal = (time: number, event?: Event) => {
      if (state().zoomable) {
        showWindow(
          revealed(shownOf(state()), time, state().duration),
          "keyboard",
          event
        );
      }
    };

    /** Shift and a key move the end of the selection that is not held from, as in a text. */
    const extendKey = (event: KeyboardEvent) => {
      if (!event.shiftKey) {
        return false;
      }
      const head = headOf();
      const bounds = keyBounds();
      const target = keyTarget(event.key, head, state().step, bounds);
      if (target === undefined) {
        return false;
      }
      const to = clamp(target, bounds[0], bounds[1]);
      extendTo(to, "keyboard", event);
      reveal(to, event);
      return true;
    };

    /** Alt or Ctrl and the arrows step as in a text: by cue as by word, up and down by sound as by line. */
    const stepKey = (event: KeyboardEvent) => {
      const { nextCue, nextSound, previousCue, previousSound } =
        waveformShortcuts;
      const bySound =
        keyed(event, previousSound, true) || keyed(event, nextSound, true);
      const forward =
        keyed(event, nextCue, true) || keyed(event, nextSound, true);
      const stepping = bySound || forward || keyed(event, previousCue, true);
      if (!(stepping && state().selectable)) {
        return false;
      }
      const { duration } = state();
      const { cues, pauses } = heardOf(state());
      const edges = (bySound ? pauses.flat() : [...cues]).toSorted(
        (a, b) => a - b
      );
      const head = event.shiftKey ? headOf() : positionOf(state());
      const near = (duration / SELECTION_STEPS) * 3;
      const to = forward
        ? (edges.find((time) => time > head + near) ?? duration)
        : (edges.filter((time) => time < head - near).at(-1) ?? 0);
      if (event.shiftKey) {
        extendTo(to, "keyboard", event);
      } else {
        anchor = null;
        select(null, "keyboard", event);
        setAtOnce(to, "keyboard", event);
      }
      reveal(to, event);
      return true;
    };

    /** Asks the engine to take out every range selected. */
    const askRemove = (reason: string, event?: Event) => {
      const edit = removedOf(state().selections, trackNow());
      return edit !== null && askEdit(edit, reason, event);
    };
    const inWords = (verb: string, ranges: readonly Stretch[]) =>
      announce(
        `${verb} ${formatTime(clipLength({ ranges, track: null }), 0.01)}`
      );
    /** Keeps every range selected for a paste: the app hears of it each time, the sound it is of may be another. */
    const askCopy = (reason: string, event?: Event) => {
      const track = trackNow();
      const edit = removedOf(state().selections, track);
      if (edit?.type !== "remove") {
        return false;
      }
      const clip = { ranges: edit.ranges, track };
      if (!changeKey("clip", clip, detailsOf(reason, event))) {
        return false;
      }
      set({ clipped: { clip, of: sampledIn(state(), track) } });
      inWords("Copied", clip.ranges);
      return true;
    };
    const askCut = (reason: string, event?: Event) => {
      const { selections } = state();
      if (!(askCopy(reason, event) && askRemove(reason, event))) {
        return false;
      }
      inWords("Cut", selections);
      return true;
    };
    /** Asks the engine to put the clip in at `times`: every caret, and the start of every range, when left out. */
    const askPaste = (
      reason: string,
      event?: Event,
      times: readonly number[] = state().selections.length
        ? state().selections.map(([start]) => start)
        : [positionOf(state())]
    ) => {
      const { clip } = state();
      const edit = clip && pastedAt(clip, times, trackNow());
      return edit !== null && askEdit(edit, reason, event);
    };
    /** Asks the engine to put a sound from outside in at `at`: a file pasted from the system. */
    const askInsert = (
      sound: { name: string; source: string },
      at: number,
      reason: string,
      event?: Event
    ) =>
      askEdit(
        { ...sound, range: [at, at], track: trackNow(), type: "insert" },
        reason,
        event
      );
    /** A paste from the system with an audio file in it, put in at the first caret or range: the app reads it from its URL. */
    const pasteFiles = (event: ClipboardEvent) => {
      const file = [...(event.clipboardData?.files ?? [])].find(({ type }) =>
        type.startsWith("audio/")
      );
      if (!(file && state().editable) || inert()) {
        return false;
      }
      const [first] = state().selections;
      return askInsert(
        { name: file.name, source: URL.createObjectURL(file) },
        first?.[0] ?? positionOf(state()),
        "paste",
        event
      );
    };
    /** Asks the engine to keep the range selected, alone. */
    const askCrop = (reason: string, event?: Event) => {
      const { selection, selections } = state();
      return (
        selection !== null &&
        selections.length === 1 &&
        askEdit(
          { range: selection, track: trackNow(), type: "crop" },
          reason,
          event
        )
      );
    };
    /** The keys that take what is selected out, copy it, put it elsewhere or keep it alone: a box's time is not theirs. */
    const clipKey = (event: KeyboardEvent) => {
      if (state().dragging || boxOf(state())) {
        return false;
      }
      if (keyed(event, waveformShortcuts.copy)) {
        return askCopy("keyboard", event);
      }
      const asks = {
        crop: askCrop,
        cue: (reason: string, by: Event) =>
          toggleCue(positionOf(state()), SAME_PLACE, reason, by),
        cut: askCut,
        paste: askPaste,
        remove: askRemove,
        silence: openSilence,
      };
      const asked = EDITING.find((name) =>
        keyed(event, waveformShortcuts[name])
      );
      return (
        asked !== undefined &&
        state().editable &&
        asks[asked]("keyboard", event)
      );
    };

    /** In an editor: all of it, none of it, or Shift to extend from the caret. */
    const selectionKey = (event: KeyboardEvent) => {
      if (!state().selectable) {
        return false;
      }
      if (keyed(event, waveformShortcuts.selectAll)) {
        select([0, state().duration], "keyboard", event);
        return true;
      }
      if (keyed(event, waveformShortcuts.addNext)) {
        takeNext("keyboard", event);
        return true;
      }
      if (keyed(event, waveformShortcuts.clear) && state().selections.length) {
        anchor = null;
        // The others go first, then the one that is left.
        if (state().selections.length > 1) {
          choose(activeOf(), [], "keyboard", event);
        } else if (!letOthersGo(event)) {
          select(null, "keyboard", event);
        }
        return true;
      }
      return boxKey(event) || clipKey(event) || extendKey(event);
    };

    /** The arrows, the Page keys, Home and End move the position. */
    const caretKey = (event: KeyboardEvent) => {
      const { largeStep, selectable, step } = state();
      const bounds = keyBounds();
      const target = keyTarget(
        event.key,
        positionOf(state()),
        event.shiftKey ? largeStep : step,
        bounds
      );
      if (target === undefined) {
        return false;
      }
      anchor = null;
      if (selectable) {
        select(null, "keyboard", event);
      }
      const next = toDuration(clamp(target, bounds[0], bounds[1]));
      setAtOnce(next, "keyboard", event);
      reveal(next, event);
      return true;
    };

    /** A press on an edge of the active range: a drag resizes it. */
    const pressEdge = (event: PointerEvent) => {
      if (inert() || heardByAnother(event)) {
        return;
      }
      const surface = surfaces();
      if (event.shiftKey && surface) {
        extendPress(event, surface);
        return;
      }
      const held = selectionOf(state());
      const handle = (event.target as Element | null)?.closest<HTMLElement>(
        "[data-span-edge]"
      );
      if (!(held && surface && handle)) {
        return;
      }
      const edge = handle.dataset.spanEdge === "start" ? "start" : "end";
      if (
        edge === "end" &&
        event.altKey &&
        state().editable &&
        !boxOf(state())
      ) {
        pressLength(event, handle, surface, held);
        return;
      }
      const [from, stays] = edge === "start" ? held : [held[1], held[0]];
      const at = valueAt(surface, event.clientX);
      const fine = modHeld(event);
      set({
        pull: {
          anchor: stays,
          at,
          base: stays,
          beside: othersOf(state()),
          edge,
          fine,
          to: fine ? from : at,
        },
        tolerance: reach(),
      });
      heardUntilRelease(event);
      spans.spanPointerdown(event, "selection");
    };

    return {
      describe: { current: describeAsPercent },
      hover,
      hoverAt: (event: PointerEvent, element: Element) => {
        if (inert()) {
          return;
        }
        over = { clientX: event.clientX, clientY: event.clientY, element };
        readKeys(event);
        watch(element);
        look();
      },
      keyDown: (event: KeyboardEvent) => {
        if (inert()) {
          return false;
        }
        if (pulls.active() && keyed(event, waveformShortcuts.clear)) {
          dropEdit();
          announce("Edit dropped");
          return true;
        }
        return (
          silenceKey(event) ||
          zoomKey(event) ||
          (keyed(event, waveformShortcuts.mark) && markerKit.mark(event)) ||
          trackKey(event) ||
          stepKey(event) ||
          selectionKey(event) ||
          caretKey(event)
        );
      },
      bindSpan: (element: HTMLElement) => spans.bindSpan(element, "selection"),
      bindTrack: (element: HTMLElement, track: string) =>
        spans.bindTrack(element, track),
      clicks: (event: MouseEvent, element: HTMLElement) => {
        const keys = event.shiftKey || event.altKey;
        if (event.detail === 2 && modHeld(event) && !keys) {
          cueClicked(event, element);
          return;
        }
        const line = event.detail < 2 || keys ? null : lineAt(event, element);
        if (line) {
          if (event.detail === 2 && typeof line.under === "number") {
            removePoint(line.under, "double-click", event);
          }
          return;
        }
        if (inert() || !state().selectable || event.detail < 2) {
          return;
        }
        take(
          valueAt(element, event.clientX),
          event.detail === 2 ? fragmentAt : phraseAt,
          event.detail === 2 ? "double-click" : "triple-click",
          event,
          pressOf(event)
        );
      },
      edgeKey: (edge: "end" | "start", event: KeyboardEvent) => {
        const held = selectionOf(state());
        if (!held || inert()) {
          return false;
        }
        if (edge === "end" && lengthKey(event)) {
          return true;
        }
        const at = edge === "start" ? held[0] : held[1];
        const { largeStep, step } = state();
        const stride = event.shiftKey ? largeStep : step;
        const [min, max] = edgeLimits(edge);
        const target = {
          ArrowDown: at - stride,
          ArrowLeft: at - stride,
          ArrowRight: at + stride,
          ArrowUp: at + stride,
          End: max,
          Home: min,
          PageDown: at - largeStep,
          PageUp: at + largeStep,
        }[event.key];
        if (target === undefined) {
          return selectionKey(event);
        }
        moveEdge(edge, target, "keyboard", event);
        return true;
      },
      crossfade: (edge: WaveformFadeEdge, length: number) =>
        askFade(edge, length, true, state().fadeCurve),
      editKey,
      fade: (
        edge: WaveformFadeEdge,
        length: number,
        curve: WaveformFadeCurve = state().fadeCurve
      ) => askFade(edge, length, false, curve),
      pitch: (semitones: number) => {
        const range = editedStretch();
        if (!(Number.isFinite(semitones) && semitones !== 0)) {
          throw new Error(
            `A pitch is so many semitones, from -${MOST_PITCH} to ${MOST_PITCH}, and not 0.`
          );
        }
        const edit: WaveformEdit = {
          range,
          semitones: clamp(semitones, -MOST_PITCH, MOST_PITCH),
          track: trackNow(),
          type: "pitch",
        };
        return !inert() && askEdit(acrossOf(edit), "imperative");
      },
      gain: (asked: number) => {
        const range = editedStretch();
        const edit = Number.isFinite(asked)
          ? overAll(leveled(range, gainOf(asked)), otherRanges())
          : null;
        if (!edit) {
          throw new Error(
            `A gain is in decibels, from ${LEAST_GAIN} to ${MOST_GAIN}, and not 0.`
          );
        }
        return !inert() && askEdit(edit, "imperative");
      },
      ...markerKit.api,
      footKey,
      pressFoot,
      pressTrackScroll,
      scrollTracks: (to: number) => {
        if (!Number.isFinite(to)) {
          throw new Error(
            "The tracks scroll to so many pixels from their top."
          );
        }
        return !inert() && scrollTracks(to);
      },
      soloTrack: (name: string) => soloTrack(name, "imperative"),
      toggleTrack,
      updateTrack: (name: string, change: WaveformTrackSettings) =>
        setTrackSettings(name, change, "imperative"),
      markerKit,
      copySelection: () => {
        stretchesHeld();
        return !inert() && askCopy("imperative");
      },
      cropSelection: () => {
        wholeStretch();
        if (state().selections.length > 1) {
          throw new Error(
            "Several ranges are selected: select the one to keep."
          );
        }
        return !inert() && askCrop("imperative");
      },
      cutSelection: () => {
        wholeStretch();
        return !inert() && askCut("imperative");
      },
      insertAudio: (source: string, time?: number) => {
        need("editable");
        if (typeof source !== "string" || !source) {
          throw new Error("A sound to put in is its URL.");
        }
        if (!(time === undefined || Number.isFinite(time))) {
          throw new Error(
            "A sound is put in at a time, in the duration's units."
          );
        }
        const name = source.split("/").at(-1) ?? source;
        return (
          !inert() &&
          askInsert(
            { name, source },
            time === undefined ? positionOf(state()) : toDuration(time),
            "imperative"
          )
        );
      },
      pasteFiles,
      paste: (time?: number) => {
        need("editable");
        need("selectable");
        if (!state().clip) {
          throw new Error("Nothing was copied: use copySelection first.");
        }
        if (!(time === undefined || Number.isFinite(time))) {
          throw new Error("A paste is at a time, in the duration's units.");
        }
        return (
          !inert() &&
          askPaste(
            "imperative",
            undefined,
            time === undefined ? undefined : [toDuration(time)]
          )
        );
      },
      removeSelection: () => {
        wholeStretch();
        return !inert() && askRemove("imperative");
      },
      move: (
        to: number,
        {
          copy = false,
          into,
          over: onto = false,
        }: Partial<WaveformMoveWay> & { into?: string | null } = {}
      ) => {
        const range = wholeStretch();
        if (!Number.isFinite(to)) {
          throw new Error("A move is to a time, where the selection starts.");
        }
        if (into !== undefined) {
          return moveInto(range, to, copy, into);
        }
        const way = { copy, over: onto };
        const edit = movedTo(range, to, state().duration, way, trackNow());
        if (!edit) {
          throw new Error("The selection starts there already.");
        }
        return !inert() && askEdit(edit, "imperative");
      },
      selectAcross: (names: readonly string[] | null) => {
        const { trackNames } = state();
        const track = trackNow();
        if (names === null) {
          setAcross(null);
          return true;
        }
        if (!Array.isArray(names)) {
          throw new Error(
            "selectAcross takes a list of tracks' names, or null for the one edited alone."
          );
        }
        const unknown = names.find((name) => !trackNames.includes(name));
        if (unknown !== undefined) {
          throw new Error(
            `No track "${unknown}". Tracks: ${trackNames.join(", ")}.`
          );
        }
        if (track === null || !names.includes(track)) {
          throw new Error(
            `A selection across tracks runs through ${track}, the one edited.`
          );
        }
        if (!selectionOf(state())) {
          throw new Error("Select a range first: a caret is in one track.");
        }
        const kept = trackNames.filter(
          (name) => names.includes(name) && !lockedNow(name)
        );
        setAcross(kept.length > 1 ? kept : null);
        return kept.length > 1;
      },
      pointEdit: (handle: WaveformEditHandle, on: boolean, focus = false) => {
        const { editing, pointed } = state();
        if (focus && !on && editing === handle && !pulls.active()) {
          dropEdit();
        }
        if (!focus) {
          overHandle = on;
        }
        if (on ? pointed !== handle : pointed === handle) {
          set({ pointed: on ? handle : null });
          look();
        }
      },
      leaveEdge: () => {
        if (state().editing === "length" && !pulls.active()) {
          dropEdit();
        }
      },
      insertSilence: (length: number) => {
        need("selectable");
        need("editable");
        if (!(Number.isFinite(length) && length > 0)) {
          throw new Error("A silence is in seconds, more than 0.");
        }
        const at = positionOf(state());
        const edit = lengthenedTo([at, at], at + length, "trim", trackNow());
        return edit !== null && !inert() && askEdit(edit, "imperative");
      },
      resize: (length: number, mode?: WaveformLengthMode) => {
        const range = wholeStretch();
        const way = mode ?? state().lengthMode;
        if (!(Number.isFinite(length) && length >= 0)) {
          throw new Error("A length is in seconds, 0 or more.");
        }
        if (!LENGTH_MODES.includes(way)) {
          throw new Error(
            `No length mode "${way}". Modes: ${LENGTH_MODES.join(", ")}.`
          );
        }
        const to = range[0] + length;
        const edit = lengthenedTo(range, to, way, trackNow());
        if (!edit) {
          throw new Error("The selection is that long already.");
        }
        if (Math.abs(edit.to - to) > 1e-9) {
          const [start, end] = range;
          throw new Error(
            `A ${way} goes from ${formatTime((end - start) / 4, 0.01)} to ${formatTime((end - start) * 4, 0.01)} long.`
          );
        }
        return !inert() && askEdit(edit, "imperative");
      },
      setLengthMode: (
        mode: WaveformLengthMode,
        reason?: string,
        event?: Event
      ) => {
        need("editable");
        return setLengthMode(mode, reason, event);
      },
      cueKey,
      addCue: (time: number) => {
        need("selectable");
        need("editable");
        const at = Number.isFinite(time) ? toDuration(time) : null;
        const near =
          at === null
            ? null
            : nearestCue(at, foundIn(state()).cues, SAME_PLACE);
        if (at === null || near !== null) {
          throw new Error(
            near === null
              ? "A cue is at a time, in seconds."
              : `There is a cue at ${near}.`
          );
        }
        return !inert() && askCueAt(at, true, "imperative");
      },
      removeCue: (time: number) => {
        need("selectable");
        need("editable");
        const near = nearestCue(
          time,
          foundIn(state()).cues,
          Number.POSITIVE_INFINITY
        );
        if (near === null || !(Math.abs(near - time) <= 1e-3)) {
          throw new Error(
            near === null
              ? "There is no cue to remove here."
              : `No cue at ${time}. The nearest is at ${near}.`
          );
        }
        return !inert() && askCueAt(near, false, "imperative");
      },
      moveCue: (from: number, to: number) => {
        need("selectable");
        need("editable");
        const cues = cuesHeld(state());
        const near = nearestCue(from, cues, Number.POSITIVE_INFINITY);
        if (near === null || !(Math.abs(near - from) <= 1e-3)) {
          throw new Error(
            near === null
              ? "There is no cue to move here."
              : `No cue at ${from}. The nearest is at ${near}.`
          );
        }
        const room = roomOf(near, cues, endOf(state(), editedOf(state())));
        const edit = Number.isFinite(to)
          ? warpedTo(room, to, trackNow())
          : null;
        if (!edit) {
          throw new Error(
            `The cue at ${near} goes between ${room.range.join(" and ")}, and not where it is.`
          );
        }
        return !inert() && askCue(edit, "imperative");
      },
      pointCue: (on: boolean) => {
        cueKeyed = on;
        if (!on && state().editing === "cue" && !pulls.active()) {
          dropEdit();
        }
        set({ cue: on ? (cueOf(state())?.cue ?? null) : null });
      },
      typeCue: (time: number) => {
        if (!inert()) {
          nudgeCue(() => time);
        }
      },
      lineKey,
      pointLine: (on: boolean) => {
        if (on) {
          set({
            gainPoint: lineShown(state())?.length ? pointOf(state()) : null,
          });
          return;
        }
        if (state().editing === "gain-line" && !pulls.active()) {
          dropEdit();
        }
        set({ gainPoint: null });
        look();
      },
      removeGainPoint: (time: number) => {
        const index = samePoint(editedLine(), time);
        if (index < 0) {
          throw new Error(
            `No point at ${time}. Points: ${editedLine()
              .map((point) => point[0])
              .join(", ")}.`
          );
        }
        return !inert() && removePoint(index, "imperative");
      },
      setGainLine: (points: readonly WaveformGainPoint[]) => {
        editedLine();
        const next = points.map(([time, db]) => asPoint(time, db));
        return (
          !inert() &&
          askLine(lineOf(next, state().duration), null, "imperative")
        );
      },
      putGainPoint: (time: number, db: number) => {
        const points = editedLine();
        const point = asPoint(time, db);
        const index = samePoint(points, point[0]);
        const next =
          index < 0
            ? withPoint(points, point).points
            : points.with(index, point);
        return !inert() && askLine(next, null, "imperative");
      },
      typeLine: (db: number) => {
        const points = lineShown(state());
        const index = pointOf(state());
        const point = points?.[index];
        if (points && point && !inert()) {
          draftLine(points.with(index, [point[0], lineGain(db)]), index);
        }
      },
      pressEdit,
      setFadeCurve: (
        curve: WaveformFadeCurve,
        reason?: string,
        event?: Event
      ) => {
        need("editable");
        return setFadeCurve(curve, reason, event);
      },
      typeEdit: (handle: WaveformEditHandle, value: number) => {
        if (!inert()) {
          draftEdit(handle, value);
        }
      },
      pressEdge,
      pressOther: (event: PointerEvent) => {
        const { time } =
          (event.target as Element | null)?.closest<HTMLElement>("[data-time]")
            ?.dataset ?? {};
        const other = othersOf(state()).find(
          (each) => !isCaret(each) && String(each[0]) === time
        );
        if (inert() || heardByAnother(event) || !other) {
          return;
        }
        if (!event.shiftKey) {
          activate(other, event);
        }
        pressEdge(event);
      },
      pressRuler: (event: PointerEvent, element: HTMLElement) => {
        if (
          inert() ||
          !state().selectable ||
          event.button !== 0 ||
          heardByAnother(event)
        ) {
          return;
        }
        if (event.shiftKey) {
          extendPress(event, element);
          return;
        }
        if (event.altKey) {
          addPress(event, element);
          return;
        }
        set({ tolerance: reach() });
        const pressed = valueAt(element, event.clientX);
        const at = toDuration(snapped(pressed));
        pullFrom(event, pressed, at);
        heardUntilRelease(event);
        setAtOnce(at, "press", event);
        keepCaret(at, event);
        anchor = at;
        light(at);
        scrub(at);
        spans.trackPointerdown(event, "ruler");
      },
      select,
      typeEdge: (edge: "end" | "start", time: number, event: Event) =>
        moveEdge(edge, time, "input-change", event),
      leave,
      scrollKey: (event: KeyboardEvent) => {
        if (inert() || !state().zoomable) {
          return false;
        }
        const [start, end] = shownOf(state());
        const page = end - start;
        const target = {
          ArrowDown: start - page / 10,
          ArrowLeft: start - page / 10,
          ArrowRight: start + page / 10,
          ArrowUp: start + page / 10,
          End: state().duration,
          Home: 0,
          PageDown: start - page,
          PageUp: start + page,
        }[event.key];
        if (target === undefined) {
          return false;
        }
        scrollTo(target, "keyboard", event);
        return true;
      },
      scrollPress: (event: PointerEvent, element: HTMLElement) => {
        if (
          inert() ||
          !state().zoomable ||
          event.button !== 0 ||
          !scrolls.accepts(event)
        ) {
          return;
        }
        const rect = element.getBoundingClientRect();
        const perPixel = () => state().duration / Math.max(rect.width, 1);
        const pressed = (event.clientX - rect.left) * perPixel();
        const [from, to] = shownOf(state());
        // Off the thumb, the window comes centred under the pointer, and the drag goes on from there.
        if (pressed < from || pressed > to) {
          scrollTo(pressed - (to - from) / 2, "press", event);
        }
        const [origin] = shownOf(state());
        const startX = event.clientX;
        scrolls.start(element, event, null, {
          onEnd: () => undefined,
          onMove: (move) =>
            scrollTo(
              origin + (move.clientX - startX) * perPixel(),
              "drag",
              move
            ),
        });
      },
      scrollTo,
      levelKey: (event: KeyboardEvent) => {
        if (inert() || !state().zoomable) {
          return false;
        }
        const [low, high] = verticalShown();
        const span = high - low;
        const middle = (low + high) / 2;
        const target = {
          ArrowDown: middle - span / 10,
          ArrowLeft: middle - span / 10,
          ArrowRight: middle + span / 10,
          ArrowUp: middle + span / 10,
          End: 1,
          Home: spectral() ? 0 : -1,
          PageDown: middle - span,
          PageUp: middle + span,
        }[event.key];
        if (target !== undefined) {
          scrollLevelsTo(target, "keyboard", event);
          return true;
        }
        levelRow =
          context.element("level-ruler")?.querySelector(LEVEL_ROW) ?? null;
        syncLevels();
        return levelViews.keydown(event);
      },
      followEdges: edgeScroll.bind,
      levelPress: (event: PointerEvent, row: HTMLElement) => {
        if (inert() || !state().zoomable) {
          return;
        }
        // A second finger pinches on the row the first one holds.
        if (event.isPrimary || event.pointerType !== "touch") {
          levelRow = row;
          syncLevels();
        }
        levelViews.pointerdown(event);
      },
      levelWheel: (event: WheelEvent, row: HTMLElement) => {
        if (inert() || !state().zoomable) {
          return false;
        }
        if (event.ctrlKey || event.metaKey) {
          levelRow = row;
          syncLevels();
          levelViews.wheel(event);
          return true;
        }
        const moved = scrollLevels(
          event.deltaY * (WHEEL_UNIT[event.deltaMode] ?? 1),
          row.getBoundingClientRect().height,
          event
        );
        if (moved) {
          event.preventDefault();
        }
        return moved;
      },
      scrollLevelsTo,
      showAllLevels,
      wheel: (event: WheelEvent) => {
        if (inert() || !state().zoomable) {
          return false;
        }
        syncViewport();
        const unit = WHEEL_UNIT[event.deltaMode] ?? 1;
        if (event.ctrlKey || event.metaKey) {
          // ui-sdk zooms under the pointer, and takes a trackpad's pinch.
          viewport.wheel(event);
          return true;
        }
        const across = Math.abs(event.deltaX) > Math.abs(event.deltaY);
        // With the levels zoomed in there is more above and below, which up and down go to.
        if (!across && verticalZoomed()) {
          const [row] = rowsOf(
            state(),
            surfaces()?.getBoundingClientRect().height ?? 0
          );
          event.preventDefault();
          return scrollLevels(event.deltaY * unit, row?.[1] ?? 0, event);
        }
        // Up and down scrolls time too, as an audio editor does; with nothing to scroll, the page keeps the wheel.
        if (
          !across &&
          state().tracks.length > 1 &&
          spareOf(surfaceHeight(), layoutOf(state())) > 0
        ) {
          event.preventDefault();
          return scrollTracks(state().trackScroll + event.deltaY * unit);
        }
        const delta = across ? event.deltaX : event.deltaY;
        const [start, end] = shownOf(state());
        const moved = scrollTo(
          start +
            ((delta * unit) / Math.max(surfaceWidth(), 1)) * (end - start),
          "wheel",
          event
        );
        if (moved) {
          event.preventDefault();
        }
        return moved;
      },
      position,
      pressSeek: (event: PointerEvent, element: HTMLElement) => {
        if (
          handedToPinch(event) ||
          inert() ||
          heardByAnother(event) ||
          event.button !== 0 ||
          !gestures.accepts(event, (stale) => finish(stale, event))
        ) {
          return;
        }
        if (trackPress(event, element)) {
          return;
        }
        if (
          pressBox(event, element) ||
          pressCue(event, element) ||
          pressLine(event, element)
        ) {
          return;
        }
        const gesture: SeekGesture = {
          anchor: 0,
          changed: false,
          kind: "seek",
          moved: false,
          selected: null,
        };
        if (state().selectable && pressedInEditor(event, element, gesture)) {
          return;
        }
        // Shift selects a stretch, as in an audio editor, when the app listens for it; a plain press seeks.
        if (event.shiftKey && options().onSelectionChange) {
          gesture.kind = "select";
          gesture.anchor = valueAt(element, event.clientX);
          set({ dragging: true });
          gestures.start(element, event, gesture, {
            onEnd: (end) => finish(gesture, end),
            onMove: (move) => {
              const at = valueAt(element, move.clientX);
              const range = [
                Math.min(gesture.anchor, at),
                Math.max(gesture.anchor, at),
              ] as const;
              const canceled = dispatch(context, "onSelectionChange", range, {
                event: move,
                reason: "drag",
              });
              if (!canceled) {
                gesture.changed = true;
                gesture.selected = range;
              }
            },
          });
          return;
        }
        dragCaret(event, element, gesture);
      },
      regionFor: (props: RegionProps | RegionPartProps, owner = false) => {
        const name = String(props.region);
        let record = records.get(name);
        if (!record) {
          record = createRecord(name, props as RegionProps);
          records.set(name, record);
          // Not at once: a framework may ask while it renders.
          queueMicrotask(bump);
        } else if (owner) {
          // The region is told the props of its newest render.
          record.props = props as RegionProps;
          if (!record.dragging) {
            record.latest = null;
          }
          // A controlled region that moved is news to the parts that draw it from the record, its edges' inputs: a framework that does not draw them again with it would show them one move behind.
          const [start, end] = record.held();
          const known = state().regions[name];
          if (known && (known[0] !== start || known[1] !== end)) {
            queueMicrotask(bump);
          }
        }
        return record.handle;
      },
      aim: (time: number, level?: number, channel?: number) => {
        need("selectable");
        if (!inert()) {
          askedAim = {
            channel: level === undefined ? null : (channel ?? null),
            frequency: spectral() ? (level ?? null) : null,
            level: spectral() ? null : (level ?? null),
            time: toDuration(time),
          };
          look();
        }
      },
      clearAim: () => {
        askedAim = null;
        look();
      },
      addCaret: (time: number) => {
        need("selectable");
        if (!inert()) {
          addCaretAt(toDuration(time), "imperative");
        }
      },
      addNext: () => {
        need("selectable");
        if (!inert()) {
          takeNext("imperative");
        }
      },
      addSelection: (range: Stretch) => {
        need("selectable");
        const stretch = stretchOf(range);
        if (!inert()) {
          // A range beside others is of time alone.
          setBandTo(null, "imperative");
          chooseAtStart(stretch, state().selections, "imperative");
        }
      },
      clearSelection: () => {
        need("selectable");
        if (!inert()) {
          select(null, "imperative");
        }
      },
      extendSelection: (time: number) => {
        need("selectable");
        if (!inert()) {
          extendTo(toDuration(time), "imperative");
        }
      },
      selectFragment: (time: number) => takeAsked(time, fragmentAt),
      selectPhrase: (time: number) => takeAsked(time, phraseAt),
      setTrack,
      setLevels: (levels: WaveformLevels) => {
        need("zoomable");
        const [low, high] = Array.isArray(levels) ? levels : [];
        if (
          !(typeof low === "number" && typeof high === "number" && high > low)
        ) {
          throw new Error(
            "Levels are [low, high] in sample values, low under high: [-1, 1] is full scale."
          );
        }
        return showLevels(shownLevels([low, high]), "imperative");
      },
      bandKey,
      removeBand: () => {
        editedBox();
        return askBox("band", "imperative");
      },
      repairBand: () => {
        editedBox();
        return askBox("repair", "imperative");
      },
      clearBand: () => {
        need("selectable");
        return !inert() && setBandTo(null, "imperative");
      },
      selectBox: (range: Stretch, band: WaveformBand) => {
        need("selectable");
        const stretch = stretchOf(range);
        const kept = bandAsked(band);
        return (
          !inert() &&
          chooseBoxes([{ band: kept, range: stretch }], "imperative")
        );
      },
      addBox: (range: Stretch, band: WaveformBand) => {
        need("selectable");
        const added = { band: bandAsked(band), range: stretchOf(range) };
        return (
          !inert() && chooseBoxes([...boxesOf(state()), added], "imperative")
        );
      },
      setBoxes: (boxes: readonly WaveformBox[]) => {
        need("selectable");
        const asked = boxes.map(({ band, range }) => ({
          band: bandAsked(band),
          range: stretchOf(range),
        }));
        return !inert() && chooseBoxes(asked, "imperative");
      },
      setBand: (band: WaveformBand | null) => {
        need("selectable");
        if (band === null) {
          return setBandTo(null, "imperative");
        }
        const kept = bandAsked(band);
        if (!selectionOf(state())) {
          throw new Error(
            "A band goes with a time range: select one first, or use selectBox."
          );
        }
        return !inert() && setBandTo(kept, "imperative");
      },
      setFrequencies: (frequencies: WaveformFrequencies) => {
        need("zoomable");
        const [low, high] = Array.isArray(frequencies) ? frequencies : [];
        if (
          !(
            typeof low === "number" &&
            typeof high === "number" &&
            low >= 0 &&
            high <= 1 &&
            high > low
          )
        ) {
          throw new Error(
            "Frequencies are [low, high], shares of the axis from 0 at its floor to 1 at half the sample rate, low under high."
          );
        }
        if (!spectral()) {
          throw new Error(
            'The frequencies are a spectrogram\'s: set the view to "spectrogram" first.'
          );
        }
        return showLevels(shownFrequencies([low, high]), "imperative");
      },
      setFrequencyScale: (scale: WaveformFrequencyScale) => {
        if (!FREQUENCY_SCALES.includes(scale)) {
          throw new Error(
            `No frequency scale "${scale}". Scales: ${FREQUENCY_SCALES.join(", ")}.`
          );
        }
        return (
          scale !== state().frequencyScale &&
          changeKey("frequencyScale", scale, detailsOf("imperative"))
        );
      },
      setWaveLook: (asked: Partial<WaveformWaveLook>) => {
        const refused = lookRefused(asked, WAVE_LOOKS);
        if (refused) {
          throw new Error(refused);
        }
        const next = waveLookOf({ ...state().waveLook, ...asked });
        return (
          !sameLook(next, state().waveLook) &&
          changeKey("waveLook", next, detailsOf("imperative"))
        );
      },
      setFrameLook: (asked: Partial<WaveformFrameLook>) => {
        const refused = lookRefused(asked, FRAME_LOOKS);
        if (refused) {
          throw new Error(refused);
        }
        const next = frameLookOf({ ...state().frameLook, ...asked });
        return (
          !sameLook(next, state().frameLook) &&
          changeKey("frameLook", next, detailsOf("imperative"))
        );
      },
      setGuides: (guides: readonly WaveformGuide[]) => {
        const { duration, guides: before, trackNames } = state();
        const room = { duration, top: nyquistOf(state()), tracks: trackNames };
        for (const guide of guides) {
          const refused = guideRefused(guide, room);
          if (refused) {
            throw new Error(refused);
          }
        }
        return (
          Boolean(guides.length || before.length) &&
          changeKey("guides", guides, detailsOf("imperative"))
        );
      },
      setSpectrogramLook: (asked: Partial<WaveformSpectrogramLook>) => {
        const refused = lookRefused(asked);
        if (refused) {
          throw new Error(refused);
        }
        const next = lookOf({ ...state().spectrogramLook, ...asked });
        return (
          !sameLook(next, state().spectrogramLook) &&
          changeKey("spectrogramLook", next, detailsOf("imperative"))
        );
      },
      setView: (view: WaveformViewKind) => {
        if (!VIEW_KINDS.includes(view)) {
          throw new Error(
            `No view "${view}". Views: ${VIEW_KINDS.join(", ")}.`
          );
        }
        return (
          view !== state().view &&
          changeKey("view", view, detailsOf("imperative"))
        );
      },
      setRange: (range: Stretch) => {
        need("zoomable");
        const { duration } = state();
        const [start, end] = stretchOf(range);
        const length = Math.max(end - start, duration / mostZoom());
        return showWindow(windowAt(start, length, duration), "imperative");
      },
      showAll: () => {
        need("zoomable");
        return showWindow([0, state().duration], "imperative");
      },
      setRegion: (name: string, range: WaveformRegionValue) => {
        const record = records.get(name);
        if (!record) {
          const known = [...records.keys()].join(", ") || "none";
          throw new Error(`No region "${name}". Regions: ${known}.`);
        }
        record.moveTo(stretchOf(range), new Event("change"));
      },
      setSelection: (range: Stretch) => {
        need("selectable");
        const stretch = stretchOf(range);
        const { band } = state();
        if (band && !inert()) {
          chooseBoxes([{ band, range: stretch }], "imperative");
        } else if (!inert()) {
          chooseAtStart(stretch, [], "imperative");
        }
      },
      setSelections: (list: readonly Stretch[]) => {
        need("selectable");
        const all = list.map((each) =>
          isCaret(each)
            ? ([toDuration(each[0]), toDuration(each[0])] as const)
            : stretchOf(each)
        );
        const active = all.pop();
        if (inert()) {
          return;
        }
        if (active) {
          chooseAtStart(active, all, "imperative");
        } else {
          select(null);
        }
      },
      setValue: (value: number, event?: Event) => {
        if (!inert()) {
          setAtOnce(
            toDuration(value),
            "input-change",
            event ?? new Event("change")
          );
          keepCaret(toDuration(value), event);
        }
      },
      typeAt: (value: number, event: Event) => {
        if (!inert()) {
          setAtOnce(toDuration(value), "input-change", event);
          keepCaret(toDuration(value), event);
        }
      },
      value: () => positionOf(state()),
    };
  },
  // The agent reads these keys of the state: `duration` is what a time is between.
  controlled: [
    "value",
    "duration",
    "range",
    "levels",
    "track",
    "trackNames",
    "view",
    "frequencyScale",
    "spectrogramLook",
    "waveLook",
    "frameLook",
    "clipping",
    "frequencies",
    "band",
    "boxes",
    "gainLine",
    "clip",
    "guides",
    "markers",
    "marker",
    "selection",
    "selections",
    "across",
    "take",
    "regions",
    "aim",
    "edit",
    "fadeCurve",
    "lengthMode",
    "trackSettings",
    "trackScroll",
    "picture",
  ],
  live: ["viewport", "levelView"],
  name: "waveform",
  options: {
    controller: "value",
    defaultFadeCurve: "string",
    defaultLengthMode: "string",
    defaultTrack: "string",
    defaultValue: "number",
    disabled: "boolean",
    duration: "number",
    editable: "boolean",
    fadeCurve: "string",
    lengthMode: "string",
    defaultTrackSettings: "value",
    onTrackSettingsChange: "callback",
    trackSettings: "value",
    gainLine: "value",
    largeStep: "number",
    levels: "value",
    levelUnit: "string",
    loading: "boolean",
    name: "string",
    onRegionChange: "callback",
    onRegionCommitted: "callback",
    cues: "value",
    defaultLevels: "value",
    defaultRange: "value",
    defaultSelection: "value",
    defaultSelections: "value",
    onAudition: "callback",
    onEdit: "callback",
    onFadeCurveChange: "callback",
    onLengthModeChange: "callback",
    onScrub: "callback",
    pauses: "value",
    selectable: "boolean",
    selection: "value",
    selections: "value",
    onLevelsChange: "callback",
    onRangeChange: "callback",
    onSelectionChange: "callback",
    onSelectionCommitted: "callback",
    onSelectionsChange: "callback",
    onTrackChange: "callback",
    onValueChange: "callback",
    onValueCommit: "callback",
    channels: "value",
    paint: "value",
    range: "value",
    source: "value",
    step: "number",
    track: "string",
    tracks: "value",
    recording: "value",
    notes: "value",
    value: "number",
    band: "value",
    boxes: "value",
    defaultBoxes: "value",
    onBoxesChange: "callback",
    defaultBand: "value",
    defaultFrequencies: "value",
    onBandChange: "callback",
    defaultFrequencyScale: "string",
    defaultView: "string",
    frequencies: "value",
    frequencyScale: "string",
    onFrequenciesChange: "callback",
    onFrequencyScaleChange: "callback",
    defaultSpectrogramLook: "value",
    onSpectrogramLookChange: "callback",
    spectrogramLook: "value",
    clip: "value",
    defaultClip: "value",
    onClipChange: "callback",
    defaultMarkers: "value",
    markers: "value",
    onMarkersChange: "callback",
    defaultGuides: "value",
    guides: "value",
    onGuidesChange: "callback",
    defaultWaveLook: "value",
    onWaveLookChange: "callback",
    waveLook: "value",
    defaultFrameLook: "value",
    frameLook: "value",
    onFrameLookChange: "callback",
    onViewChange: "callback",
    view: "string",
    zoomable: "boolean",
  },
  slots: (slot) => {
    /** A part that follows the region named in its props. */
    const regionState = (api: WaveformApi, props: object) =>
      api.regionFor(props as RegionProps).getSnapshot();

    /** A button over a track's row: pressed while the track is muted, or locked. */
    const trackToggle = (toggle: "lock" | "mute" | "solo") =>
      slot<{ value: string }, WaveformPublicState>({
        attrs: (state: WaveformState, { props }) => {
          const index = state.trackNames.indexOf(props.value);
          const { trackNames: names, trackSettings: settings } = state;
          const { locked, muted } = settings[props.value] ?? {};
          const pressed = {
            lock: locked,
            mute: muted,
            solo: names.length > 1 && isAlone(settings, names, props.value),
          }[toggle];
          return {
            ...stateAttrs(state),
            "aria-label": `${TOGGLE_WORDS[toggle]} ${props.value}`,
            "aria-pressed": String(Boolean(pressed)),
            disabled: state.disabled ? "" : undefined,
            hidden: index < 0 ? "" : undefined,
            style: css({
              height: `${TRACK_HEAD}px`,
              position: "absolute",
              top: trackPlace(Math.max(index, 0), layoutOf(state)).head,
            }),
            type: "button",
          };
        },
        on: {
          click: (event, { api, props }) =>
            api.toggleTrack(props.value, toggle, event),
        },
        props: { value: "string" },
        state: (state: WaveformState) => publicState(state),
      });

    const edgeSlot = (edge: "end" | "start") =>
      slot<RegionPartProps, RegionPublicState>({
        attrs: (_state: WaveformState, { api, props }) => {
          const view = regionState(api, props);
          return {
            "data-disabled": view.disabled ? "" : undefined,
            "data-dragging": view.dragging ? "" : undefined,
            "data-edge": edge,
            "data-region": String(props.region),
            style: css({ "touch-action": "none" }),
          };
        },
        on: {
          pointerdown: (event, { api, el, props }) => {
            if (event.button !== 0) {
              return;
            }
            // The press stops here, so the control underneath takes no seek.
            event.stopPropagation();
            const handle = api.regionFor(props);
            if (!el || handle.getSnapshot().disabled) {
              return;
            }
            event.preventDefault();
            el.querySelector<HTMLInputElement>('input[type="range"]')?.focus({
              preventScroll: true,
            });
            const regionEl = el.closest<HTMLElement>(
              '[data-slot="waveform-region"]'
            );
            handle.press(edge, event, el, trackOf(regionEl));
          },
        },
        props: { getAriaValueText: "value", region: "key" },
        state: (state: WaveformState, { api, props }) => ({
          ...publicState(state),
          value: regionState(api, props).value,
        }),
      });

    const edgeInputSlot = (edge: "end" | "start") =>
      slot<RegionPartProps>({
        attrs: (state: WaveformState, { api, props }) => {
          const handle = api.regionFor(props);
          const view = handle.getSnapshot();
          const current = edge === "start" ? view.value[0] : view.value[1];
          const [min, max] = handle.edgeRange(edge);
          return {
            "aria-valuetext": (props.getAriaValueText ?? describeAsPercent)(
              current,
              state.duration
            ),
            disabled: view.disabled ? "" : undefined,
            max: String(max),
            min: String(min),
            step: "any",
            style: css(hiddenInput),
            type: "range",
            value: String(current),
          };
        },
        on: {
          change: (event, { api, el, props }) =>
            api
              .regionFor(props)
              .typeAt(edge, Number((el as HTMLInputElement).value), event),
          keydown: (event, { api, props }) => {
            if (api.regionFor(props).keyDown(edge, event)) {
              event.preventDefault();
            }
          },
        },
        props: { getAriaValueText: "value", region: "key" },
      });

    /** An edge of the selection: a handle `createSpans` resizes from. */
    const selectionEdge = (edge: "end" | "start") =>
      slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "data-edge": edge,
          "data-span-edge": edge,
          style: css({ "pointer-events": "auto", "touch-action": "none" }),
        }),
        on: {
          pointerdown: (event, { api, el }) => {
            if (event.button !== 0) {
              return;
            }
            // The press stops here, so the surface underneath takes no caret.
            event.stopPropagation();
            el?.querySelector<HTMLInputElement>('input[type="range"]')?.focus({
              preventScroll: true,
            });
            api.pressEdge(event);
            event.preventDefault();
          },
        },
        state: (state: WaveformState) => publicState(state),
      });

    const selectionInput = (edge: "end" | "start") =>
      slot<{ getAriaValueText?: DescribeValue }>({
        attrs: (state: WaveformState, { props }) => {
          const [start, end] = selectionOf(state) ?? [0, 0];
          const current = edge === "start" ? start : end;
          return {
            "aria-valuetext": (props.getAriaValueText ?? describeAsPercent)(
              current,
              state.duration
            ),
            "aria-keyshortcuts":
              edge === "end" && state.editable
                ? "Alt+ArrowLeft Alt+ArrowRight Alt+Space Enter"
                : undefined,
            disabled: state.disabled ? "" : undefined,
            max: String(edge === "start" ? end : state.duration),
            min: String(edge === "start" ? 0 : start),
            step: "any",
            style: css(hiddenInput),
            type: "range",
            value: String(current),
          };
        },
        on: {
          blur: (_event, { api }) => api.leaveEdge(),
          change: (event, { api, el }) =>
            api.typeEdge(edge, Number((el as HTMLInputElement).value), event),
          keydown: (event, { api }) => {
            if (api.edgeKey(edge, event)) {
              event.preventDefault();
            }
          },
        },
        props: { getAriaValueText: "value" },
      });

    /** Where a handle is over what is selected: a level's in its middle, at the top of its band, a fade's where the fade ends, inside it whatever its width. */
    const handlePlace = (state: WaveformState, handle: PulledHandle) => {
      if (handle === "gain") {
        return { left: "50%", top: boxTop(state) };
      }
      const [start, end] = selectionShown(state) ?? [0, 1];
      const share = ((editAt(state, handle) - start) / (end - start)) * 100;
      return {
        left: `${share}%`,
        transform: handle === "fade-out" ? "translateX(-100%)" : undefined,
      };
    };
    const describable = (state: WaveformState) =>
      state.editable && selectionOf(state) !== null;
    // A box's fades would be the whole time range's, not its band's: it has its level alone.
    const handled = (state: WaveformState, handle: WaveformEditHandle) =>
      describable(state) &&
      (handle === "gain" ? !state.boxing : boxOf(state) === null);

    /** A handle an edit of the selection is dragged from, with its curve drawn in it for a fade's. */
    const editHandle = (handle: PulledHandle) =>
      slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => {
          // The pill gives way to a fade's handle, which goes through where it is, and all of them to a move.
          const covered =
            state.editing === "move" ||
            (handle === "gain" &&
              (state.editing === "fade-in" || state.editing === "fade-out"));
          return {
            ...stateAttrs(state),
            "data-curve": handle === "gain" ? undefined : state.fadeCurve,
            "data-editing": state.editing === handle ? "" : undefined,
            hidden: handled(state, handle) && !covered ? undefined : "",
            style: css({
              ...handlePlace(state, handle),
              "pointer-events": "auto",
              position: "absolute",
              "touch-action": "none",
            }),
          };
        },
        bind: (el, part) => {
          if (handle === "gain") {
            return noop;
          }
          const edge = fadeEdge(handle);
          const svg = el.ownerDocument.createElementNS(SVG, "svg");
          svg.setAttribute("aria-hidden", "true");
          svg.setAttribute("viewBox", "-4 -4 18 18");
          const path = el.ownerDocument.createElementNS(SVG, "path");
          path.setAttribute("fill", "none");
          path.setAttribute("stroke", "currentColor");
          path.setAttribute("stroke-linecap", "round");
          path.setAttribute("stroke-linejoin", "round");
          path.setAttribute("stroke-width", "1.5");
          svg.appendChild(path);
          el.appendChild(svg);
          const paint = () => {
            const d = curvePath(part.store.get().fadeCurve, edge, 10);
            if (path.getAttribute("d") !== d) {
              path.setAttribute("d", d);
            }
          };
          paint();
          const off = part.store.subscribe(paint);
          return () => {
            off();
            svg.remove();
          };
        },
        on: {
          pointerdown: (event, { api, el }) => {
            if (event.button !== 0 || !el) {
              return;
            }
            event.stopPropagation();
            el.querySelector<HTMLInputElement>('input[type="range"]')?.focus({
              preventScroll: true,
            });
            api.pressEdit(handle, event, el);
            event.preventDefault();
          },
          pointerenter: (_event, { api }) => api.pointEdit(handle, true),
          pointerleave: (_event, { api }) => api.pointEdit(handle, false),
        },
        state: (state: WaveformState) => publicState(state),
      });

    const editInput = (handle: WaveformEditHandle) =>
      slot<{ getAriaValueText?: DescribeEdit }>({
        attrs: (state: WaveformState, { props }) => {
          const [start, end] = selectionOf(state) ?? [0, 0];
          const limits = {
            "fade-in": [0, end],
            "fade-out": [start, state.duration],
            gain: [LEAST_GAIN, MOST_GAIN],
            move: [0, state.duration],
          } as const;
          const [min, max] = limits[handle];
          return {
            "aria-keyshortcuts": handle === "gain" ? "Enter" : "Enter Space",
            "aria-orientation": handle === "gain" ? "vertical" : undefined,
            "aria-valuetext":
              props.getAriaValueText || state.editing === handle
                ? handleText(state, handle, props.getAriaValueText)
                : restText(handle, state),
            disabled:
              state.disabled || !handled(state, handle) ? "" : undefined,
            max: String(max),
            min: String(min),
            step: "any",
            style: css(hiddenInput),
            type: "range",
            value: String(editAt(state, handle)),
          };
        },
        on: {
          blur: (_event, { api }) => api.pointEdit(handle, false, true),
          change: (_event, { api, el }) =>
            api.typeEdit(handle, Number((el as HTMLInputElement).value)),
          // After a press, what the handle does has been read already.
          focus: (_event, { api }) => {
            if (isFocusFromKeyboard()) {
              api.pointEdit(handle, true, true);
            }
          },
          keydown: (event, { api }) => {
            if (api.editKey(handle, event)) {
              event.preventDefault();
            }
          },
        },
        props: { getAriaValueText: "value" },
      });

    return {
      // What an edit does: beside its handle, and over the sound while it is made.
      edit: slot<{ describe?: DescribeEdit }, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          style: css({ ...overlay, ...inTrack(state, editedOf(state)) }),
        }),
        bind: (el, part) =>
          followEdit(el, part.store, () => part.props.describe),
        props: { describe: "value" },
        state: (state: WaveformState) => publicState(state),
      }),
      "fade-in": editHandle("fade-in"),
      "fade-in-input": editInput("fade-in"),
      "fade-out": editHandle("fade-out"),
      "fade-out-input": editInput("fade-out"),
      gain: editHandle("gain"),
      "gain-input": editInput("gain"),
      // The gain line over the sound: the pointer takes it from the surface, so it takes no press.
      "gain-line": slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "data-editing": state.editing === "gain-line" ? "" : undefined,
          // Its gains are levels: a spectrogram has none to draw it on.
          hidden: lineShown(state) && state.view === "wave" ? undefined : "",
          style: css({ ...overlay, ...inTrack(state, editedOf(state)) }),
        }),
        bind: (el, part) => {
          // Its own element, beside the input.
          const layer = el.ownerDocument.createElement("div");
          layer.setAttribute("aria-hidden", "true");
          layer.style.position = "absolute";
          layer.style.inset = "0";
          el.insertBefore(layer, el.firstChild);
          const empty = followGainLine(layer, part.store);
          return () => {
            empty();
            layer.remove();
          };
        },
        state: (state: WaveformState) => publicState(state),
      }),
      // The box of the spectrogram, a time range and a band: the pointer draws it on the surface, so it takes no press.
      box: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "data-drawing": state.boxing ? "" : undefined,
          hidden: boxOf(state) ? undefined : "",
          style: css(overlay),
        }),
        bind: (el, part) => {
          // Its own element, beside the input.
          const layer = el.ownerDocument.createElement("div");
          layer.setAttribute("aria-hidden", "true");
          layer.style.position = "absolute";
          layer.style.inset = "0";
          el.insertBefore(layer, el.firstChild);
          const empty = followBox(layer, part.store);
          return () => {
            empty();
            layer.remove();
          };
        },
        state: (state: WaveformState) => publicState(state),
      }),
      "box-input": slot<{ getAriaValueText?: DescribeBand }>({
        attrs: (state: WaveformState, { props }) => {
          const band = boxOf(state)?.band ?? null;
          const top = nyquistOf(state);
          return {
            "aria-keyshortcuts": state.editable
              ? "ArrowUp ArrowDown PageUp PageDown + - Escape Delete R"
              : "ArrowUp ArrowDown PageUp PageDown + - Escape Delete",
            "aria-orientation": "vertical",
            "aria-valuetext": `${(props.getAriaValueText ?? describeBand)(band)}${state.boxes.length > 1 ? `, ${state.boxes.length} boxes in all` : ""}`,
            disabled: state.disabled || !band ? "" : undefined,
            max: String(top),
            min: "0",
            step: "any",
            style: css(hiddenInput),
            type: "range",
            value: String(band ? (band[0] + band[1]) / 2 : 0),
          };
        },
        on: {
          keydown: (event, { api }) => {
            if (api.bandKey(event)) {
              event.preventDefault();
            }
          },
        },
        props: { getAriaValueText: "value" },
      }),
      // The cue moved over the sound: the pointer takes it from the surface, so it takes no press.
      warp: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "data-editing": state.editing === "cue" ? "" : undefined,
          hidden: cuesHeld(state).length ? undefined : "",
          style: css({ ...overlay, ...inTrack(state, editedOf(state)) }),
        }),
        bind: (el, part) => {
          // Its own element, beside the input.
          const layer = el.ownerDocument.createElement("div");
          layer.setAttribute("aria-hidden", "true");
          layer.style.position = "absolute";
          layer.style.inset = "0";
          el.insertBefore(layer, el.firstChild);
          const empty = followCue(layer, part.store);
          return () => {
            empty();
            layer.remove();
          };
        },
        state: (state: WaveformState) => publicState(state),
      }),
      "warp-input": slot<{ getAriaValueText?: DescribeCue }>({
        attrs: (state: WaveformState, { props }) => {
          const at = cueOf(state);
          const time = at && (cueShown(state) ?? at.cue);
          return {
            "aria-keyshortcuts":
              "Enter ArrowLeft ArrowRight Shift+ArrowLeft Shift+ArrowRight",
            "aria-valuetext": (props.getAriaValueText ?? describeCue)(
              time,
              at?.index ?? 0,
              at?.count ?? 0
            ),
            disabled: state.disabled || !at ? "" : undefined,
            max: String(at?.range[1] ?? 1),
            min: String(at?.range[0] ?? 0),
            step: "any",
            style: css(hiddenInput),
            type: "range",
            value: String(time ?? 0),
          };
        },
        on: {
          blur: (_event, { api }) => api.pointCue(false),
          change: (_event, { api, el }) =>
            api.typeCue(Number((el as HTMLInputElement).value)),
          focus: (_event, { api }) => api.pointCue(true),
          keydown: (event, { api }) => {
            if (api.cueKey(event)) {
              event.preventDefault();
            }
          },
        },
        props: { getAriaValueText: "value" },
      }),
      "gain-line-input": slot<{ getAriaValueText?: DescribeGainPoint }>({
        attrs: (state: WaveformState, { props }) => {
          const points = lineShown(state) ?? [];
          const index = pointOf(state);
          const point = points[index] ?? null;
          return {
            "aria-keyshortcuts":
              "Enter Delete ArrowLeft ArrowRight Shift+ArrowLeft Shift+ArrowRight",
            "aria-orientation": "vertical",
            "aria-valuetext": (props.getAriaValueText ?? describeGainPoint)(
              point,
              index,
              points.length
            ),
            disabled: state.disabled || !lineShown(state) ? "" : undefined,
            max: String(LINE_MOST),
            min: String(LINE_LEAST),
            step: "any",
            style: css(hiddenInput),
            type: "range",
            value: String(point?.[1] ?? 0),
          };
        },
        on: {
          blur: (_event, { api }) => api.pointLine(false),
          change: (_event, { api, el }) =>
            api.typeLine(Number((el as HTMLInputElement).value)),
          focus: (_event, { api }) => api.pointLine(true),
          keydown: (event, { api }) => {
            if (api.lineKey(event)) {
              event.preventDefault();
            }
          },
        },
        props: { getAriaValueText: "value" },
      }),
      // What is selected, moved from the keys: the pointer carries it from the surface, so this takes no press.
      move: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "data-editing": state.editing === "move" ? "" : undefined,
          hidden: describable(state) ? undefined : "",
          style: css({
            inset: "0",
            "pointer-events": "none",
            position: "absolute",
          }),
        }),
        state: (state: WaveformState) => publicState(state),
      }),
      "move-input": editInput("move"),
      // The real shape of the sound, drawn by gl-waveform from its samples.
      wave: slot<PartProps, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          hidden: state.view === "wave" ? undefined : "",
        }),
        bind: (el, part) => {
          let painter: WaveformPainter | undefined;
          // The samples are read once; a zoom or a scroll only moves the painter's range.
          const unpaint = repaint(
            el,
            part.store,
            () => {
              const { channels, soundDuration, tracks } = part.store.get();
              // By sample, not by list: the rows of the tracks are listed again at each render.
              const { paint, view } = part.store.get();
              // A paint given after the samples, such as a styled element's default, paints them too.
              return [
                paint,
                soundDuration,
                tracks.length > 0,
                view,
                ...(channels ?? []),
              ];
            },
            () => {
              const { channels, soundDuration, tracks } = part.store.get();
              painter =
                channels && part.store.get().view === "wave"
                  ? part.store.get().paint?.wave?.(el as HTMLCanvasElement, {
                      channels,
                      draft: draftOf(part.store.get()),
                      duration: soundDuration,
                      ...(tracks.length
                        ? {
                            color: (row: number) => {
                              const now = part.store.get();
                              return now.trackSettings[
                                now.trackNames[row] ?? ""
                              ]?.color;
                            },
                            rows: (height: number) =>
                              rowsOf(part.store.get(), height),
                          }
                        : {}),
                      levels: part.store.get().levels,
                      look: part.store.get().waveLook,
                      range: shownOf(part.store.get()),
                    })
                  : undefined;
              return () => painter?.destroy();
            }
          );
          const view = () => {
            const now = part.store.get();
            return [
              ...shownOf(now),
              ...now.levels,
              now.edit,
              now.take,
              now.trackSettings,
              now.trackScroll,
            ] as const;
          };
          let shown = view();
          let worn = part.store.get().waveLook;
          const follow = part.store.subscribe(() => {
            const next = view();
            if (next.some((each, index) => each !== shown[index])) {
              shown = next;
              const [start, end, low, high] = next;
              painter?.show(
                [start, end],
                [low, high],
                draftOf(part.store.get())
              );
            }
            const { waveLook } = part.store.get();
            if (!sameLook(waveLook, worn)) {
              worn = waveLook;
              painter?.wear(waveLook);
            }
          });
          return () => {
            follow();
            unpaint();
          };
        },
        state: (state: WaveformState) => publicState(state),
      }),
      // A voice's notes, in the notes view: each row a piano's keys, each note a shape at its pitch.
      notes: slot<PartProps, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          hidden: state.view === "notes" ? undefined : "",
          style: css({
            height: "100%",
            inset: "0",
            "pointer-events": "none",
            position: "absolute",
            width: "100%",
          }),
        }),
        bind: (el, part) => {
          const painter = attachNotes(el as HTMLCanvasElement, () => {
            const now = part.store.get();
            return {
              lanes: (height: number) => notesLanes(now, height),
              range: shownOf(now),
              selection: selectionShown(now),
            };
          });
          const keyOf = () => {
            const now = part.store.get();
            return [
              now.view,
              now.notes,
              now.tracks,
              now.edit,
              now.track,
              now.selection,
              ...shownOf(now),
              now.trackScroll,
              now.trackSettings,
            ];
          };
          let drawn = keyOf();
          const stop = part.store.subscribe(() => {
            const next = keyOf();
            if (next.some((each, index) => each !== drawn[index])) {
              drawn = next;
              painter.draw();
            }
          });
          painter.draw();
          return () => {
            stop();
            painter.destroy();
          };
        },
        state: (state: WaveformState) => publicState(state),
      }),
      // A take being recorded, drawn as it comes over what it replaces.
      take: slot<PartProps, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          hidden: state.take ? undefined : "",
          style: css({
            height: "100%",
            inset: "0",
            "pointer-events": "none",
            position: "absolute",
            width: "100%",
          }),
        }),
        bind: (el, part) => {
          const painter = attachTake(el as HTMLCanvasElement, () => {
            const now = part.store.get();
            return {
              levels: now.levels,
              range: shownOf(now),
              recording: now.recording,
              rows: (height: number) => takeRows(now, height),
            };
          });
          const keyOf = () => {
            const now = part.store.get();
            return [
              now.recording,
              ...shownOf(now),
              ...now.levels,
              now.trackScroll,
            ];
          };
          let drawn = keyOf();
          const stop = part.store.subscribe(() => {
            const next = keyOf();
            if (next.some((each, index) => each !== drawn[index])) {
              drawn = next;
              painter.draw();
            }
          });
          painter.draw();
          return () => {
            stop();
            painter.destroy();
          };
        },
        state: (state: WaveformState) => publicState(state),
      }),
      // The sound's frequencies over time, drawn by gl-spectrogram from its samples.
      spectrogram: slot<PartProps, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          hidden: state.view === "spectrogram" ? undefined : "",
        }),
        bind: (el, part) => {
          let painter: SpectrogramPainter | undefined;
          // The samples are read once; a zoom or a scroll only moves the painter's range.
          const unpaint = repaint(
            el,
            part.store,
            () => {
              const { channels, soundDuration, tracks } = part.store.get();
              // By sample, not by list: the rows of the tracks are listed again at each render.
              const { frequencyScale, paint, view } = part.store.get();
              return [
                paint,
                soundDuration,
                tracks.length > 0,
                view,
                frequencyScale,
                merged(part.store.get()),
                ...(channels ?? []),
              ];
            },
            () => {
              const now = part.store.get();
              const { channels, soundDuration, tracks } = now;
              painter =
                channels && now.view === "spectrogram"
                  ? now.paint?.spectrogram?.(el as HTMLCanvasElement, {
                      channels: merged(now) ? [mixOf(channels)] : channels,
                      draft: draftOf(now),
                      duration: soundDuration,
                      frequencies: now.frequencies,
                      ...(tracks.length
                        ? {
                            rows: (height: number) =>
                              rowsOf(part.store.get(), height),
                          }
                        : {}),
                      look: now.spectrogramLook,
                      range: shownOf(now),
                      scale: now.frequencyScale,
                    })
                  : undefined;
              return () => painter?.destroy();
            }
          );
          // The loudness under the aim is read off the picture, once it is there.
          const hear = () => {
            const now = part.store.get();
            const { aim } = now;
            if (!(painter && aim) || aim.frequency === null) {
              return;
            }
            const decibels = painter.read(
              aim.time,
              aim.frequency,
              aimedOf(now)
            );
            if (decibels !== aim.decibels) {
              part.store.set({ aim: { ...aim, decibels } });
            }
          };
          const view = () => {
            const now = part.store.get();
            return [
              ...shownOf(now),
              ...now.frequencies,
              now.edit,
              now.take,
              now.trackSettings,
              now.trackScroll,
            ] as const;
          };
          let shown = view();
          let worn = part.store.get().spectrogramLook;
          const follow = part.store.subscribe(() => {
            const next = view();
            if (next.some((each, index) => each !== shown[index])) {
              shown = next;
              const [start, end, low, high] = next;
              painter?.show(
                [start, end],
                [low, high],
                draftOf(part.store.get())
              );
            }
            const { spectrogramLook } = part.store.get();
            if (!sameLook(spectrogramLook, worn)) {
              worn = spectrogramLook;
              painter?.wear(spectrogramLook);
            }
            hear();
          });
          return () => {
            follow();
            unpaint();
          };
        },
        state: (state: WaveformState) => publicState(state),
      }),
      control: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "data-aiming": state.aim ? "" : undefined,
          "data-cue":
            state.editing === "cue" || state.cueUnder !== null ? "" : undefined,
          "data-gain":
            state.editing === "gain-line"
              ? "point"
              : (state.gainUnder ?? undefined),
          "data-grab": grabOf(state) ?? undefined,
          "data-press": (grabOf(state) ? null : state.press) ?? undefined,
          "data-selectable": state.selectable ? "" : undefined,
          // Time runs from left to right, whatever way the page reads.
          dir: "ltr",
          style: css({ position: "relative", "touch-action": "none" }),
        }),
        bind: (el, part) => part.api.bindTrack(el, "sound"),
        on: {
          pointerdown: (event, { api, el, store }) => {
            const now = store.get();
            if (
              !el ||
              now.disabled ||
              now.loading ||
              event.button !== 0 ||
              onTrackHead(event)
            ) {
              return;
            }
            // By name: the selection's edges have inputs of their own, before it.
            el.querySelector<HTMLInputElement>(
              '[data-slot="waveform-input"]'
            )?.focus({
              preventScroll: true,
            });
            api.pressSeek(event, el);
            // After: `createSpans` leaves alone a press already prevented.
            event.preventDefault();
          },
          click: (event, { api, el }) => {
            if (el && !onTrackHead(event)) {
              api.clicks(event, el);
            }
          },
          pointerleave: (_event, { api }) => api.leave(),
          wheel: (event, { api }) => {
            api.wheel(event);
          },
          pointermove: (event, { api, el, store }) => {
            if (!el || store.get().disabled || store.get().loading) {
              return;
            }
            api.hoverAt(event, el);
          },
        },
        state: (state: WaveformState) => publicState(state),
      }),
      // Shown while the pointer is over the control, at the hovered point.
      hover: slot<{ format?: TimeFormat }, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          hidden: "",
          style: css({
            position: "absolute",
            // Its time is written under the first name.
            ...(state.tracks.length
              ? { "padding-top": `${TRACK_HEAD}px` }
              : {}),
          }),
        }),
        bind: (el, part) => {
          // An element of its own, so it can be drawn clear of the lines it crosses.
          const label = el.ownerDocument.createElement("span");
          // One text node, its data written: a node put in place of another makes the page restyle more than the label.
          const text = el.ownerDocument.createTextNode("");
          label.appendChild(text);
          el.appendChild(label);
          const size = sizeOf(el.parentElement ?? el, () => paint());
          const paint = () => {
            const hovered = part.api.hover.get();
            const state = part.store.get();
            const shown =
              hovered !== null && !(state.disabled || state.loading);
            el.toggleAttribute("hidden", !shown);
            if (!shown) {
              return;
            }
            const { width } = size.get();
            const share = shareOf(state, hovered);
            el.style.left = percentOf(share);
            // Near the end, its time is written on the other side of the line.
            el.toggleAttribute("data-flip", (1 - share) * width < LABEL_PIXELS);
            const [start, end] = shownOf(state);
            const next =
              part.props.format?.(
                hovered,
                (end - start) / Math.max(width, 1)
              ) ?? "";
            if (text.data !== next) {
              text.data = next;
            }
          };
          paint();
          const off = part.api.hover.subscribe(paint);
          return () => {
            off();
            size.stop();
            label.remove();
          };
        },
        props: { format: "value" },
        state: (state: WaveformState) => publicState(state),
      }),
      input: slot<{ getAriaValueText?: DescribeValue }>({
        attrs: (state: WaveformState, { api, props }) => {
          // Kept current for the paints that happen outside any render.
          api.describe.current = props.getAriaValueText ?? describeAsPercent;
          return {
            "aria-keyshortcuts": state.selectable
              ? ariaKeyshortcuts(
                  Object.entries(waveformShortcuts)
                    .filter(
                      ([name]) =>
                        (state.editable ||
                          !EDITING.some((edit) => edit === name)) &&
                        (state.markers !== null || name !== "mark")
                    )
                    .map(([, keys]) => keys)
                    .join(" ")
                )
              : undefined,
            "aria-valuetext": api.describe.current(
              viewOf(state).value,
              state.duration
            ),
            disabled: state.disabled ? "" : undefined,
            max: String(state.zoomable ? state.duration : shownOf(state)[1]),
            min: String(state.zoomable ? 0 : shownOf(state)[0]),
            name: state.name,
            step: "any",
            style: css(hiddenInput),
            type: "range",
            value: String(viewOf(state).value),
          };
        },
        on: {
          blur: (_event, { api }) => api.leaveEdge(),
          change: (event, { api, el }) =>
            api.typeAt(Number((el as HTMLInputElement).value), event),
          keydown: (event, { api }) => {
            if (api.keyDown(event)) {
              event.preventDefault();
            }
          },
        },
        props: { getAriaValueText: "value" },
      }),
      marker: slot<{ value: number }, WaveformPublicState>({
        attrs: (state: WaveformState, { props }) => ({
          ...stateAttrs(state),
          style: css({
            // Not held to the edges: out of view, the surface clips it.
            left: `${
              shareOf(
                state,
                clampFinite(Number(props.value), 0, state.duration)
              ) * 100
            }%`,
            position: "absolute",
          }),
        }),
        props: { value: "number" },
        state: (state: WaveformState) => publicState(state),
      }),
      // The markers' names, in a strip of their own over the sound or under it.
      markers: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          dir: "ltr",
          hidden: state.markers === null ? "" : undefined,
          style: css({
            overflow: "hidden",
            position: "relative",
            "touch-action": "none",
          }),
        }),
        bind: (el, part) =>
          followMarkers(
            el,
            part.store,
            () => markersView(part.store.get()),
            part.api.markerKit.naming
          ),
        on: {
          dblclick: (event, { api, el }) => {
            if (el) {
              api.markerKit.double(event, el, markerAt(event).id);
            }
          },
          pointerdown: (event, { api, el }) => {
            if (!el || event.button !== 0) {
              return;
            }
            const { edge, id } = markerAt(event);
            // The field of a name takes its own presses.
            if (id && api.markerKit.press(event, el, id, edge)) {
              event.preventDefault();
              el.querySelector<HTMLInputElement>('input[type="range"]')?.focus({
                preventScroll: true,
              });
            }
          },
          pointerleave: (_event, { api }) => api.markerKit.point(null),
          pointermove: (event, { api }) =>
            api.markerKit.point(markerAt(event).id),
          wheel: (event, { api }) => {
            api.wheel(event);
          },
        },
        state: (state: WaveformState) => publicState(state),
      }),
      "markers-input": slot<{ getAriaValueText?: DescribeMarker }>({
        attrs: (state: WaveformState, { api, props }) => {
          const marker = api.markerKit.current() ?? null;
          const all = state.markers ?? [];
          const index = all.findIndex(({ id }) => id === marker?.id);
          return {
            "aria-keyshortcuts":
              "Enter Space Delete ArrowLeft ArrowRight ArrowUp ArrowDown Alt+ArrowUp Alt+ArrowDown",
            "aria-valuetext": props.getAriaValueText
              ? props.getAriaValueText(marker, index, all.length)
              : (marker &&
                  `${api.markerKit.words(marker)}, marker ${index + 1} of ${all.length}`) ||
                "No markers",
            disabled: state.disabled || !marker ? "" : undefined,
            max: String(state.duration),
            min: "0",
            step: "any",
            style: css(hiddenInput),
            type: "range",
            value: String(marker?.time ?? 0),
          };
        },
        on: {
          change: (event, { api, el }) =>
            api.markerKit.type(Number((el as HTMLInputElement).value), event),
          keydown: (event, { api }) => {
            if (api.markerKit.key(event)) {
              event.preventDefault();
            }
          },
        },
        props: { getAriaValueText: "value" },
      }),
      // Where they are over the sound.
      "marker-lines": slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          hidden: state.markers?.length ? undefined : "",
          style: css(overlay),
        }),
        bind: (el, part) =>
          followMarkerLines(
            el,
            part.store,
            () => markersView(part.store.get()),
            (height) => {
              const state = part.store.get();
              return {
                rows: rowsOf(state, height),
                tracks: state.trackNames,
              };
            }
          ),
        state: (state: WaveformState) => publicState(state),
      }),
      playhead: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          style: css({
            [POSITION_PROPERTY]: percentOf(drawnShare(state)),
            left: `var(${POSITION_PROPERTY})`,
            position: "absolute",
          }),
        }),
        bind: (el, part) => followPosition(el, part.api.position),
        state: (state: WaveformState) => publicState(state),
      }),
      // The ranges and carets beside the active one.
      others: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          style: css({ ...overlay, ...inTrack(state, editedOf(state)) }),
        }),
        bind: (el, part) => followOthers(el, part.store),
        on: {
          pointerdown: (event, { api, el }) => {
            if (event.button !== 0) {
              return;
            }
            // The press stops here, so the surface underneath takes no caret.
            event.stopPropagation();
            api.pressOther(event);
            el?.parentElement
              ?.querySelector<HTMLInputElement>('[data-slot="waveform-input"]')
              ?.focus({ preventScroll: true });
            event.preventDefault();
          },
        },
        state: (state: WaveformState) => publicState(state),
      }),
      // Every cue, while the pointer aims.
      cues: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          style: css({ ...overlay, ...inTrack(state, aimedOf(state)) }),
        }),
        bind: (el, part) => followCues(el, part.store),
        state: (state: WaveformState) => publicState(state),
      }),
      // How far the time aimed at is from the selection, or the caret.
      measure: slot<{ format?: TimeFormat }, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          style: css({ ...overlay, ...inTrack(state, aimedOf(state)) }),
        }),
        bind: (el, part) =>
          followDistances(
            el,
            part.store,
            part.api.position,
            () => part.props.format
          ),
        props: { format: "value" },
        state: (state: WaveformState) => publicState(state),
      }),
      // The cue a pointer's time went onto.
      snap: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          hidden: state.lit === null ? "" : undefined,
          style: css({
            ...inTrack(state, aimedOf(state)),
            left: `${shareOf(state, state.lit ?? 0) * 100}%`,
            "pointer-events": "none",
            position: "absolute",
          }),
        }),
        state: (state: WaveformState) => publicState(state),
      }),
      // Over the sound and what is selected, under the pointer's own marks.
      guides: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          hidden: state.guides.length ? undefined : "",
          style: css(overlay),
        }),
        bind: (el, part) => followGuides(el, part.store),
        state: (state: WaveformState) => publicState(state),
      }),
      // Over all that runs through time, between two channels: it is drawn in each, never across.
      gaps: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          style: css(overlay),
        }),
        bind: (el, part) => followGaps(el, part.store),
        state: (state: WaveformState) => publicState(state),
      }),
      // The sound fades out where it runs on past the window, over it and under what is drawn over it.
      edges: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => {
          const [start, end] = shownOf(state);
          return {
            ...stateAttrs(state),
            "aria-hidden": "true",
            "data-end": end < state.duration - 1e-9 ? "" : undefined,
            "data-start": start > 1e-9 ? "" : undefined,
            hidden: state.frameLook.edges === "faded" ? undefined : "",
            style: css(overlay),
          };
        },
        state: (state: WaveformState) => publicState(state),
      }),
      // Where the sound is at full scale or past it.
      clipping: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          hidden:
            state.frameLook.clipping === "marked" && state.clipping.length
              ? undefined
              : "",
          style: css(overlay),
        }),
        bind: (el, part) => followClipping(el, part.store),
        state: (state: WaveformState) => publicState(state),
      }),
      // Lines behind the sound at the ruler's times.
      grid: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          "data-grid": state.frameLook.grid,
          style: css(overlay),
        }),
        bind: (el, part) =>
          followTicks(
            el,
            part.store,
            (state, width) => {
              const [start, end] = shownOf(state);
              // A line on an edge of the window would double the frame around the sound.
              return frameTicks(
                [start, end],
                width,
                state.frameLook.grid,
                nyquistOf(state) * 2
              ).filter(({ value }) => value > start && value < end);
            },
            (tick) => ({ alpha: gridAlpha(tick), height: 1, top: 0 }),
            // Lines from top to bottom: a pixel of them, stretched.
            1
          ),
        state: (state: WaveformState) => publicState(state),
      }),
      // Lines behind the sound at the level ruler's levels.
      "level-lines": slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          "data-grid": state.frameLook.grid,
          style: css(overlay),
        }),
        bind: (el, part) => followLevels(el, part.store, false),
        state: (state: WaveformState) => publicState(state),
      }),
      // The levels beside the sound, a row for each channel; as high as the control, so they line up.
      "level-ruler": slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "data-zoomable": state.zoomable ? "" : undefined,
          style: css({ position: "relative", "touch-action": "none" }),
        }),
        bind: (el, part) => followLevels(el, part.store, true),
        on: {
          dblclick: (event, { api, store }) => {
            const now = store.get();
            if (now.zoomable && !(now.disabled || now.loading)) {
              api.showAllLevels("press", event);
            }
          },
          pointerdown: (event, { api, el }) => {
            const row = levelRowOf(event);
            if (el && row) {
              el.querySelector<HTMLInputElement>('input[type="range"]')?.focus({
                preventScroll: true,
              });
              api.levelPress(event, row);
            }
          },
          wheel: (event, { api }) => {
            const row = levelRowOf(event);
            if (row) {
              api.levelWheel(event, row);
            }
          },
        },
        state: (state: WaveformState) => publicState(state),
      }),
      "level-input": slot<{ getAriaValueText?: DescribeLevels }>({
        attrs: (state: WaveformState, { props }) => {
          const spectrum = state.view === "spectrogram";
          const [low, high] = spectrum ? state.frequencies : state.levels;
          const half = (high - low) / 2;
          const room = Math.max(0, 1 - half);
          return {
            "aria-orientation": "vertical",
            "aria-valuetext": spectrum
              ? describeFrequencies(
                  state.frequencies,
                  state.frequencyScale,
                  nyquistOf(state)
                )
              : (props.getAriaValueText ?? describeLevels)(low, high),
            disabled: state.disabled || !state.zoomable ? "" : undefined,
            max: String(spectrum ? 1 - half : room),
            min: String(spectrum ? half : -room),
            step: "any",
            style: css(hiddenInput),
            type: "range",
            value: String((low + high) / 2),
          };
        },
        on: {
          change: (event, { api, el }) =>
            api.scrollLevelsTo(
              Number((el as HTMLInputElement).value),
              "input-change",
              event
            ),
          keydown: (event, { api }) => {
            if (api.levelKey(event)) {
              event.preventDefault();
            }
          },
        },
        props: { getAriaValueText: "value" },
      }),
      // The stretch selected; its body takes no press, so a press inside starts again.
      selection: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => {
          const held = selectionShown(state);
          const [from, to] = shownOf(state);
          const share = (time: number) =>
            `${((time - from) / Math.max(to - from, Number.EPSILON)) * 100}%`;
          return {
            ...stateAttrs(state),
            "data-band": boxOf(state) ? "" : undefined,
            "data-drawing": state.drawing ? "" : undefined,
            "data-span-id": "selection",
            "data-across": state.across ? "" : undefined,
            "data-into":
              intoOther(state.edit) && state.editing ? "" : undefined,
            hidden: held ? undefined : "",
            style: css({
              ...selectedRows(state),
              left: held ? share(held[0]) : "0",
              "pointer-events": "none",
              position: "absolute",
              width: held
                ? `${((held[1] - held[0]) / Math.max(to - from, Number.EPSILON)) * 100}%`
                : "0",
            }),
          };
        },
        bind: (el, part) => part.api.bindSpan(el),
        state: (state: WaveformState) => publicState(state),
      }),
      "selection-end": selectionEdge("end"),
      "selection-end-input": selectionInput("end"),
      "selection-start": selectionEdge("start"),
      "selection-start-input": selectionInput("start"),
      // The times of the window shown, under the sound.
      ruler: slot<{ format?: TimeFormat }, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          style: css({
            overflow: "hidden",
            position: "relative",
          }),
        }),
        bind: (el, part) => {
          const untrack = part.api.bindTrack(el, "ruler");
          const empty = followTicks(
            el,
            part.store,
            (state, width) =>
              state.frameLook.ruler === "none"
                ? []
                : rulerTicks(shownOf(state), width, part.props.format),
            ({ label }, height) => ({
              height: label === null ? MINOR_HEIGHT : height,
              label:
                part.store.get().frameLook.ruler === "labels" ? label : null,
              top: 0,
            })
          );
          return () => {
            untrack();
            empty();
          };
        },
        on: {
          pointerdown: (event, { api, el }) => {
            if (el) {
              api.pressRuler(event, el);
            }
          },
          pointerleave: (_event, { api }) => api.leave(),
          pointermove: (event, { api, el }) => {
            if (el) {
              api.hoverAt(event, el);
            }
          },
          wheel: (event, { api }) => {
            api.wheel(event);
          },
        },
        props: { format: "value" },
        state: (state: WaveformState) => publicState(state),
      }),
      // Where the window is in the whole sound; there only while it shows part of it.
      scrollbar: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => {
          const [from, to] = shownOf(state);
          return {
            ...stateAttrs(state),
            "data-whole": to - from >= state.duration ? "" : undefined,
            style: css({ position: "relative", "touch-action": "none" }),
          };
        },
        // What the window moves is written straight to the element: a step of a zoom or of a scroll renders none of these parts.
        direct: direct(["data-whole"]),
        on: {
          pointerdown: (event, { api, el }) => {
            if (!el || event.button !== 0) {
              return;
            }
            event.preventDefault();
            el.querySelector<HTMLInputElement>('input[type="range"]')?.focus({
              preventScroll: true,
            });
            api.scrollPress(event, el);
          },
        },
        state: (state: WaveformState) => publicState(state),
      }),
      "scroll-thumb": slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          style: css({ position: "absolute" }),
        }),
        live: live((state: WaveformState) => {
          const [from, to] = shownOf(state);
          const { duration } = state;
          return {
            style: css({
              left: percentOf(duration > 0 ? from / duration : 0),
              width: percentOf(duration > 0 ? (to - from) / duration : 1),
            }),
          };
        }),
        state: (state: WaveformState) => publicState(state),
      }),
      "scroll-input": slot<{ getAriaValueText?: DescribeValue }>({
        attrs: (state: WaveformState, { props }) => {
          const [from, to] = shownOf(state);
          return {
            "aria-valuetext": (props.getAriaValueText ?? describeAsPercent)(
              from,
              state.duration
            ),
            disabled: state.disabled || !state.zoomable ? "" : undefined,
            max: String(Math.max(0, state.duration - (to - from))),
            min: "0",
            step: "any",
            style: css(hiddenInput),
            type: "range",
            value: String(from),
          };
        },
        direct: direct(["aria-valuetext", "max", "value"]),
        // Once a person has moved it, an input keeps its value whatever its attribute says.
        bind: (el, part) =>
          part.store.subscribe(() => {
            const [from] = shownOf(part.store.get());
            (el as HTMLInputElement).value = String(from);
          }),
        on: {
          change: (event, { api, el }) =>
            api.scrollTo(
              Number((el as HTMLInputElement).value),
              "input-change",
              event
            ),
          keydown: (event, { api }) => {
            if (api.scrollKey(event)) {
              event.preventDefault();
            }
          },
        },
        props: { getAriaValueText: "value" },
      }),
      region: slot<RegionProps, RegionPublicState>({
        attrs: (state: WaveformState, { api, props }) => {
          const view = api.regionFor(props as RegionProps, true).getSnapshot();
          const [from, to] = shownOf(state);
          const span = to - from;
          const share = (length: number) =>
            `${(span > 0 ? length / span : 0) * 100}%`;
          return {
            "data-disabled": view.disabled ? "" : undefined,
            "data-dragging": view.dragging ? "" : undefined,
            "data-region": String(props.region),
            style: css({
              left: share(view.value[0] - from),
              position: "absolute",
              "touch-action": "none",
              width: share(view.value[1] - view.value[0]),
            }),
          };
        },
        on: {
          pointerdown: (event, { api, el, props }) => {
            if (event.button !== 0) {
              return;
            }
            event.stopPropagation();
            const handle = api.regionFor(props, true);
            if (
              !el ||
              props.movable === false ||
              handle.getSnapshot().disabled
            ) {
              return;
            }
            event.preventDefault();
            handle.press("both", event, el, trackOf(el));
          },
        },
        props: {
          defaultValue: "value",
          disabled: "boolean",
          minLength: "number",
          movable: "boolean",
          region: "key",
          value: "value",
        },
        state: (state: WaveformState, { api, props }) => ({
          ...publicState(state),
          value: regionState(api, props).value,
        }),
      }),
      "region-end": edgeSlot("end"),
      "region-end-input": edgeInputSlot("end"),
      "region-start": edgeSlot("start"),
      "region-start-input": edgeInputSlot("start"),
      root: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => stateAttrs(state),
        // The single place a position reaches the store the parts follow, outside any render.
        bind: (el, part) => {
          const { position } = part.api;
          // The position and the window painted last, which tell a playhead that ran off from a view scrolled away.
          let last: { position: number; window: WaveformWindow } | undefined;
          const paint = () => {
            const now = part.store.get();
            const { duration } = now;
            const next = clampFinite(positionOf(now), 0, duration);
            const shown = shownOf(now);
            const ranOff =
              now.zoomable &&
              now.source !== undefined &&
              !now.dragging &&
              last !== undefined &&
              last.window[0] === shown[0] &&
              last.window[1] === shown[1] &&
              last.position >= shown[0] &&
              last.position <= shown[1] &&
              (next < shown[0] || next > shown[1]);
            last = { position: next, window: shown };
            if (ranOff) {
              part.api.scrollTo(next, "follow");
            }
            // While a crossfade is made, the caret is where its sound is drawn.
            const drawn = now.editing ? timeAfter(next, now.edit) : next;
            const share = shareOf(part.store.get(), drawn);
            // Outside the stretch shown, a playhead has nowhere true to stand.
            el.toggleAttribute("data-outside", share < 0 || share > 1);
            position.set(share);
            const input = el.querySelector<HTMLInputElement>(
              '[data-slot="waveform-input"]'
            );
            if (input) {
              const text = part.api.describe.current(next, duration);
              if (input.getAttribute("aria-valuetext") !== text) {
                input.setAttribute("aria-valuetext", text);
                input.value = String(next);
              }
            }
          };
          let followed: PositionSource | undefined;
          let unfollow: () => void = noop;
          const watch = () => {
            const { source } = part.store.get();
            if (source !== followed) {
              unfollow();
              followed = source;
              unfollow = source ? source.subscribe(paint) : () => undefined;
            }
            paint();
          };
          watch();
          const offStore = part.store.subscribe(watch);
          const offEdges = part.api.followEdges(el);
          // A file from the system: the clip of the sound itself goes by `mod+V`'s keys, before it.
          const paste = (event: ClipboardEvent) => {
            if (part.api.pasteFiles(event)) {
              event.preventDefault();
            }
          };
          el.addEventListener("paste", paste);
          return () => {
            el.removeEventListener("paste", paste);
            offEdges();
            offStore();
            unfollow();
          };
        },
        state: (state: WaveformState) => publicState(state),
      }),
      "track-foot": slot<{ value: string }, WaveformPublicState>({
        attrs: (state: WaveformState, { props }) => {
          const index = state.trackNames.indexOf(props.value);
          return {
            ...stateAttrs(state),
            "aria-label": `Height of ${props.value}`,
            "aria-orientation": "horizontal",
            "aria-valuemax": String(MOST_ROW),
            "aria-valuemin": String(LEAST_ROW),
            "aria-valuenow": String(
              state.trackSettings[props.value]?.height ?? LEAST_SHARE
            ),
            "aria-valuetext": state.trackSettings[props.value]?.height
              ? `${state.trackSettings[props.value]?.height} pixels`
              : "Its share",
            hidden: index < 0 ? "" : undefined,
            role: "separator",
            style: css({
              height: `${ROW_GAP}px`,
              "inset-inline": "0",
              position: "absolute",
              "touch-action": "none",
              top: trackPlace(Math.max(index, 0), layoutOf(state)).foot,
            }),
            tabindex: state.disabled ? undefined : "0",
          };
        },
        on: {
          dblclick: (_event, { api, props }) => {
            api.updateTrack(props.value, { height: 0 });
          },
          keydown: (event, { api, props }) => {
            if (api.footKey(event, props.value)) {
              event.preventDefault();
            }
          },
          pointerdown: (event, { api, el, props }) => {
            if (el && event.button === 0) {
              api.pressFoot(event, props.value, el);
            }
          },
        },
        props: { value: "string" },
        state: (state: WaveformState) => publicState(state),
      }),
      "track-lock": trackToggle("lock"),
      "track-mute": trackToggle("mute"),
      "track-solo": trackToggle("solo"),
      // Beside the tracks, when they are more than fit: the keys go from track to track, which shows each.
      "track-scrollbar": slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          hidden: "",
          style: css({
            bottom: "0",
            position: "absolute",
            right: "0",
            top: "0",
            "touch-action": "none",
          }),
        }),
        bind: (el, part) => followTrackScroll(el, part.store),
        on: {
          pointerdown: (event, { api, el }) => {
            if (el && event.button === 0) {
              api.pressTrackScroll(event, el);
            }
          },
        },
        state: (state: WaveformState) => publicState(state),
      }),
      // A track's name over its row, pressed to edit it.
      "track-head": slot<{ value: string }, WaveformPublicState>({
        attrs: (state: WaveformState, { props }) => {
          const index = state.trackNames.indexOf(props.value);
          const edited = index >= 0 && index === editedOf(state);
          return {
            ...stateAttrs(state),
            "aria-pressed": String(edited),
            "data-edited": edited ? "" : undefined,
            disabled: state.disabled ? "" : undefined,
            hidden: index < 0 ? "" : undefined,
            style: css({
              height: `${TRACK_HEAD}px`,
              left: "0",
              position: "absolute",
              top: trackPlace(Math.max(index, 0), layoutOf(state)).head,
              ...colorOf(state, props.value),
            }),
            "data-colored": state.trackSettings[props.value]?.color
              ? ""
              : undefined,
            "data-locked": state.trackSettings[props.value]?.locked
              ? ""
              : undefined,
            "data-muted": state.trackSettings[props.value]?.muted
              ? ""
              : undefined,
            type: "button",
          };
        },
        on: {
          click: (event, { api, props }) => {
            api.setTrack(props.value, "press", event);
          },
        },
        props: { value: "string" },
        state: (state: WaveformState) => publicState(state),
      }),
      thumb: slot<object, WaveformPublicState>({
        attrs: (state: WaveformState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          style: css({
            [POSITION_PROPERTY]: percentOf(drawnShare(state)),
            left: `var(${POSITION_PROPERTY})`,
            position: "absolute",
            // Centering stays in `transform`, so `translate` remains free for styling.
            transform: "translateX(-50%)",
          }),
        }),
        bind: (el, part) => followPosition(el, part.api.position),
        state: (state: WaveformState) => publicState(state),
      }),
    };
  },
  state: (options: WaveformPrimitiveOptions): WaveformState =>
    withPicture({
      picture: null,
      ...stateOf(options),
      levels: shownLevels(options.levels ?? options.defaultLevels),
      range: options.range ?? options.defaultRange ?? null,
      drawing: null,
      ...initialSelection(options),
      edit: null,
      editing: null,
      fadeCurve: options.fadeCurve ?? options.defaultFadeCurve ?? "linear",
      band: options.band ?? options.defaultBand ?? null,
      boxes: [],
      ...boxesAsked(options.boxes ?? options.defaultBoxes, options.duration),
      boxing: null,
      frequencies: shownFrequencies(
        options.frequencies ?? options.defaultFrequencies
      ),
      frequencyScale:
        options.frequencyScale ?? options.defaultFrequencyScale ?? "log",
      waveLook: waveLookOf(options.waveLook ?? options.defaultWaveLook),
      frameLook: frameLookOf(options.frameLook ?? options.defaultFrameLook),
      clip: options.clip ?? options.defaultClip ?? null,
      clipped: null,
      guides: options.guides ?? options.defaultGuides ?? [],
      marker: null,
      markerDraft: null,
      markers: options.markers ?? options.defaultMarkers ?? null,
      markerUnder: null,
      naming: null,
      spectrogramLook: lookOf(
        options.spectrogramLook ?? options.defaultSpectrogramLook
      ),
      view: options.view ?? options.defaultView ?? "wave",
      lengthMode: options.lengthMode ?? options.defaultLengthMode ?? "stretch",
      trackScroll: 0,
      across: null,
      trackSettings:
        options.trackSettings ?? options.defaultTrackSettings ?? {},
      gainLine: options.gainLine ?? null,
      cue: null,
      cueUnder: null,
      gainPoint: null,
      gainUnder: null,
      grab: null,
      moving: MOVE_WAYS[0],
      pointed: null,
      aim: null,
      lit: null,
      press: null,
      pull: null,
      regions: {},
      tolerance: 0,
      track: options.track ?? options.defaultTrack ?? null,
      levelView: { x: 0, y: 0, zoom: 1 },
      viewport: { x: 0, y: 0, zoom: 1 },
      draft: null,
      dragging: false,
      revision: 0,
      value:
        options.value ??
        options.defaultValue ??
        options.defaultSelections?.at(-1)?.[0] ??
        0,
    }),
  sync: (options: WaveformPrimitiveOptions) => ({
    ...stateOf(options),
    // The one of the track edited, with tracks.
    ...(options.tracks?.length ? {} : { gainLine: options.gainLine ?? null }),
    ...(options.fadeCurve === undefined
      ? {}
      : { fadeCurve: options.fadeCurve }),
    ...(options.lengthMode === undefined
      ? {}
      : { lengthMode: options.lengthMode }),
    ...(options.frequencies === undefined
      ? {}
      : { frequencies: shownFrequencies(options.frequencies) }),
    ...(options.frequencyScale === undefined
      ? {}
      : { frequencyScale: options.frequencyScale }),
    ...(options.waveLook === undefined
      ? {}
      : { waveLook: keptWaveLook(options.waveLook) }),
    ...(options.frameLook === undefined
      ? {}
      : { frameLook: keptFrameLook(options.frameLook) }),
    ...(options.clip === undefined ? {} : { clip: options.clip }),
    ...(options.markers === undefined ? {} : { markers: options.markers }),
    ...(options.guides === undefined ? {} : { guides: options.guides }),
    ...(options.spectrogramLook === undefined
      ? {}
      : { spectrogramLook: keptSpectrogramLook(options.spectrogramLook) }),
    ...(options.view === undefined ? {} : { view: options.view }),
    ...(options.band === undefined ? {} : { band: options.band }),
    ...(options.levels === undefined
      ? {}
      : { levels: shownLevels(options.levels) }),
    ...(options.range === undefined ? {} : { range: options.range }),
    ...selectionAsked(options),
    ...boxesAsked(options.boxes, options.duration),
    ...(options.track === undefined ? {} : { track: options.track }),
    ...(options.trackSettings === undefined
      ? {}
      : { trackSettings: options.trackSettings }),
    ...(options.value === undefined ? {} : { value: options.value }),
  }),
});
