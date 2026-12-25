import type { ChangeDetails, CommitDetails } from "@ui-sdk/core";
import {
  createChange,
  createResize,
  css,
  direct,
  dispatch,
  live,
  type PrimitiveInstance,
  type PropSpec,
  type ResizeBox,
  type ResizeDraft,
  type SlotDefinition,
  type SlotFactory,
  selects,
} from "@ui-sdk/core";
import { definePrimitive } from "../assistive-inputs";
import { isBlackKey, pitchName } from "../pitch";
import { createSourceWatch } from "../source-watch";
import {
  createPianoRollController,
  type PianoRollBand,
  type PianoRollController,
  type PianoRollNoteOnEventDetails,
  type PianoRollSnapshot,
} from "./controller";
import {
  type Note,
  type NoteId,
  type NoteLevel,
  selectionSpan,
  spatialOrder,
} from "./edits";
import { ROW_PROPERTY, ROWS_PROPERTY, type RollScale, type Rows } from "./rows";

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

export type { ChangeDetails, CommitDetails } from "@ui-sdk/core";
export type { Note, NoteId, NoteLevel } from "./edits";
export type { RollScale } from "./rows";
export { type ScaleMark, scaleMarks } from "./scale";

/**
 * The piano roll, over its controller (`controller.ts`): the notes and their
 * selection, drawing, moving, resizing, selecting with a marquee, velocity
 * and the commands on the keys, all stay in the controller; the edits it
 * makes are in `edits.ts`, the rows in `rows.ts`.
 *
 * The roll sits on a timeline but has no provider to read it from: it takes
 * the timeline's duration, grid, zoom and playback position as options, which
 * are the values you give the timeline.
 */

/** A live playback position: what it holds now, and a way to hear it change. */
export interface PositionSource {
  getSnapshot: () => number;
  subscribe: (listener: () => void) => () => void;
}

/** The ids of the notes selected, held outside the roll, and a way to hear them change. */
export interface SelectionSource {
  getSnapshot: () => readonly NoteId[];
  subscribe: (listener: () => void) => () => void;
}

/** The pitches sounding in the roll, for a keyboard that lights them with no render. */
export interface ActivePitchesSource {
  getSnapshot: () => readonly number[];
  subscribe: (listener: () => void) => () => void;
}

/** A zoom held outside the roll, such as its timeline's: px per unit, or `null` while it fits, and a way to hear it change. */
export interface ZoomSource {
  getSnapshot: () => number | null;
  subscribe: (listener: () => void) => () => void;
}

export const UNIT_PROPERTY = "--timeline-unit";
export const OFFSET_PROPERTY = "--timeline-offset";
export const LENGTH_PROPERTY = "--timeline-length";
export { ROW_PROPERTY, ROWS_PROPERTY };
export const VELOCITY_PROPERTY = "--piano-roll-velocity";
export const CHANCE_PROPERTY = "--piano-roll-chance";
export const DEVIATION_PROPERTY = "--piano-roll-deviation";
export const LEVEL_PROPERTY = "--piano-roll-level";

const formatPosition = (value: number) => String(Math.round(value * 100) / 100);

const describeNote = (note: Note) =>
  `${pitchName(note.pitch)}, ${formatPosition(note.start)} to ${formatPosition(note.start + note.length)}`;

const describeVelocity = (velocity: number) => `${Math.round(velocity * 100)}%`;

/** Why a pitch sounds or stops: a key pressed or glided over, the keyboard, or a note drawn, picked up or moved. */
export type RollNoteReason = "draw" | "drag" | "glide" | "keyboard" | "press";

/** What a pitch about to sound reports. */
export interface RollNoteOnDetails {
  cancel: () => void;
  event?: Event;
  reason: RollNoteReason;
  source?: string;
  /** How hard it sounds, from 0 to 1. */
  velocity: number;
}

/** What a pitch that stops reports. */
export interface RollNoteOffDetails {
  event?: Event;
  reason: RollNoteReason;
}

export interface PianoRollPrimitiveOptions {
  /** Pitches sounding from outside: they light up their rows and keys. */
  activePitches?: readonly number[];
  createNoteId?: () => NoteId;
  /** The lanes' heights to start from. */
  defaultLanes?: Record<string, ResizeBox>;
  defaultSelection?: readonly NoteId[];
  defaultValue?: readonly Note[];
  disabled?: boolean;
  drawStyle?: "paint" | "stretch";
  /** The timeline's length, in its units. @default 1 */
  duration?: number;
  folded?: boolean | "scale";
  getNoteLabel?: (note: Note) => string;
  /** The heights of the velocity lanes, by `level`, as boxes (`height` is what matters): controlled when given. */
  lanes?: Record<string, ResizeBox>;
  maxPitch?: number;
  minLength?: number;
  minPitch?: number;
  mode?: "draw" | "select";
  /** A lane is resized by its handle, by a drag or a key: `details.cancel()` refuses it. */
  onLanesChange?: (
    lanes: Record<string, ResizeBox>,
    details: ChangeDetails
  ) => void;
  onNoteOff?: (pitch: number, details: RollNoteOffDetails) => void;
  /** A pitch is about to sound, from a key, a note or a gesture on the grid: `details.cancel()` keeps it from. */
  onNoteOn?: (pitch: number, details: RollNoteOnDetails) => void;
  onSelectionChange?: (
    selection: readonly NoteId[],
    details: ChangeDetails
  ) => void;
  onValueChange?: (value: Note[], details: ChangeDetails) => void;
  onValueCommit?: (value: Note[], details: CommitDetails) => void;
  /** The playback position, in the timeline's units. */
  position?: number;
  scale?: RollScale | null;
  selection?: readonly NoteId[];
  /**
   * The ids of the notes selected, held outside: a change is told to the notes
   * it takes and lets go, with no render. A press goes to
   * `onSelectionChange`, and the roll follows the source once it changes.
   * Over `selection`.
   */
  selectionSource?: SelectionSource;
  snapOffset?: number;
  snapPoints?: readonly number[];
  snapStep?: number;
  /** A live playback position, read when a gesture needs it. */
  source?: PositionSource;
  step?: number;
  value?: readonly Note[];
  /** The timeline's zoom, in px per unit; `null` while it fits its lane. */
  zoom?: number | null;
  /** The timeline's zoom held outside, which the roll follows with no render, as a timeline's element gives it. Over `zoom`. */
  zoomSource?: ZoomSource;
}

export interface PianoRollState {
  duration: number;
  /** Names a note for assistive technology. */
  getNoteLabel: ((note: Note) => string) | undefined;
  /** The lane being dragged by its handle, while a pointer holds it. */
  laneDraft: ResizeDraft | null;
  /** The velocity lanes' boxes, by level. */
  lanes: Record<string, ResizeBox>;
  selection: readonly NoteId[];
  source: PositionSource | undefined;
  /** The notes the roll holds. */
  value: readonly Note[];
  view: PianoRollSnapshot;
  /** Live: a zoom writes the lanes' scale straight to them, and no part renders for it. */
  zoom: number | null;
}

/** What every part reads of the roll. */
export interface PianoRollPublicState {
  disabled: boolean;
  folded: boolean;
  mode: "draw" | "select";
}

interface PartProps {
  id?: string;
}

/** The props of the parts that belong to a note. */
export interface NoteRef extends PartProps {
  /** The id of the note it belongs to. */
  note: NoteId;
}

export interface NotePublicState extends PianoRollPublicState {
  muted: boolean;
  selected: boolean;
}

export interface NoteEdgeState extends NotePublicState {
  edge: "end" | "start";
}

export interface RowPublicState extends PianoRollPublicState {
  active: boolean;
  color: "black" | "white";
  inScale: boolean;
  octave: boolean;
  outOfScale: boolean;
  scaleRoot: boolean;
}

export interface NotesPublicState extends PianoRollPublicState {
  /** The notes in reading order. */
  notes: readonly Note[];
}

export interface RowsPublicState extends PianoRollPublicState {
  /** The pitches drawn, highest first. */
  pitches: readonly number[];
}

/** What a key of the keyboard beside the roll reports when it sounds, as a piano reports it: the event can be missing. */
export interface KeyOnDetails {
  cancel: () => void;
  event?: Event;
  reason: string;
  source?: string;
  velocity?: number;
}

/** What a key reports when it is released. */
export interface KeyOffDetails {
  event?: Event;
  reason: string;
}

export interface KeysPublicState extends PianoRollPublicState {
  /** The pitches sounding: what reads them renders as they change. */
  active: readonly number[];
  /** The same as a live source, for a Piano's `activeNotesSource`: nothing renders as they change. */
  activeSource: ActivePitchesSource;
  /** Silences a pitch from a key. */
  keyOff: (pitch: number, details: KeyOffDetails) => void;
  /** Auditions a pitch from a key. */
  keyOn: (pitch: number, details: KeyOnDetails) => void;
  pitches: readonly number[];
}

const keyCallsOf = new WeakMap<
  PianoRollController,
  Pick<KeysPublicState, "keyOff" | "keyOn">
>();

/** The calls of the keys, made once for a controller so that the state stays equal between renders; the web keys call them too. */
export function keyCalls(controller: PianoRollController) {
  let calls = keyCallsOf.get(controller);
  if (!calls) {
    calls = {
      keyOff: (pitch, details) =>
        controller.keyOff(
          pitch,
          details as Parameters<PianoRollController["keyOff"]>[1]
        ),
      keyOn: (pitch, details) => {
        // The controller reads Shift from the event; a piano's key may report none.
        details.event ??= new Event(details.reason);
        // A piano reports its reason as a string, which the controller narrows to the ones a key gives.
        if (
          !controller.keyOn(
            pitch,
            details as unknown as Parameters<PianoRollController["keyOn"]>[1]
          )
        ) {
          details.cancel();
        }
      },
    };
    keyCallsOf.set(controller, calls);
  }
  return calls;
}

export interface VelocityProps extends NoteRef {
  getAriaValueText?: (velocity: number) => string;
  level?: NoteLevel;
  /** What the bar is known by, its level and its note (`barKey`): a velocity bar and a chance bar of one note are two parts. The adapters write it. */
  value?: string;
}

/** What a bar of a lane is known by: its level and its note, so that the bars of two lanes never share a part. */
export const barKey = (level: NoteLevel | undefined, note: NoteId) =>
  `${level ?? "velocity"}:${note}`;

export interface VelocityLaneProps extends PartProps {
  level?: NoteLevel;
}

/** The props of the parts that resize a lane: which lane, and the name its handle carries. */
export interface LaneRef extends PartProps {
  level?: NoteLevel;
}

/** What the lane's resize handle reads: whether a pointer is resizing it. */
export interface LanePublicState extends PianoRollPublicState {
  level: NoteLevel;
  resizing: boolean;
}

/** How far an arrow key moves a lane's edge, in px; Shift moves four times that. */
const LANE_STEP = 8;

/** How tall a lane starts, and how far it can go, in px. */
export const LANE_HEIGHT = { default: 56, max: 240, min: 32 };

/** The lanes the roll draws, at their starting height. */
const DEFAULT_LANES: Record<string, ResizeBox> = {
  chance: { height: LANE_HEIGHT.default, width: 1, x: 0, y: 0 },
  velocity: { height: LANE_HEIGHT.default, width: 1, x: 0, y: 0 },
};

export interface PianoRollApi {
  /** The pitches sounding, as a live source. */
  active: ActivePitchesSource;
  controller: PianoRollController;
  /** The order the notes were in when a gesture began: they keep their places in the DOM while it lasts. */
  frozen: { ids: NoteId[] | null };
  /** The grid element, once it binds. */
  grid: { el: HTMLElement | null };
  /** The state, read when it is needed: a render's keeps the zoom as it was. */
  latest: () => PianoRollState;
  /** The note elements, by id. */
  noteEls: Map<string, HTMLElement>;
  /** Resizes the velocity lanes: their handles drag and step them, within their bounds. */
  resize: ReturnType<typeof createResize>;
  /** The width there is for a lane, in px: not known until one is laid out. */
  room: { width: number };
  /** Gives the focus to what a gesture asked for, once it is mounted. */
  settleFocus: () => void;
  /** Replaces the notes as typed, or as an agent sets them: reports an `"input-change"` change and commit. */
  setValue: (value: readonly Note[], event?: Event) => void;
  /** The lanes the roll draws on, once they bind. */
  surfaces: Set<HTMLElement>;
  /** Follows `zoomSource` and `selectionSource` until the stop it returns, as the root does while it is in the page: a roll never shown keeps no listener on them. */
  watchSources: () => () => void;
}

type Slot<Props, Public = PianoRollPublicState> = SlotDefinition<
  PianoRollState,
  PianoRollApi,
  Props,
  Public
>;

/** The roll's slots, by name. */
export type PianoRollSlots = {
  grid: Slot<PartProps>;
  keys: Slot<PartProps, KeysPublicState>;
  marquee: Slot<PartProps>;
  note: Slot<NoteRef, NotePublicState>;
  "note-end": Slot<NoteRef, NoteEdgeState>;
  "note-start": Slot<NoteRef, NoteEdgeState>;
  notes: Slot<PartProps, NotesPublicState>;
  root: Slot<PartProps>;
  row: Slot<PartProps & { pitch: number }, RowPublicState>;
  rows: Slot<PartProps, RowsPublicState>;
  "selection-span": Slot<PartProps>;
  "stretch-end": Slot<
    PartProps,
    PianoRollPublicState & { edge: "end" | "start" }
  >;
  "stretch-start": Slot<
    PartProps,
    PianoRollPublicState & { edge: "end" | "start" }
  >;
  velocity: Slot<VelocityProps, NotePublicState>;
  "velocity-input": Slot<VelocityProps, object>;
  "velocity-lane": Slot<
    VelocityLaneProps,
    PianoRollPublicState & { level: NoteLevel }
  >;
  "velocity-resize-handle": Slot<LaneRef, LanePublicState>;
};

/** The type of `pianoRoll`, written out so a declaration can print it. */
export interface PianoRollPrimitive {
  options: Record<string, PropSpec> | undefined;
  slots: PianoRollSlots;
  (
    initialOptions: PianoRollPrimitiveOptions & { id: string }
  ): Omit<PrimitiveInstance, "api" | "get" | "types"> & {
    api: PianoRollApi;
    get: () => PianoRollState;
    types: {
      api: PianoRollApi;
      options: PianoRollPrimitiveOptions;
      slots: PianoRollSlots;
      state: PianoRollState;
    };
  };
}

/** The timeline the controller reads, from the options. */
function timelineOf(options: PianoRollPrimitiveOptions) {
  const duration = options.duration ?? 1;
  const snapStep = options.snapStep ?? 0;
  return {
    duration,
    grid: {
      offset: options.snapOffset ?? 0,
      points: options.snapPoints,
      step: snapStep,
    },
    position: () => options.source?.getSnapshot() ?? options.position ?? 0,
    step: options.step ?? (snapStep > 0 ? snapStep : duration / 100),
    zoom: options.zoom ?? null,
  };
}

/**
 * The width of one unit: a share of the lane when fitted, and when zoomed to a
 * lane that fills `room`, the width there is for it. The lane is then as wide
 * as its units, so a zoom changes its width alone: an inherited unit that
 * changed would restyle every note. In px when zoomed to less, or while the
 * room is not known.
 */
const unitLength = (zoom: number | null, duration: number, room: number) =>
  zoom === null || zoom * duration >= room
    ? `calc(100% / ${duration > 0 ? duration : 1})`
    : `${zoom}px`;

const placedAt = (value: number) => ({
  [OFFSET_PROPERTY]: String(value),
  left: `calc(var(${UNIT_PROPERTY}) * var(${OFFSET_PROPERTY}))`,
  position: "absolute",
});

const placedOver = (start: number, length: number) => ({
  ...placedAt(start),
  [LENGTH_PROPERTY]: String(length),
  width: `calc(var(${UNIT_PROPERTY}) * var(${LENGTH_PROPERTY}))`,
});

const placedOnRow = (row: number) => ({
  [ROW_PROPERTY]: String(row),
  height: `calc(100% / var(${ROWS_PROPERTY}))`,
  position: "absolute",
  top: `calc(100% * var(${ROW_PROPERTY}) / var(${ROWS_PROPERTY}))`,
});

/** A lane's unit, and how wide its units make it: none while fitted. */
const scaleOf = (
  { duration, zoom }: Pick<PianoRollState, "duration" | "zoom">,
  room: number
) => ({
  minWidth: zoom === null ? "" : `${duration * zoom}px`,
  unit: unitLength(zoom, duration, room),
});

/** What makes a lane of a surface the roll draws on: the unit its parts are placed with. */
const laneStyle = (api: PianoRollApi) => {
  const { minWidth, unit } = scaleOf(api.latest(), api.room.width);
  return {
    [UNIT_PROPERTY]: unit,
    contain: "layout style",
    "overflow-x": "clip",
    position: "relative",
    ...(minWidth ? { "min-width": minWidth } : {}),
  };
};

/** What a lane finds the box of its notes by. */
const NOTES_ATTRIBUTE = "data-lane-notes";

/** What a lane stretches through a zoom: the box of its notes, and what an author marks to stretch with it, such as its lines. */
const STRETCHED = `[${NOTES_ATTRIBUTE}], [data-lane-stretch]`;

/** How long the notes stay stretched after the last step of a zoom, in ms. */
const ZOOM_REST = 120;

/** How far the grid's notes are stretched, or drawn in, before they are laid out again: past it their borders show it. */
const NOTES_STRETCH = 1.5;

/** The same for a lane's bars, all of one width, which shows it sooner. */
const BARS_STRETCH = 1.15;

/** Writes what of `style` an element does not have yet. */
function writeStyle(el: HTMLElement, style: Record<string, string>) {
  for (const [name, value] of Object.entries(style)) {
    if (el.style.getPropertyValue(name) !== value) {
      el.style.setProperty(name, value);
    }
  }
}

/**
 * Takes a lane's notes through a zoom. A step lays none of them out: it
 * stretches the box they are in, and they are laid out again once the zoom
 * rests, or has stretched them by `most`. An element of the lane marked
 * `data-lane-stretch`, placed over it as the box is, is stretched with it. They
 * are looked for each time: a part drawn in several lanes binds in one alone.
 */
function stretchNotes(
  lane: HTMLElement,
  { latest }: PianoRollApi,
  most: number
) {
  /** The zoom the notes are laid out at. */
  let drawn = latest().zoom;
  let rest: ReturnType<typeof setTimeout> | undefined;
  let seen = drawn;
  /** Whether a zoom goes on: what the lane stretches is a layer of its own until it rests, drawn as the lane is once it does. */
  let moving = false;
  const place = () => {
    const { duration, zoom } = latest();
    const by = zoom === null || drawn === null ? 1 : zoom / drawn;
    // Stretched, the box is as wide as the time was and its notes take their unit from it; else it covers the lane and they take the lane's. Read back from the element, which a render may have written over.
    const stretched = by !== 1 && drawn !== null;
    const style = {
      [UNIT_PROPERTY]: stretched ? unitLength(null, duration, 0) : "",
      transform: stretched ? `scaleX(${by})` : "",
      width: stretched ? `${duration * (drawn ?? 0)}px` : "",
      "will-change": moving ? "transform" : "",
    };
    for (const box of lane.querySelectorAll<HTMLElement>(STRETCHED)) {
      writeStyle(box, style);
    }
  };
  place();
  return {
    follow: () => {
      const { zoom } = latest();
      if (zoom === seen) {
        // Notes laid out at this zoom have nothing to keep.
        if (zoom !== drawn) {
          place();
        }
        return;
      }
      seen = zoom;
      moving = true;
      clearTimeout(rest);
      const by = zoom === null || drawn === null ? most : zoom / drawn;
      if (by >= most || by <= 1 / most) {
        drawn = zoom;
      }
      place();
      rest = setTimeout(() => {
        drawn = latest().zoom;
        moving = false;
        place();
      }, ZOOM_REST);
    },
    stop: () => clearTimeout(rest),
  };
}

/**
 * Writes a lane's scale on it at each step of a zoom, which then renders
 * nothing, and takes its notes through it. The room is learned from the width
 * the lane is laid out at, before it is painted: its own when its units leave
 * some, else no more than they take. Returns how to stop.
 */
function followScale(
  el: HTMLElement,
  api: PianoRollApi,
  store: { subscribe: (listener: () => void) => () => void },
  most: number
) {
  const { latest, room, surfaces } = api;
  surfaces.add(el);
  const paint = (lane: HTMLElement) => {
    const { minWidth, unit } = scaleOf(latest(), room.width);
    if (lane.style.getPropertyValue(UNIT_PROPERTY) !== unit) {
      lane.style.setProperty(UNIT_PROPERTY, unit);
    }
    if (lane.style.minWidth !== minWidth) {
      lane.style.minWidth = minWidth;
    }
  };
  const observer =
    typeof ResizeObserver === "undefined"
      ? undefined
      : new ResizeObserver(([entry]) => {
          const width = entry?.contentRect.width ?? 0;
          const { duration, zoom } = latest();
          const units = (zoom ?? 0) * duration;
          // A pixel is the rounding of a width.
          const next = width > units + 1 ? width : Math.min(room.width, units);
          // A lane of no width is not shown.
          if (width > 0 && next !== room.width) {
            room.width = next;
            for (const surface of surfaces) {
              paint(surface);
            }
          }
        });
  observer?.observe(el);
  // The zoom may have been taken since the render.
  paint(el);
  const notes = stretchNotes(el, api, most);
  const off = store.subscribe(() => {
    paint(el);
    notes.follow();
  });
  return () => {
    off();
    notes.stop();
    observer?.disconnect();
    surfaces.delete(el);
  };
}

const publicOf = (state: PianoRollState): PianoRollPublicState => ({
  disabled: state.view.disabled,
  folded: state.view.folded,
  mode: state.view.mode,
});

const stateAttrs = (state: PianoRollState) => ({
  "data-disabled": state.view.disabled ? "" : undefined,
  "data-folded": state.view.folded ? "" : undefined,
  "data-mode": state.view.mode,
});

/** What a note and a row are called where a change of the view says what it reaches. */
const noteName = (id: NoteId) => `note ${id}`;
const rowName = (pitch: number) => `row ${pitch}`;

/** Calls `each` with what is in one set and not in the other, and says whether there was any. */
function differ<T>(
  before: ReadonlySet<T>,
  after: ReadonlySet<T>,
  each: (item: T) => void
) {
  let some = false;
  for (const [these, those] of [
    [before, after],
    [after, before],
  ] as const) {
    for (const item of these) {
      if (!those.has(item)) {
        some = true;
        each(item);
      }
    }
  }
  return some;
}

/**
 * What a change of the view reaches, by name: the notes and the rows that
 * changed, and the parts that show them all together. Every part, when what
 * they all show changed. A note dragged reaches its own parts, whatever the
 * roll holds.
 */
function moved(
  before: PianoRollSnapshot,
  after: PianoRollSnapshot,
  notify: (name: string) => void
) {
  if (
    before.disabled !== after.disabled ||
    before.folded !== after.folded ||
    before.mode !== after.mode ||
    before.rows !== after.rows
  ) {
    return true;
  }
  if (before.editing !== after.editing) {
    notify("editing");
  }
  if (before.gesture !== after.gesture) {
    notify("gesture");
  }
  if (before.band !== after.band) {
    notify("band");
  }
  if (differ(before.active, after.active, (pitch) => notify(rowName(pitch)))) {
    notify("active");
  }
  if (differ(before.selection, after.selection, (id) => notify(noteName(id)))) {
    notify("selection");
  }
  if (before.notes !== after.notes) {
    notify("notes");
    for (const note of after.notes) {
      if (before.noteById.get(note.id) !== note) {
        notify(noteName(note.id));
      }
    }
    for (const note of before.notes) {
      if (!after.noteById.has(note.id)) {
        notify(noteName(note.id));
      }
    }
  }
  return false;
}

/** Where the selection's span is: the time the selected notes cover. */
function spanAttrs({ view }: PianoRollState) {
  const span = selectionSpan(view.notes, view.selection);
  return {
    hidden: span === null ? "" : undefined,
    style: css({
      ...(span ? placedOver(span.start, span.end - span.start) : {}),
      bottom: "0",
      "pointer-events": "none",
      position: "absolute",
      top: "0",
    }),
  };
}

/** What the view is made from, which no part reads. */
const GIVEN = { selection: [], source: [], value: [] } as const;
/** The same, for a part that is no lane: it leaves the lanes' unit and heights to them. */
const PLACED = { ...GIVEN, laneDraft: [], zoom: [] } as const;

/** What a part hears that reads the view by the names given: with none, only what every part shows of it. */
const reads = (...names: readonly string[]) =>
  selects<PianoRollState, PianoRollApi, object>({
    ...PLACED,
    view: { moved, values: () => names },
  });
/** What a part of one note hears. */
const readsNote = selects<PianoRollState, PianoRollApi, NoteRef>({
  ...PLACED,
  view: { moved, values: ({ props }) => [noteName(props.note)] },
});
/** What a row hears. */
const readsRow = selects<PianoRollState, PianoRollApi, { pitch: number }>({
  ...PLACED,
  view: { moved, values: ({ props }) => [rowName(props.pitch)] },
});
/** What a lane and its handle hear. */
const readsLane = selects<PianoRollState, PianoRollApi, object>({
  ...GIVEN,
  view: { moved, values: () => [] },
});

const ids = new WeakMap<object, Map<string, NoteId>>();

/** The id a note is known by: a part carries it as text, a note's own may be a number. */
function idOf(state: PianoRollState, key: NoteId): NoteId {
  let known = ids.get(state.view);
  if (!known) {
    known = new Map(state.view.notes.map((note) => [String(note.id), note.id]));
    ids.set(state.view, known);
  }
  return known.get(String(key)) ?? key;
}

const noteOf = (state: PianoRollState, key: NoteId) =>
  state.view.noteById.get(idOf(state, key));

export const pianoRoll: PianoRollPrimitive = definePrimitive({
  agent: { actions: ["setValue"] },
  api: (context) => {
    const options = () => context.options() as PianoRollPrimitiveOptions;
    const change = createChange(context);
    const noteEls = new Map<string, HTMLElement>();
    const grid = { el: null as HTMLElement | null };
    // Focus that has to wait for the notes to render: a note just added, or where focus goes once the focused note is removed.
    let pending: { target: NoteId | null } | null = null;
    const settleFocus = () => {
      if (!pending) {
        return;
      }
      const element =
        pending.target === null ? grid.el : noteEls.get(String(pending.target));
      // A note not mounted yet takes the focus as it registers.
      if (element) {
        pending = null;
        element.focus({ preventScroll: true });
      }
    };

    const settings = () => {
      const wanted = options();
      const held = context.store.get();
      return {
        activePitches: wanted.activePitches,
        createNoteId: wanted.createNoteId,
        defaultSelection: wanted.defaultSelection,
        defaultValue: wanted.defaultValue,
        disabled: wanted.disabled ?? false,
        drawStyle: wanted.drawStyle,
        folded: wanted.folded ?? false,
        maxPitch: wanted.maxPitch ?? 72,
        minLength: wanted.minLength,
        minPitch: wanted.minPitch ?? 48,
        mode: wanted.mode ?? "select",
        onNoteOff: (pitch: number, details: RollNoteOffDetails) => {
          dispatch(context, "onNoteOff", pitch, {
            event: details.event,
            reason: details.reason,
          });
        },
        onNoteOn: (pitch: number, details: PianoRollNoteOnEventDetails) =>
          !dispatch(context, "onNoteOn", pitch, {
            event: details.event,
            reason: details.reason,
            velocity: details.velocity,
          }),
        onSelectionChange: (
          selection: readonly NoteId[],
          details: { event?: Event; reason: string }
        ) => {
          const reported = { event: details.event, reason: details.reason };
          // Held outside, the selection changes once its source does.
          return options().selectionSource
            ? !dispatch(context, "onSelectionChange", [...selection], reported)
            : change("selection", [...selection], reported);
        },
        onValueChange: (
          value: Note[],
          details: { event?: Event; reason: string }
        ) => change("value", value, details),
        onValueCommit: (
          value: Note[],
          details: { event?: Event; reason: string }
        ) => {
          dispatch(context, "onValueCommit", value, { ...details });
        },
        requestFocus: (target: NoteId | null) => {
          pending = { target };
          queueMicrotask(settleFocus);
        },
        scale: wanted.scale,
        selection: held.selection,
        timeline: timelineOf({
          ...wanted,
          zoom: held.zoom,
          source: held.source,
        }),
        value: held.value,
      };
    };

    const controller: PianoRollController = createPianoRollController(
      settings()
    );
    // The view going in the middle of a drag gives it up.
    context.onDestroy(controller.destroy);
    const show = () => {
      context.store.set({ view: controller.getSnapshot() });
    };
    const configure = () => {
      controller.setOptions(settings());
      show();
    };
    configure();
    context.onOptions(configure);
    // What is held outside: the store takes it whenever it changes, and the parts follow the store with no render.
    const sources = createSourceWatch(context);
    sources.follow(
      () => options().zoomSource,
      (zoom) => {
        if (zoom !== undefined && context.store.get().zoom !== zoom) {
          context.store.set({ zoom });
        }
      }
    );
    sources.follow(
      () => options().selectionSource,
      (selection) => {
        if (selection && context.store.get().selection !== selection) {
          context.store.set({ selection });
        }
      }
    );
    // What the controller reads of the held state: the notes, the selection and what the timeline gave.
    const watched = () => {
      const held = context.store.get();
      return [
        held.value,
        held.selection,
        held.zoom,
        held.source,
        held.duration,
      ];
    };
    let last = watched();
    context.onDestroy(
      context.store.subscribe(() => {
        const next = watched();
        if (next.some((value, index) => value !== last[index])) {
          last = next;
          configure();
        }
      })
    );
    context.onDestroy(controller.subscribe(show));
    let sounding: PianoRollSnapshot["active"] | undefined;
    let pitches: readonly number[] = [];
    const active: ActivePitchesSource = {
      getSnapshot: () => {
        const { view } = context.store.get();
        if (view.active !== sounding) {
          sounding = view.active;
          pitches = [...sounding];
        }
        return pitches;
      },
      subscribe: (listener) => context.store.subscribe(listener),
    };

    // The lanes' heights: one box each, resized by a handle on its top edge, kept within bounds and on the step of a key.
    const resize = createResize<PianoRollState>(context, {
      boxes: (state) => state.lanes,
      draft: "laneDraft",
      label: (key) => (key === "chance" ? "Chance lane" : "Velocity lane"),
      largeStep: () => LANE_STEP * 4,
      max: () => ({ height: LANE_HEIGHT.max, width: Number.POSITIVE_INFINITY }),
      min: () => ({ height: LANE_HEIGHT.min, width: 1 }),
      set: (value, details) => change("lanes", value, details),
      step: () => LANE_STEP,
    });

    return {
      active,
      controller,
      grid,
      frozen: { ids: null as NoteId[] | null },
      latest: () => context.store.get(),
      resize,
      noteEls,
      room: { width: Number.POSITIVE_INFINITY },
      settleFocus,
      surfaces: new Set<HTMLElement>(),
      setValue: (value: readonly Note[], event?: Event) =>
        controller.setValue(value, event),
      watchSources: sources.watch,
    };
  },
  controlled: ["value", "selection", "lanes"],
  // The notes and the selection are drawn from the view the controller makes of them: given back by the app that holds them, they would render every part to say nothing new.
  live: ["laneDraft", "selection", "value", "zoom"],
  name: "piano-roll",
  options: {
    activePitches: "value",
    createNoteId: "value",
    defaultLanes: "value",
    defaultSelection: "value",
    defaultValue: "value",
    disabled: "boolean",
    drawStyle: "string",
    duration: "number",
    folded: "value",
    getNoteLabel: "value",
    lanes: "value",
    maxPitch: "number",
    minLength: "number",
    minPitch: "number",
    mode: "string",
    onLanesChange: "callback",
    onNoteOff: "callback",
    onNoteOn: "callback",
    onSelectionChange: "callback",
    onValueChange: "callback",
    onValueCommit: "callback",
    position: "number",
    scale: "value",
    selection: "value",
    selectionSource: "value",
    snapOffset: "number",
    snapPoints: "value",
    snapStep: "number",
    source: "value",
    step: "number",
    value: "value",
    zoom: "value",
    zoomSource: "value",
  },
  slots: (slot) => {
    /** The note and the grid a gesture on a part of the note needs. */
    const noteGesture =
      (kind: "end" | "move" | "start") =>
      (
        event: PointerEvent,
        {
          api,
          el,
          props,
          store,
        }: {
          api: PianoRollApi;
          el: HTMLElement | undefined;
          props: NoteRef;
          store: { get: () => PianoRollState };
        }
      ) => {
        if (event.button !== 0) {
          return;
        }
        event.stopPropagation();
        const { grid } = api;
        if (store.get().view.disabled || !(el && grid.el)) {
          return;
        }
        event.preventDefault();
        (api.noteEls.get(String(props.note)) ?? el).focus({
          preventScroll: true,
        });
        api.controller.pressNote(
          idOf(store.get(), props.note),
          kind,
          event,
          el,
          grid.el
        );
      };

    const noteState = (
      state: PianoRollState,
      props: NoteRef
    ): NotePublicState => ({
      ...publicOf(state),
      muted: noteOf(state, props.note)?.muted ?? false,
      selected: state.view.selection.has(idOf(state, props.note)),
    });

    const edge = (kind: "end" | "start") =>
      slot({
        attrs: (state: PianoRollState, { props }: { props: NoteRef }) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          "data-edge": kind,
          "data-muted":
            (noteOf(state, props.note)?.muted ?? false) ? "" : undefined,
          "data-selected": state.view.selection.has(idOf(state, props.note))
            ? ""
            : undefined,
          style: css({ "touch-action": "none" }),
        }),
        direct: direct(["data-selected"]),
        on: { pointerdown: noteGesture(kind) },
        props: { note: "key" },
        selects: readsNote,
        state: (state: PianoRollState, { props }: { props: NoteRef }) => ({
          ...noteState(state, props),
          edge: kind,
        }),
      });

    const levelOf = (note: Note | undefined, level: NoteLevel) =>
      (note?.[level] as number | undefined) ?? 1;

    return {
      grid: slot({
        attrs: (state: PianoRollState, { api }: { api: PianoRollApi }) => ({
          ...stateAttrs(state),
          "data-timeline-lane": "",
          role: "group",
          style: css({ ...laneStyle(api), "touch-action": "none" }),
          tabindex: state.view.disabled ? "-1" : "0",
        }),
        bind: (el, part) => {
          part.api.grid.el = el;
          part.api.settleFocus?.();
          const off = followScale(el, part.api, part.store, NOTES_STRETCH);
          return () => {
            off();
            part.api.grid.el = null;
          };
        },
        on: {
          dblclick: (
            event: MouseEvent,
            { api, el }: { api: PianoRollApi; el: HTMLElement | undefined }
          ) => {
            if (el) {
              api.controller.doubleClickGrid(event, el);
            }
          },
          keydown: (
            event: KeyboardEvent,
            {
              api,
              el,
              store,
            }: {
              api: PianoRollApi;
              el: HTMLElement | undefined;
              store: { get: () => PianoRollState };
            }
          ) => {
            if (store.get().view.disabled) {
              return;
            }
            if (api.controller.keyGrid(event)) {
              event.preventDefault();
              return;
            }
            if (event.key !== "Enter" || event.target !== el) {
              return;
            }
            event.preventDefault();
            api.controller.addAtPlayback(event);
          },
          pointerdown: (
            event: PointerEvent,
            {
              api,
              el,
              store,
            }: {
              api: PianoRollApi;
              el: HTMLElement | undefined;
              store: { get: () => PianoRollState };
            }
          ) => {
            if (!el || event.button !== 0 || store.get().view.disabled) {
              return;
            }
            event.preventDefault();
            el.focus({ preventScroll: true });
            api.controller.pressGrid(event, el);
          },
        },
        selects: readsLane,
        state: (state: PianoRollState) => publicOf(state),
      }),
      keys: slot({
        attrs: (state: PianoRollState) => ({
          ...stateAttrs(state),
          // A grid of one cell: the keyboard drawn inside takes the part's whole height and width.
          style: css({
            display: "grid",
            "grid-template-columns": "minmax(0, 1fr)",
            "grid-template-rows": "minmax(0, 1fr)",
          }),
        }),
        selects: reads("active"),
        state: (state: PianoRollState, { api }: { api: PianoRollApi }) => ({
          ...publicOf(state),
          active: [...state.view.active],
          activeSource: api.active,
          ...keyCalls(api.controller),
          pitches: state.view.rows.pitches,
        }),
      }),
      marquee: slot({
        attrs: (state: PianoRollState) => {
          const band: PianoRollBand | null = state.view.band;
          return {
            ...stateAttrs(state),
            "aria-hidden": "true",
            hidden: band === null ? "" : undefined,
            style: css({
              height: band ? `${band.height}px` : undefined,
              left: band ? `${band.left}px` : undefined,
              "pointer-events": "none",
              position: "absolute",
              top: band ? `${band.top}px` : undefined,
              width: band ? `${band.width}px` : undefined,
            }),
          };
        },
        selects: reads("band"),
        state: (state: PianoRollState) => publicOf(state),
      }),
      note: slot({
        attrs: (state: PianoRollState, { props }: { props: NoteRef }) => {
          const note = noteOf(state, props.note);
          const selected = state.view.selection.has(idOf(state, props.note));
          return {
            ...stateAttrs(state),
            "aria-disabled": state.view.disabled ? "true" : undefined,
            "aria-label": note
              ? (state.getNoteLabel ?? describeNote)(note)
              : undefined,
            "aria-pressed": String(selected),
            "data-muted": (note?.muted ?? false) ? "" : undefined,
            "data-note": String(props.note),
            "data-selected": selected ? "" : undefined,
            hidden: note ? undefined : "",
            role: "button",
            style: css(
              note
                ? {
                    ...placedOver(note.start, note.length),
                    ...placedOnRow(state.view.rows.rowOf(note.pitch)),
                    [VELOCITY_PROPERTY]: String(note.velocity ?? 1),
                    [CHANCE_PROPERTY]: String(note.chance ?? 1),
                    "pointer-events": "auto",
                    "touch-action": "none",
                  }
                : {}
            ),
            tabindex: state.view.disabled ? "-1" : "0",
          };
        },
        bind: (el, part) => {
          const id = String(part.props.note);
          part.api.noteEls.set(id, el);
          part.api.settleFocus?.();
          return () => {
            if (part.api.noteEls.get(id) === el) {
              part.api.noteEls.delete(id);
            }
          };
        },
        // A press writes what it changes on the note itself, with no render.
        direct: direct(["aria-pressed", "data-selected"]),
        on: {
          blur: (event: FocusEvent, { api }: { api: PianoRollApi }) =>
            api.controller.releaseKey(event),
          dblclick: (
            event: MouseEvent,
            {
              api,
              props,
              store,
            }: {
              api: PianoRollApi;
              props: NoteRef;
              store: { get: () => PianoRollState };
            }
          ) => {
            event.stopPropagation();
            if (!store.get().view.disabled) {
              api.controller.doubleClickNote(
                idOf(store.get(), props.note),
                event
              );
            }
          },
          keydown: (
            event: KeyboardEvent,
            {
              api,
              props,
              store,
            }: {
              api: PianoRollApi;
              props: NoteRef;
              store: { get: () => PianoRollState };
            }
          ) => {
            if (store.get().view.disabled) {
              return;
            }
            if (api.controller.shortcut(event)) {
              event.preventDefault();
              // Handled: the grid around the note would run it again.
              event.stopPropagation();
              return;
            }
            if (api.controller.keyNote(idOf(store.get(), props.note), event)) {
              event.preventDefault();
            }
          },
          keyup: (event: KeyboardEvent, { api }: { api: PianoRollApi }) => {
            if (event.key === "ArrowUp" || event.key === "ArrowDown") {
              api.controller.releaseKey(event);
            }
          },
          pointerdown: noteGesture("move"),
        },
        props: { note: "key" },
        selects: readsNote,
        state: (state: PianoRollState, { props }: { props: NoteRef }) =>
          noteState(state, props),
      }),
      "note-end": edge("end"),
      "note-start": edge("start"),
      // The notes in reading order: a note moved past another keeps its place in the DOM while it is dragged.
      notes: slot({
        // The box its lane stretches through a zoom, as wide as the time. Its render writes none of what the lane writes on it, and one that wrote over it would leave the notes placed, unstretched until the next step. The parts under it, such as a handle of the selection's span, keep their presses.
        attrs: (state: PianoRollState) => ({
          ...stateAttrs(state),
          [NOTES_ATTRIBUTE]: "",
          style: css({
            inset: "0",
            "pointer-events": "none",
            position: "absolute",
            "transform-origin": "0 0",
          }),
        }),
        selects: reads("editing", "notes"),
        state: (state: PianoRollState, { api }: { api: PianoRollApi }) => {
          const { frozen } = api;
          let ordered = spatialOrder(state.view.notes);
          if (state.view.editing) {
            frozen.ids ??= ordered.map((note) => note.id);
            const known = new Map(
              state.view.notes.map((entry) => [entry.id, entry])
            );
            const { ids: order } = frozen;
            const kept = order.flatMap((id) => known.get(id) ?? []);
            const added = ordered.filter((entry) => !order.includes(entry.id));
            ordered = [...kept, ...added];
          } else {
            frozen.ids = null;
          }
          return { ...publicOf(state), notes: ordered };
        },
      }),
      root: slot({
        // The gesture going on is said here alone, where a part's styles read it: said by every part, each press and each release had the browser style all of them again.
        attrs: (state: PianoRollState) => ({
          ...stateAttrs(state),
          "data-editing": state.view.editing ? "" : undefined,
          "data-gesture": state.view.gesture ?? undefined,
          "data-has-selection": state.view.selection.size > 0 ? "" : undefined,
          style: css({
            [ROWS_PROPERTY]: String(state.view.rows.pitches.length),
          }),
        }),
        bind: (_el, part) => part.api.watchSources(),
        direct: direct(["data-editing", "data-gesture", "data-has-selection"]),
        selects: reads("editing", "gesture", "selection"),
        state: (state: PianoRollState) => publicOf(state),
      }),
      row: slot({
        attrs: (
          state: PianoRollState,
          { props }: { props: PartProps & { pitch: number } }
        ) => {
          const view = rowState(state, Number(props.pitch));
          return {
            ...stateAttrs(state),
            "aria-hidden": "true",
            "data-selected": view.active ? "" : undefined,
            "data-color": view.color,
            "data-in-scale": view.inScale ? "" : undefined,
            "data-octave": view.octave ? "" : undefined,
            "data-out-of-scale": view.outOfScale ? "" : undefined,
            "data-pitch": String(props.pitch),
            "data-scale-root": view.scaleRoot ? "" : undefined,
            style: css({
              ...placedOnRow(state.view.rows.rowOf(Number(props.pitch))),
              left: "0",
              "pointer-events": "none",
              right: "0",
            }),
          };
        },
        direct: direct(["data-selected"]),
        props: { pitch: "key" },
        selects: readsRow,
        state: (
          state: PianoRollState,
          { props }: { props: PartProps & { pitch: number } }
        ) => rowState(state, Number(props.pitch)),
      }),
      rows: slot({
        attrs: (state: PianoRollState) => ({
          ...stateAttrs(state),
          style: css({ display: "contents" }),
        }),
        selects: reads(),
        state: (state: PianoRollState) => ({
          ...publicOf(state),
          pitches: state.view.rows.pitches,
        }),
      }),
      "selection-span": slot({
        attrs: (state: PianoRollState) => ({
          ...stateAttrs(state),
          "aria-hidden": "true",
          ...spanAttrs(state),
        }),
        // What `live` writes as the selection changes, which no render has to.
        direct: { attach: () => () => undefined, names: ["hidden", "style"] },
        live: live(spanAttrs),
        selects: reads("notes", "selection"),
        state: (state: PianoRollState) => publicOf(state),
      }),
      "stretch-end": stretch("end", slot),
      "stretch-start": stretch("start", slot),
      velocity: slot<VelocityProps, NotePublicState>({
        attrs: (state: PianoRollState, { props }: { props: VelocityProps }) => {
          const note = noteOf(state, props.note);
          const level = props.level ?? "velocity";
          const value = levelOf(note, level);
          return {
            ...stateAttrs(state),
            "data-muted": (note?.muted ?? false) ? "" : undefined,
            "data-note": String(props.note),
            "data-selected": state.view.selection.has(idOf(state, props.note))
              ? ""
              : undefined,
            hidden: note ? undefined : "",
            style: css(
              note
                ? {
                    ...placedAt(note.start),
                    [LEVEL_PROPERTY]: String(value),
                    [VELOCITY_PROPERTY]: String(note.velocity ?? 1),
                    [CHANCE_PROPERTY]: String(note.chance ?? 1),
                    [DEVIATION_PROPERTY]: String(note.deviation ?? 0),
                    bottom: "0",
                    height: `calc(var(${LEVEL_PROPERTY}) * 100%)`,
                    "pointer-events": "auto",
                    "touch-action": "none",
                  }
                : {}
            ),
          };
        },
        direct: direct(["data-selected"]),
        on: {
          pointerdown: (
            event: PointerEvent,
            {
              api,
              el,
              props,
              store,
            }: {
              api: PianoRollApi;
              el: HTMLElement | undefined;
              props: VelocityProps;
              store: { get: () => PianoRollState };
            }
          ) => {
            if (!el || event.button !== 0 || store.get().view.disabled) {
              return;
            }
            event.preventDefault();
            el.querySelector<HTMLInputElement>('input[type="range"]')?.focus({
              preventScroll: true,
            });
            api.controller.pressVelocity(
              idOf(store.get(), props.note),
              event,
              el,
              el.closest<HTMLElement>("[data-timeline-lane]"),
              props.level ?? "velocity"
            );
          },
        },
        props: {
          getAriaValueText: "value",
          level: "string",
          note: "string",
          value: "string",
        },
        selects: readsNote,
        state: (
          state: PianoRollState,
          { props }: { props: VelocityProps }
        ) => ({
          ...publicOf(state),
          muted: noteOf(state, props.note)?.muted ?? false,
          selected: state.view.selection.has(idOf(state, props.note)),
        }),
      }),
      "velocity-input": slot<VelocityProps, object>({
        attrs: (state: PianoRollState, { props }: { props: VelocityProps }) => {
          const note = noteOf(state, props.note);
          const value = levelOf(note, props.level ?? "velocity");
          return {
            "aria-valuetext": (props.getAriaValueText ?? describeVelocity)(
              value
            ),
            disabled: state.view.disabled ? "" : undefined,
            max: "1",
            min: "0",
            step: "any",
            style: css(hiddenInput),
            type: "range",
            value: String(value),
          };
        },
        on: {
          change: (
            event: Event,
            {
              api,
              el,
              props,
              store,
            }: {
              api: PianoRollApi;
              el: HTMLElement | undefined;
              props: VelocityProps;
              store: { get: () => PianoRollState };
            }
          ) =>
            api.controller.setVelocity(
              idOf(store.get(), props.note),
              Number((el as HTMLInputElement).value),
              event,
              props.level ?? "velocity"
            ),
          keydown: (
            event: KeyboardEvent,
            {
              api,
              props,
              store,
            }: {
              api: PianoRollApi;
              props: VelocityProps;
              store: { get: () => PianoRollState };
            }
          ) => {
            if (store.get().view.disabled) {
              return;
            }
            if (
              api.controller.keyVelocity(
                idOf(store.get(), props.note),
                event,
                props.level ?? "velocity"
              )
            ) {
              event.preventDefault();
            }
          },
        },
        props: {
          getAriaValueText: "value",
          level: "string",
          note: "string",
          value: "string",
        },
        selects: readsNote,
      }),
      // A lane for the notes' velocities, or their chances: a press between the bars paints in draw mode.
      "velocity-lane": slot<
        VelocityLaneProps,
        PianoRollPublicState & { level: NoteLevel }
      >({
        attrs: (
          state: PianoRollState,
          { api, props }: { api: PianoRollApi; props: VelocityLaneProps }
        ) => {
          const level = props.level ?? "velocity";
          return {
            ...stateAttrs(state),
            "data-level": level,
            "data-timeline-lane": "",
            role: "group",
            style: css({
              ...laneStyle(api),
              height: `var(--resize-height, ${api.resize.box(state, level).height}px)`,
            }),
          };
        },
        bind: (el, part) => followScale(el, part.api, part.store, BARS_STRETCH),
        // A drag's height, written as it moves, with no render.
        live: live<PianoRollState, PianoRollApi, VelocityLaneProps>(
          (state, { api, props }) => ({
            style: api.resize.style(state, props.level ?? "velocity"),
          })
        ),
        on: {
          // A bar takes its own presses; one on the lane between them paints.
          pointerdown: (
            event: PointerEvent,
            {
              api,
              el,
              props,
            }: {
              api: PianoRollApi;
              el: HTMLElement | undefined;
              props: VelocityLaneProps;
            }
          ) => {
            if (el && !event.defaultPrevented) {
              api.controller.paintLevels(event, el, props.level ?? "velocity");
            }
          },
        },
        props: { level: "key" },
        selects: readsLane,
        state: (
          state: PianoRollState,
          { props }: { props: VelocityLaneProps }
        ) => ({ ...publicOf(state), level: props.level ?? "velocity" }),
      }),
      // The lane's top edge: drag it up to make the lane taller, or use the arrows; a double-click gives the height up.
      "velocity-resize-handle": slot<LaneRef, LanePublicState>({
        attrs: (state: PianoRollState, { api, props }) => ({
          ...stateAttrs(state),
          ...api.resize.handleAttrs("n"),
          "data-resizing": api.resize.dragging(state, props.level ?? "velocity")
            ? ""
            : undefined,
        }),
        on: {
          dblclick: (event, { api, props }) => {
            const level = props.level ?? "velocity";
            api.resize.resizeTo(
              level,
              DEFAULT_LANES[level] ?? DEFAULT_LANES.velocity,
              { event, reason: "imperative" }
            );
          },
          keydown: (event, { api, props }) => {
            api.resize.keydown(event, props.level ?? "velocity", "n");
          },
          pointerdown: (event, { api, el, props }) => {
            // The lane's own press (to paint) is not this one.
            event.stopPropagation();
            if (el && event.button === 0) {
              api.resize.pointerdown(event, props.level ?? "velocity", "n", el);
            }
          },
        },
        props: { level: "key" },
        selects: readsLane,
        state: (state: PianoRollState, { api, props }) => ({
          ...publicOf(state),
          level: props.level ?? "velocity",
          resizing: Boolean(
            api.resize.dragging(state, props.level ?? "velocity")
          ),
        }),
      }),
    };
  },
  state: (options: PianoRollPrimitiveOptions): PianoRollState => {
    const notes = options.value ?? options.defaultValue ?? [];
    const selection =
      options.selectionSource?.getSnapshot() ??
      options.selection ??
      options.defaultSelection ??
      [];
    const zoom = options.zoomSource
      ? options.zoomSource.getSnapshot()
      : (options.zoom ?? null);
    const view = createPianoRollController({
      defaultValue: options.defaultValue,
      disabled: options.disabled ?? false,
      folded: options.folded ?? false,
      maxPitch: options.maxPitch ?? 72,
      minPitch: options.minPitch ?? 48,
      mode: options.mode ?? "select",
      scale: options.scale,
      selection,
      timeline: timelineOf({ ...options, zoom }),
      value: notes,
    }).getSnapshot();
    return {
      duration: options.duration ?? 1,
      laneDraft: null,
      lanes: options.lanes ?? options.defaultLanes ?? DEFAULT_LANES,
      getNoteLabel: options.getNoteLabel,
      selection,
      source: options.source,
      value: notes,
      view,
      zoom,
    };
  },
  sync: (options: PianoRollPrimitiveOptions) => ({
    duration: options.duration ?? 1,
    getNoteLabel: options.getNoteLabel,
    ...(options.value === undefined ? {} : { value: options.value }),
    // A selection held outside is the store's own, which the source sets.
    ...(options.selection === undefined || options.selectionSource
      ? {}
      : { selection: options.selection }),
    source: options.source,
    // A zoom held outside is the store's own, which the source sets.
    ...(options.zoomSource ? {} : { zoom: options.zoom ?? null }),
  }),
});

/** What a row reads: whether it sounds, its colour and its place in the scale. */
function rowState(state: PianoRollState, pitch: number): RowPublicState {
  const { rows, active } = state.view;
  const pitchClass = ((pitch % 12) + 12) % 12;
  const inScale = rows.scale?.includes(pitchClass) ?? false;
  return {
    ...publicOf(state),
    active: active.has(pitch),
    color: isBlackKey(pitch) ? "black" : "white",
    inScale,
    octave: pitchClass === 0,
    outOfScale: rows.scale !== null && !inScale,
    scaleRoot: (rows as Rows).root === pitchClass,
  };
}

/** A handle on the selection's span that stretches the selected notes from one edge. */
function stretch(
  kind: "end" | "start",
  slot: SlotFactory<PianoRollState, PianoRollApi>
) {
  return slot({
    attrs: (state: PianoRollState) => ({
      ...stateAttrs(state),
      "aria-hidden": "true",
      "data-edge": kind,
      style: css({
        [kind === "start" ? "left" : "right"]: "0",
        bottom: "0",
        "pointer-events": "auto",
        position: "absolute",
        top: "0",
        "touch-action": "none",
      }),
    }),
    on: {
      pointerdown: (
        event: PointerEvent,
        { api, el }: { api: PianoRollApi; el: HTMLElement | undefined }
      ) => {
        if (api.grid.el && el) {
          event.stopPropagation();
          api.controller.pressStretch(kind, event, el, api.grid.el);
        }
      },
    },
    selects: reads(),
    state: (state: PianoRollState) => ({ ...publicOf(state), edge: kind }),
  });
}
