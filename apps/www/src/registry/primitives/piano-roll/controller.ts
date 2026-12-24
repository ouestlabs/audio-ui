import { bindDrag, type ChangeOptions, createAutoScroll } from "@ui-sdk/core";
import { clamp } from "@ui-sdk/core/number";
import { bypassesGrid, type Grid, snapMove, snapToGrid } from "../grid";
import { type MeasuredBox, measuredBox } from "../measured-box";
import {
  cellStart,
  changeLevel,
  duplicateAfter,
  duplicateNotes,
  holdNote,
  keyboardEdit,
  moveNotes,
  type Note,
  type NoteId,
  type NoteLevel,
  notesWithin,
  pasteNotes,
  quantizeNotes,
  type RollBounds,
  resizeNotes,
  sameNotes,
  sanitizeNote,
  selectionSpan,
  setDeviation,
  snapEdgeDelta,
  spatialOrder,
  stretchNotes,
} from "./edits";
import { type RollScale, type Rows, rollRows } from "./rows";

/** What a change reports: ui-sdk's `ChangeOptions`, with the reason and the event it was made from. */
type ChangeEventDetails<Reason extends string, E extends Event> = Required<
  ChangeOptions<Reason>
> & { event: E };

/** What a commit reports once a gesture ends. */
type CommitEventDetails<Reason extends string, E extends Event> = Required<
  ChangeOptions<Reason>
> & { event: E };

/** The overflow values of an element that scrolls. */
const SCROLLS = /auto|scroll|overlay/;

/** The nearest element around `element` that scrolls, along either axis. */
function scrollerOf(element: Element): HTMLElement | null {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const style = getComputedStyle(node);
    const scrolls = (overflow: string, size: number, room: number) =>
      SCROLLS.test(overflow) && size > room;
    if (
      scrolls(style.overflowY, node.scrollHeight, node.clientHeight) ||
      scrolls(style.overflowX, node.scrollWidth, node.clientWidth)
    ) {
      return node;
    }
  }
  return null;
}

/** A gesture between two frames is followed in steps this long, in px, so a quick stroke misses no cell. */
const STROKE_SAMPLE_PX = 4;

/** The points of a stroke from `from` to `to`, at most `spacing` px apart, so it touches every cell it crosses. */
function strokePoints(
  from: { x: number; y: number },
  x: number,
  y: number,
  spacing: number
) {
  const count = Math.max(
    1,
    Math.ceil(Math.hypot(x - from.x, y - from.y) / Math.max(spacing, 0.5))
  );
  return Array.from({ length: count }, (_, index) => {
    const t = (index + 1) / count;
    return { x: from.x + (x - from.x) * t, y: from.y + (y - from.y) * t };
  });
}

/** How far a pointer moves before a press on the grid or a note becomes a drag. */
export const DRAG_THRESHOLD = 4;
/** What the arrow keys change a velocity by; Page Up/Down move five times as far. */
const VELOCITY_STEP = 0.05;
const VELOCITY_LARGE_STEP = 0.25;
const EMPTY_NOTES: readonly Note[] = [];
const EMPTY_IDS: readonly NoteId[] = [];
const NO_GRID: Grid = { offset: 0, step: 0 };

/** Delete or Backspace alone, which no note has taken already: with a modifier, the key is the editor's around the roll. */
const plainDelete = (event: KeyboardEvent) =>
  (event.key === "Delete" || event.key === "Backspace") &&
  !(
    event.defaultPrevented ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    event.shiftKey
  );

const ARROWS = new Set(["ArrowDown", "ArrowLeft", "ArrowRight", "ArrowUp"]);

/** An arrow no note took, with Shift or none: the grid's, for the selection. */
const plainArrow = (event: KeyboardEvent) =>
  ARROWS.has(event.key) &&
  !(event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey);

/** What a change did to the notes. */
export type PianoRollEdit =
  | "add"
  | "chance"
  | "deviation"
  | "duplicate"
  | "move"
  | "paste"
  | "quantize"
  | "remove"
  | "resize"
  | "set"
  | "stretch"
  | "velocity";

type Edited<Details> = Details & {
  /** A gesture reuses one `edit` for all of its changes. */
  edit: PianoRollEdit;
};

/** What `onValueChange` receives with each change: the `edit` it made (one for every change of a gesture), the reason, the event behind it, and `cancel()` to refuse the change. */
export type PianoRollChangeEventDetails =
  | Edited<ChangeEventDetails<"draw" | "drag", PointerEvent>>
  | Edited<ChangeEventDetails<"keyboard", KeyboardEvent>>
  | Edited<ChangeEventDetails<"double-click", MouseEvent>>
  | Edited<ChangeEventDetails<"input-change", Event>>
  | Edited<ChangeEventDetails<"cancel", Event>>;
/** Why the notes changed: `"draw"`, `"drag"`, `"keyboard"`, `"double-click"`, `"input-change"`, or `"cancel"` when a drag given up puts them back as they were, which nothing commits. */
export type PianoRollChangeEventReason = PianoRollChangeEventDetails["reason"];
/** What `onValueCommit` receives once a gesture ends: the `edit` it made (one for every change of a gesture), the reason and the event behind it. */
export type PianoRollCommitEventDetails =
  | Edited<CommitEventDetails<"draw" | "drag", PointerEvent>>
  | Edited<CommitEventDetails<"keyboard", KeyboardEvent>>
  | Edited<CommitEventDetails<"double-click", MouseEvent>>
  | Edited<CommitEventDetails<"input-change", Event>>;
/** Why the notes were committed: the same reasons as a change. */
export type PianoRollCommitEventReason = PianoRollCommitEventDetails["reason"];

/** What `onSelectionChange` receives: the reason (`"press"`, `"marquee"`, `"draw"`, `"drag"`, `"keyboard"`, `"double-click"`, or `"cancel"` when a drag given up puts it back), the event, and `cancel()` to refuse it. */
export type PianoRollSelectionEventDetails =
  | ChangeEventDetails<"press" | "marquee" | "draw" | "drag", PointerEvent>
  | ChangeEventDetails<"keyboard", KeyboardEvent>
  | ChangeEventDetails<"double-click", MouseEvent>
  | ChangeEventDetails<"cancel", Event>;

type WithVelocity<Details> = Details & {
  /** How hard the note is played, 0…1. */
  velocity: number;
};

/** Why a pitch sounds: a key pressed, glided onto or played from the keyboard, or a note drawn, picked up or moved. */
export type PianoRollNoteOnEventDetails =
  | WithVelocity<ChangeEventDetails<"press" | "glide", PointerEvent>>
  | WithVelocity<ChangeEventDetails<"keyboard", KeyboardEvent>>
  | WithVelocity<ChangeEventDetails<"draw" | "drag", PointerEvent>>;

/** What `onNoteOff` receives when a pitch stops: the reason and the event. */
export type PianoRollNoteOffEventDetails =
  | CommitEventDetails<"press" | "glide" | "draw" | "drag", PointerEvent>
  | CommitEventDetails<"keyboard", FocusEvent | KeyboardEvent>;

/** A key pressed on the keyboard beside the roll, before it sounds. */
export type PianoRollKeyDetails =
  | ChangeEventDetails<"press" | "glide", PointerEvent>
  | ChangeEventDetails<"keyboard", KeyboardEvent>;

/** A selection rectangle, in px from the grid's top left corner. */
export interface PianoRollBand {
  height: number;
  left: number;
  top: number;
  width: number;
}

/** The timeline the roll sits in: its length, grid, zoom and playback position. */
export interface PianoRollTimeline {
  duration: number;
  grid: Grid;
  /** The playback position, in the timeline's units. */
  position: () => number;
  step: number;
  /** Pixels per unit, or null when the timeline fits its lane. */
  zoom: number | null;
}

/** The options of `createPianoRollController`: the notes and the selection, each held or controlled, the timeline, the pitch range and shortest note, the mode, the draw style, the scale and folding, and the callbacks. */
export interface PianoRollOptions {
  activePitches?: readonly number[];
  /** Returns the id of a note drawn, added or duplicated. Defaults to `"note-<n>"`, skipping ids in use. */
  createNoteId?: () => NoteId;
  defaultSelection?: readonly NoteId[];
  defaultValue?: readonly Note[];
  disabled?: boolean;
  /**
   * What a drag does after a press on the grid in draw mode: stretch the note
   * drawn, or paint a note in each grid cell the pointer crosses, on the
   * pitch under it, or with Alt on the first one. @default "stretch"
   */
  drawStyle?: "paint" | "stretch";
  /** Whether only the pitches carrying notes get a row, and with `"scale"` those in `scale` too. @default false */
  folded?: boolean | "scale";
  /** @default 72 */
  maxPitch?: number;
  /** The shortest a note can be, in the timeline's units. Defaults to the timeline's grid step. */
  minLength?: number;
  /** @default 48 */
  minPitch?: number;
  /** What a press on empty grid does: draw a note, or start a selection rectangle. @default "select" */
  mode?: "draw" | "select";
  onNoteOff?: (pitch: number, details: PianoRollNoteOffEventDetails) => void;
  /** Returns `false` to keep the pitch from sounding. */
  onNoteOn?: (
    pitch: number,
    details: PianoRollNoteOnEventDetails
  ) => boolean | undefined;
  /** Returns `false` to refuse the selection. */
  onSelectionChange?: (
    selection: readonly NoteId[],
    details: PianoRollSelectionEventDetails
  ) => boolean | undefined;
  /** Returns `false` to refuse the change. */
  onValueChange?: (
    value: Note[],
    details: PianoRollChangeEventDetails
  ) => boolean | undefined;
  onValueCommit?: (value: Note[], details: PianoRollCommitEventDetails) => void;
  /** Asks the view to move focus to a note, or to the grid with `null`, once it has rendered. */
  requestFocus?: (target: NoteId | null) => void;
  /** The scale whose rows are marked, and which `folded: "scale"` keeps. */
  scale?: RollScale | null;
  selection?: readonly NoteId[];
  timeline: PianoRollTimeline;
  value?: readonly Note[];
}

/** What a view draws the roll from. */
export interface PianoRollSnapshot {
  /** Pitches sounding: auditioned here, or listed in `activePitches`. */
  active: ReadonlySet<number>;
  band: PianoRollBand | null;
  bounds: RollBounds;
  disabled: boolean;
  /** Whether a pointer is drawing, moving, resizing or selecting notes. */
  editing: boolean;
  folded: boolean;
  /** The gesture going on, by name: none while the pointer does nothing. */
  gesture: RollGestureName | null;
  mode: "draw" | "select";
  noteById: ReadonlyMap<NoteId, Note>;
  /** The notes as displayed. */
  notes: readonly Note[];
  rows: Rows;
  selection: ReadonlySet<NoteId>;
}

/** Which pointer handle a note gesture takes: its body, or one of its edges. */
export type PianoRollNoteHandle = "end" | "move" | "start";

/** What `createPianoRollController` returns: the snapshot to draw from, and a call for each gesture, key and command that edits the notes or the selection. */
export interface PianoRollController {
  /** Adds a note at the playback position, from the keyboard. Returns `true` when the note is added. */
  addAtPlayback: (event: KeyboardEvent) => boolean;
  /** Gives up the gesture going on, as its view goes: the notes as they were, never committed. */
  destroy: () => void;
  doubleClickGrid: (event: MouseEvent, grid: HTMLElement) => void;
  doubleClickNote: (id: NoteId, event: MouseEvent) => void;
  getSnapshot: () => PianoRollSnapshot;
  /** Handles a key on the grid: a command, Escape clears the selection, Cmd/Ctrl+A selects all. Returns `true` when the grid takes the key. */
  keyGrid: (event: KeyboardEvent) => boolean;
  /** Handles a key on a note: Delete removes, Enter and Space toggle its selection, arrows move it, Shift + arrows resize it. Returns `true` when the note takes the key. */
  keyNote: (id: NoteId, event: KeyboardEvent) => boolean;
  keyOff: (pitch: number, details: PianoRollNoteOffEventDetails) => void;
  /** A key on the keyboard beside the roll: sounds it, or with Shift selects the notes on its row. */
  keyOn: (pitch: number, details: PianoRollKeyDetails) => boolean;
  /** Handles a key on a velocity's input, or a chance's with `level` "chance". Returns `true` when it takes the key. */
  keyVelocity: (id: NoteId, event: KeyboardEvent, level?: NoteLevel) => boolean;
  /**
   * Starts a press on a velocity or chance lane in draw mode: a drag paints
   * every bar under the pointer, in the grid cell it is over, to the
   * pointer's height. Does nothing in select mode.
   */
  paintLevels: (
    event: PointerEvent,
    lane: HTMLElement,
    level?: NoteLevel
  ) => void;
  /** Starts a press on the grid: a draw in draw mode, or a selection rectangle. */
  pressGrid: (event: PointerEvent, grid: HTMLElement) => void;
  /** Starts a press on a note: a drag moves it, or resizes it from an edge; Alt copies, Shift toggles its selection. */
  pressNote: (
    id: NoteId,
    handle: PianoRollNoteHandle,
    event: PointerEvent,
    element: HTMLElement,
    grid: HTMLElement
  ) => void;
  /** Starts a press on one edge of the selection's span: a drag stretches the selected notes in time from the other edge. */
  pressStretch: (
    edge: "end" | "start",
    event: PointerEvent,
    element: HTMLElement,
    grid: HTMLElement
  ) => void;
  /**
   * Starts a press on a velocity bar, or a chance bar with `level` "chance": a
   * drag changes the selection's, or the note's. On a velocity bar with
   * Cmd/Ctrl, the drag sets how far the velocity may stray instead.
   */
  pressVelocity: (
    id: NoteId,
    event: PointerEvent,
    element: HTMLElement,
    lane: HTMLElement | null,
    level?: NoteLevel
  ) => void;
  /** Stops the pitch a key moved a note to, once the key is released. */
  releaseKey: (event: Event) => void;
  setOptions: (options: PianoRollOptions) => void;
  /** Replaces the notes as typed, or as an agent sets them, each kept on the roll: reports an `"input-change"` change and commit. */
  setValue: (notes: readonly Note[], event?: Event) => void;
  /** Sets a velocity, or a chance with `level` "chance", from an input, reporting an `"input-change"` change and commit. */
  setVelocity: (
    id: NoteId,
    value: number,
    event: Event,
    level?: NoteLevel
  ) => void;
  /** Handles a Cmd/Ctrl command: copy, cut, paste, duplicate, quantize. Returns `true` when the key is one of them. */
  shortcut: (event: KeyboardEvent) => boolean;
  subscribe: (listener: () => void) => () => void;
}

/** One pointer gesture on a note, from press to release. */
interface NoteGesture {
  anchor: Note;
  changed: boolean;
  /** Alt was held: the drag carries copies off and leaves the notes. */
  copy: boolean;
  edit: PianoRollEdit;
  grid: HTMLElement;
  /** Where the grid was on screen when the gesture began: a scroller moving it since moves the pointer's place in it. */
  gridLeft: number;
  gridTop: number;
  handle: PianoRollNoteHandle;
  /** The notes the gesture moves: the selection, or just this note. */
  ids: ReadonlySet<NoteId>;
  /** The notes when the gesture began: every move is measured from them. */
  origin: Note[];
  rowHeight: number;
  /** The rows when the gesture began, which a folded roll changes under it. */
  rows: Rows;
  sounding: number | null;
  started: boolean;
  startX: number;
  startY: number;
}

/** One pointer gesture on the grid: a note drawn to its end, or a selection rectangle. */
type GridGesture =
  | {
      grid: HTMLElement;
      id: NoteId;
      kind: "draw";
      sounding: number | null;
      start: number;
      started: boolean;
      startX: number;
      startY: number;
    }
  | {
      /** The cells painted, by their start, so a cell is painted once. */
      cells: Set<number>;
      grid: HTMLElement;
      /** The notes painted, kept selected together. */
      ids: NoteId[];
      kind: "paint";
      /** The pitch of the first note: Alt keeps the next ones on it. */
      pitch: number;
      sounding: number | null;
    }
  | {
      /** What was selected before, kept when Shift started the rectangle. */
      base: readonly NoteId[];
      grid: HTMLElement;
      kind: "marquee";
      x: number;
      y: number;
    };

interface VelocityGesture {
  changed: boolean;
  /** Cmd/Ctrl was held on a velocity bar: the drag sets the deviation. */
  deviation: boolean;
  /** The lane's height: a drag across all of it goes from silent to full. */
  height: number;
  id: NoteId;
  ids: ReadonlySet<NoteId>;
  level: NoteLevel;
  origin: Note[];
  startY: number;
}

/** One drag across a lane in draw mode, painting the bars under the pointer. */
interface PaintLevelGesture {
  changed: boolean;
  lane: HTMLElement;
  level: NoteLevel;
}

/** One drag of an edge of the selection's span, stretching it from the other. */
interface StretchGesture {
  /** The edge that stays put. */
  anchor: number;
  changed: boolean;
  edge: "end" | "start";
  grid: HTMLElement;
  ids: ReadonlySet<NoteId>;
  /** Where the dragged edge was. */
  moving: number;
  origin: Note[];
}

/** What a gesture began from: the notes and the selection, put back when it is given up. */
interface Before {
  notes: readonly Note[];
  selection: readonly NoteId[];
}

/**
 * What the pointer does on the roll: one gesture at a time, each with what it
 * began from. A new press ends the one going on first; Escape, a
 * pointercancel or the view going give it up.
 */
type RollGesture = { before: Before } & (
  | ({ kind: "note" } & NoteGesture)
  | GridGesture
  | ({ kind: "level" } & VelocityGesture)
  | ({ kind: "levels" } & PaintLevelGesture)
  | ({ kind: "stretch" } & StretchGesture)
);

/** What goes on, as the roll says it (`data-gesture`): notes moved, copied or resized, drawn or painted, a marquee, a level dragged, levels painted, the selection stretched. */
export type RollGestureName =
  | "chance"
  | "copy"
  | "deviation"
  | "draw"
  | "levels"
  | "marquee"
  | "move"
  | "paint"
  | "resize"
  | "stretch"
  | "velocity";

/** A gesture's name: pure. */
function gestureName(gesture: RollGesture | null): RollGestureName | null {
  if (!gesture) {
    return null;
  }
  if (gesture.kind === "note") {
    if (gesture.copy) {
      return "copy";
    }
    return gesture.handle === "move" ? "move" : "resize";
  }
  if (gesture.kind === "level") {
    return gesture.deviation ? "deviation" : gesture.level;
  }
  return gesture.kind;
}

/** A gesture on the grid: a note drawn, notes painted or a marquee. */
const onGrid = (
  gesture: RollGesture | null
): gesture is Extract<RollGesture, { kind: "draw" | "marquee" | "paint" }> =>
  gesture?.kind === "draw" ||
  gesture?.kind === "marquee" ||
  gesture?.kind === "paint";

/** The timeline's units under a point of an element, from its box, clamped to the timeline. */
function timeAt(
  rect: DOMRect,
  clientX: number,
  zoom: number | null,
  duration: number
): number {
  const unit = zoom ?? rect.width / Math.max(duration, Number.MIN_VALUE);
  const value = (clientX - rect.left) / Math.max(unit, Number.MIN_VALUE);
  return Math.min(duration, Math.max(0, value));
}

/** Where a gesture puts the notes once the pointer has moved by `units` across and `dy` px down. */
function draggedNotes(
  gesture: NoteGesture,
  units: number,
  dy: number,
  grid: Grid,
  bounds: RollBounds
): Note[] {
  const { anchor, handle } = gesture;
  if (handle !== "move") {
    return resizeNotes(
      gesture.origin,
      gesture.ids,
      handle,
      snapEdgeDelta(anchor, handle, units, grid),
      bounds
    );
  }
  const start = snapMove(anchor.start + units, anchor.start, grid);
  const rows = gesture.rowHeight > 0 ? Math.round(dy / gesture.rowHeight) : 0;
  return moveNotes(
    gesture.origin,
    gesture.ids,
    start - anchor.start,
    gesture.rows.step(anchor.pitch, rows) - anchor.pitch,
    bounds
  );
}

/** What a drag on a lane's bar edits: the velocity, its deviation, or the chance. */
function velocityEdit(gesture: VelocityGesture): PianoRollEdit {
  return gesture.deviation ? "deviation" : gesture.level;
}

/** What a gesture edits, which its changes and a cancel say. */
function editOf(gesture: RollGesture): PianoRollEdit {
  if (gesture.kind === "note") {
    return gesture.edit;
  }
  if (gesture.kind === "level") {
    return velocityEdit(gesture);
  }
  if (gesture.kind === "levels") {
    return gesture.level;
  }
  return gesture.kind === "stretch" ? "stretch" : "add";
}

/**
 * A piano roll's behavior with no view attached: its notes, held or
 * controlled, its selection and the pitches sounding, and every gesture and
 * key that edits them.
 */
export function createPianoRollController(
  initial: PianoRollOptions
): PianoRollController {
  let options = initial;
  /** Stops following the gesture going on, without ending it. */
  let release: (() => void) | undefined;
  // The boxes a gesture measured, kept till it ends: read on each move, after the move wrote, they made the browser lay the page out every frame.
  let measured: Map<Element, MeasuredBox> | null = null;
  const boxOf = (element: Element): DOMRect => {
    if (!measured) {
      return element.getBoundingClientRect();
    }
    let box = measured.get(element);
    if (!box) {
      box = measuredBox(element);
      measured.set(element, box);
    }
    return box.get();
  };
  /**
   * Follows a gesture. Near an edge of a scroller around the roll, the
   * scroller moves while the pointer is held there, and the gesture is placed
   * again under the pointer: a note dragged up reaches the rows above the ones
   * on screen. A gesture that is not about the rows or the time, such as a
   * velocity bar, does not scroll.
   */
  const follow = (
    target: HTMLElement,
    down: PointerEvent,
    move: (event: PointerEvent, from: { x: number; y: number }) => void,
    end: (event: PointerEvent) => void,
    scrolls = true
  ) => {
    measured = new Map();
    let latest: PointerEvent | null = null;
    // The scroller is found once, at the first move: the press has just written what it changed, which a search then would have the browser style and lay out at once. A pointer held past its edge still scrolls it, as if it sat on the edge.
    let scroller: HTMLElement | null | undefined = scrolls ? undefined : null;
    const edgeOf = (event: PointerEvent) => {
      if (scroller === undefined) {
        scroller = scrollerOf(target);
      }
      if (!scroller) {
        return { x: event.clientX, y: event.clientY };
      }
      const box = scroller.getBoundingClientRect();
      return {
        x: clamp(event.clientX, box.left + 1, box.right - 1),
        y: clamp(event.clientY, box.top + 1, box.bottom - 1),
      };
    };
    const scroll = scrolls
      ? createAutoScroll({
          ignore: () => target,
          onScroll: () => {
            if (latest) {
              move(latest, { x: latest.clientX, y: latest.clientY });
            }
          },
        })
      : null;
    // Where the pointer was at the last move: a gesture that draws along the way reads it.
    let from = { x: down.clientX, y: down.clientY };
    letGo();
    const unbind = bindDrag(target, down, {
      // Escape, or the browser taking the pointer, gives the gesture up.
      cancelOnEscape: true,
      onEnd: (event, canceled) => {
        letGo();
        if (canceled) {
          giveUp(event);
        } else {
          end(event);
        }
      },
      onMove: ({ event }) => {
        latest = event;
        const at = edgeOf(event);
        scroll?.update(at.x, at.y);
        move(event, from);
        from = { x: event.clientX, y: event.clientY };
      },
    });
    release = () => {
      unbind();
      scroll?.stop();
      for (const box of measured?.values() ?? []) {
        box.stop();
      }
      measured = null;
    };
  };
  const letGo = () => {
    const stopping = release;
    release = undefined;
    stopping?.();
  };
  const bounds = (): RollBounds => {
    const { duration, grid, step } = options.timeline;
    return {
      duration,
      maxPitch: options.maxPitch ?? 72,
      minLength: options.minLength ?? (grid.step > 0 ? grid.step : step),
      minPitch: options.minPitch ?? 48,
    };
  };

  // Notes: held by the roll, unless `value` is given.
  let uncontrolled: readonly Note[] | undefined;
  // Holds the notes a gesture edits until it ends, so a controlled value that
  // lags behind can't pull them back mid-gesture.
  let dragValue: Note[] | null = null;
  let editing = false;
  let sanitizedKey = "";
  let sanitized = new WeakMap<Note, Note>();
  let heldFor: readonly Note[] | null = null;
  let heldValue: readonly Note[] = EMPTY_NOTES;

  // Selection: held by the roll, unless `selection` is given.
  let uncontrolledSelection: readonly NoteId[] | undefined;
  let selectionFor: readonly NoteId[] | null = null;
  let selectionSet: ReadonlySet<NoteId> = new Set();

  // Pitches sounding, and the one a key moved a note to.
  let sounding = new Set<number>();
  let keySounding: number | null = null;
  let band: PianoRollBand | null = null;
  let gesture: RollGesture | null = null;
  // The length and velocity a drawn note gets: those last drawn or resized.
  let drawTemplate: { length: number; velocity: number } | null = null;
  let lastPitch: number | null = null;
  let clipboard: readonly Note[] = [];
  let nextId = 0;

  const listeners = new Set<() => void>();
  /** Whether what changes is held back, to be told at once: `"changed"` when something did. */
  let holding: "changed" | "no" | "yes" = "no";
  const notify = () => {
    if (holding !== "no") {
      holding = "changed";
      return;
    }
    for (const listener of listeners) {
      listener();
    }
  };
  /** Makes several changes that are told once, when the last is made. */
  const atOnce = (make: () => void) => {
    holding = "yes";
    try {
      make();
    } finally {
      const changed = (holding as string) === "changed";
      holding = "no";
      if (changed) {
        notify();
      }
    }
  };

  const displayed = (): readonly Note[] => {
    if (dragValue) {
      return dragValue;
    }
    const held =
      options.value ?? uncontrolled ?? options.defaultValue ?? EMPTY_NOTES;
    const key = JSON.stringify(bounds());
    if (held === heldFor && key === sanitizedKey) {
      return heldValue;
    }
    if (key !== sanitizedKey) {
      sanitized = new WeakMap<Note, Note>();
      sanitizedKey = key;
    }
    const limits = bounds();
    heldValue = held.map((note) => {
      const known = sanitized.get(note);
      if (known) {
        return known;
      }
      const next = holdNote(note, limits);
      sanitized.set(note, next);
      return next;
    });
    heldFor = held;
    return heldValue;
  };

  const selectedIds = (): ReadonlySet<NoteId> => {
    const list =
      options.selection ??
      uncontrolledSelection ??
      options.defaultSelection ??
      EMPTY_IDS;
    if (list !== selectionFor) {
      selectionFor = list;
      selectionSet = new Set(list);
    }
    return selectionSet;
  };

  let rowsKey = "";
  let rowsCache: Rows | null = null;
  const rowsFor = (notes: readonly Note[]): Rows => {
    const folded = options.folded ?? false;
    const min = options.minPitch ?? 48;
    const max = options.maxPitch ?? 72;
    // Only folded rows depend on which pitches carry notes.
    const pitchKey = folded
      ? [...new Set(notes.map((note) => note.pitch))]
          .sort((a, b) => a - b)
          .join(",")
      : "";
    const scale = options.scale ?? null;
    const key = `${folded}|${min}|${max}|${pitchKey}|${scale?.root}|${scale?.pitchClasses.join(",")}`;
    if (!rowsCache || key !== rowsKey) {
      rowsKey = key;
      rowsCache = rollRows(notes, min, max, folded, scale);
    }
    return rowsCache;
  };

  let noteMapFor: readonly Note[] | null = null;
  let noteMap: ReadonlyMap<NoteId, Note> = new Map();
  const noteById = (notes: readonly Note[]) => {
    if (notes !== noteMapFor) {
      noteMapFor = notes;
      noteMap = new Map(notes.map((note) => [note.id, note]));
    }
    return noteMap;
  };

  let activeHeld: ReadonlySet<number> = new Set();
  /** The pitches sounding: the same set while they are the same. */
  const activeSet = (): ReadonlySet<number> => {
    const active = new Set([...sounding, ...(options.activePitches ?? [])]);
    if (
      active.size !== activeHeld.size ||
      [...active].some((pitch) => !activeHeld.has(pitch))
    ) {
      activeHeld = active;
    }
    return activeHeld;
  };

  let snapshot: PianoRollSnapshot | null = null;
  const getSnapshot = (): PianoRollSnapshot => {
    const notes = displayed();
    const selection = selectedIds();
    const active = activeSet();
    const limits = bounds();
    const rows = rowsFor(notes);
    const disabled = options.disabled ?? false;
    const mode = options.mode ?? "select";
    const going = gestureName(gesture);
    if (
      snapshot &&
      snapshot.gesture === going &&
      snapshot.notes === notes &&
      snapshot.selection === selection &&
      snapshot.rows === rows &&
      snapshot.band === band &&
      snapshot.editing === editing &&
      snapshot.disabled === disabled &&
      snapshot.mode === mode &&
      snapshot.bounds.duration === limits.duration &&
      snapshot.bounds.minLength === limits.minLength &&
      snapshot.bounds.minPitch === limits.minPitch &&
      snapshot.bounds.maxPitch === limits.maxPitch &&
      snapshot.active === active
    ) {
      return snapshot;
    }
    snapshot = {
      active,
      band,
      bounds: limits,
      disabled,
      editing,
      folded: rows.folded,
      gesture: going,
      mode,
      noteById: noteById(notes),
      notes,
      rows,
      selection,
    };
    return snapshot;
  };

  /** Proposes new notes: reports them, and keeps them unless canceled. */
  const change = (next: Note[], details: PianoRollChangeEventDetails) => {
    if (sameNotes(next, displayed())) {
      return false;
    }
    if (options.onValueChange?.(next, details) === false) {
      return false;
    }
    if (options.value === undefined) {
      uncontrolled = next;
    } else if (editing) {
      dragValue = next;
    }
    notify();
    return true;
  };

  const commit = (value: Note[], details: PianoRollCommitEventDetails) => {
    options.onValueCommit?.(value, details);
  };

  /** Ends the editing, dropping the held notes: the controlled value rules again. */
  const endEditing = () => {
    editing = false;
    dragValue = null;
    notify();
  };

  /** What a gesture begins from, read as its press comes. */
  const beforeNow = (): Before => ({
    notes: displayed(),
    selection: [...selectedIds()],
  });

  /** What ends a gesture as its pointer is let go, by its kind. */
  const endOf = (current: RollGesture) => {
    if (current.kind === "note") {
      return endNote;
    }
    if (current.kind === "level") {
      return endVelocity;
    }
    if (current.kind === "levels") {
      return endPaintLevel;
    }
    return current.kind === "stretch" ? endStretch : endGrid;
  };

  /** Ends the gesture going on as if its pointer were let go: a new press, another finger's, ends it first. */
  const settle = (event: PointerEvent) => {
    const current = gesture;
    if (!current) {
      return;
    }
    letGo();
    endOf(current)(event);
  };

  /**
   * Gives the gesture going on up: the notes as they were, told once as a
   * change with reason `"cancel"` and never committed, the selection as it
   * was, what it sounded silenced.
   */
  const giveUp = (event: Event) => {
    const current = gesture;
    if (!current) {
      return;
    }
    gesture = null;
    band = null;
    const { notes, selection } = current.before;
    const changed =
      current.kind !== "marquee" && !sameNotes(notes, displayed());
    editing = false;
    dragValue = null;
    if (changed) {
      if (options.value === undefined) {
        uncontrolled = notes;
      }
      options.onValueChange?.([...notes], {
        cancel: () => undefined,
        edit: editOf(current),
        event,
        reason: "cancel",
      } as PianoRollChangeEventDetails);
    }
    select(selection, {
      event,
      reason: "cancel",
    } as PianoRollSelectionEventDetails);
    const pitch = "sounding" in current ? current.sounding : null;
    if (pitch !== null) {
      silence(pitch, {
        event,
        reason: current.kind === "note" ? "drag" : "draw",
      } as PianoRollNoteOffEventDetails);
    }
    notify();
  };

  /** Proposes a selection; returns whether it was applied. */
  const select = (
    ids: readonly NoteId[],
    details: PianoRollSelectionEventDetails
  ) => {
    const current = selectedIds();
    if (ids.length === current.size && ids.every((id) => current.has(id))) {
      return false;
    }
    if (options.onSelectionChange?.(ids, details) === false) {
      return false;
    }
    if (options.selection === undefined) {
      uncontrolledSelection = ids;
      selectionFor = null;
    }
    notify();
    return true;
  };

  const createId = (): NoteId => {
    if (options.createNoteId) {
      return options.createNoteId();
    }
    const taken = new Set(displayed().map((note) => note.id));
    let id = `note-${nextId}`;
    while (taken.has(id)) {
      nextId += 1;
      id = `note-${nextId}`;
    }
    nextId += 1;
    return id;
  };

  const sound = (pitch: number, details: PianoRollNoteOnEventDetails) => {
    if (options.disabled) {
      return false;
    }
    if (options.onNoteOn?.(pitch, details) === false) {
      return false;
    }
    lastPitch = pitch;
    sounding = new Set(sounding).add(pitch);
    notify();
    return true;
  };

  const silence = (pitch: number, details: PianoRollNoteOffEventDetails) => {
    const next = new Set(sounding);
    next.delete(pitch);
    sounding = next;
    notify();
    options.onNoteOff?.(pitch, details);
  };

  /** The length and velocity a note drawn or played gets: the last drawn or resized, else a grid cell, at least the shortest an edit makes. */
  const template = () => {
    const { minLength } = bounds();
    const cell = options.timeline.grid.step;
    return drawTemplate ?? { length: Math.max(cell, minLength), velocity: 1 };
  };

  const remember = (id: NoteId) => {
    const latest = displayed().find((note) => note.id === id);
    drawTemplate = {
      length: template().length,
      velocity: latest?.velocity ?? 1,
    };
  };

  /** Applies an edit from the keyboard and commits it at once; returns whether it was applied. */
  const applyKeyboard = (
    next: Note[],
    edit: PianoRollEdit,
    event: KeyboardEvent
  ) => {
    const details = {
      event,
      reason: "keyboard",
      edit,
    } as PianoRollChangeEventDetails;
    if (!change(next, details)) {
      return false;
    }
    commit(next, {
      edit,
      event,
      reason: "keyboard",
    } as PianoRollCommitEventDetails);
    return true;
  };

  /** Adds a note at `start` on `pitch`, of the length and velocity last drawn; returns it with the notes it made, or null. */
  const addNote = (
    start: number,
    pitch: number,
    reason: "double-click" | "draw" | "keyboard",
    event: Event
  ): { note: Note; notes: Note[] } | null => {
    const { length, velocity } = template();
    const note = sanitizeNote(
      { id: createId(), length, pitch, start, velocity },
      bounds()
    );
    const details = {
      event,
      reason,
      edit: "add" as const,
    } as PianoRollChangeEventDetails;
    const notes = [...displayed(), note];
    if (!change(notes, details)) {
      return null;
    }
    select([note.id], { event, reason } as PianoRollSelectionEventDetails);
    return { note, notes };
  };

  /** The timeline's units per px of the grid, which a drag converts with. */
  const unitsPerPixel = (grid: HTMLElement): number => {
    const { duration, zoom } = options.timeline;
    if (zoom !== null) {
      return 1 / zoom;
    }
    const { width } = boxOf(grid);
    return duration / Math.max(width, 1);
  };

  /** How far apart, in px, a stroke is followed over `element`: at most a grid cell, so none is missed. */
  const cellSpacing = (element: HTMLElement) => {
    const { step } = options.timeline.grid;
    return step > 0
      ? Math.min(STROKE_SAMPLE_PX, step / unitsPerPixel(element))
      : STROKE_SAMPLE_PX;
  };

  /** Where a note drawn under the pointer starts: the grid cell it is in. */
  const startAt = (
    grid: HTMLElement,
    event: { clientX: number; ctrlKey?: boolean; metaKey?: boolean }
  ) => {
    const { duration, grid: cells, zoom } = options.timeline;
    const raw = timeAt(boxOf(grid), event.clientX, zoom, duration);
    return bypassesGrid(event) ? raw : cellStart(raw, cells);
  };

  /** The pitch of the row under `clientY`. */
  const pitchAt = (grid: HTMLElement, clientY: number): number => {
    const rows = rowsFor(displayed());
    const count = rows.pitches.length;
    const rect = boxOf(grid);
    const row = clamp(
      Math.floor(((clientY - rect.top) / rect.height) * count),
      0,
      count - 1
    );
    return rows.pitchAt(row);
  };

  /** The notes a key press or a drag acts on: the selection, when the note is part of it. */
  const targetsOf = (id: NoteId): ReadonlySet<NoteId> =>
    selectedIds().has(id) ? selectedIds() : new Set([id]);

  const removeNotes = (
    anchor: NoteId,
    ids: ReadonlySet<NoteId>,
    reason: "double-click" | "keyboard",
    event: KeyboardEvent | MouseEvent
  ) => {
    const base = displayed();
    const order = spatialOrder(base);
    const index = order.findIndex((other) => other.id === anchor);
    const kept = (other: Note) => !ids.has(other.id);
    const neighbour =
      order.slice(index + 1).find(kept) ?? order.slice(0, index).findLast(kept);
    const next = base.filter(kept);
    const details = {
      event,
      reason,
      edit: "remove" as const,
    } as PianoRollChangeEventDetails;
    if (!change(next, details)) {
      return;
    }
    commit(next, {
      edit: "remove",
      event,
      reason,
    } as PianoRollCommitEventDetails);
    select(
      [...selectedIds()].filter((id) => !ids.has(id)),
      { event, reason } as PianoRollSelectionEventDetails
    );
    if (reason === "keyboard") {
      options.requestFocus?.(neighbour?.id ?? null);
    }
  };

  /** Adds `id` to the selection, or takes it out. */
  const toggleSelected = (
    id: NoteId,
    event: PointerEvent | KeyboardEvent,
    reason: "press" | "keyboard"
  ) => {
    const selection = selectedIds();
    const next = selection.has(id)
      ? [...selection].filter((other) => other !== id)
      : [...selection, id];
    select(next, { event, reason } as PianoRollSelectionEventDetails);
  };

  /** Sounds `pitch` instead of the pitch the gesture was sounding. */
  const audition = (
    current: NoteGesture,
    pitch: number,
    event: PointerEvent,
    velocity: number
  ) => {
    if (current.sounding === pitch) {
      return;
    }
    if (current.sounding !== null) {
      silence(current.sounding, { event, reason: "drag" });
    }
    const details = {
      event,
      reason: "drag",
      velocity,
    } as PianoRollNoteOnEventDetails;
    current.sounding = sound(pitch, details) ? pitch : null;
  };

  /** Swaps the notes being dragged for copies left on top of them. */
  const copyNotes = (current: NoteGesture, event: PointerEvent) => {
    const { copyOf, notes } = duplicateNotes(
      current.origin,
      current.ids,
      createId
    );
    const details = {
      event,
      reason: "drag",
      edit: "duplicate" as const,
    } as PianoRollChangeEventDetails;
    if (!change(notes, details)) {
      return;
    }
    current.origin = notes;
    current.ids = new Set(copyOf.values());
    current.anchor = {
      ...current.anchor,
      id: copyOf.get(current.anchor.id) ?? current.anchor.id,
    };
    current.edit = "duplicate";
    select([...current.ids], {
      event,
      reason: "drag",
    } as PianoRollSelectionEventDetails);
  };

  /** Moves a note's velocity or chance by `delta`, and that of the selection with it when the note is part of it. */
  const nudgeLevel = (
    id: NoteId,
    level: NoteLevel,
    delta: number,
    reason: "input-change" | "keyboard",
    event: Event
  ) => {
    const next = changeLevel(displayed(), targetsOf(id), level, delta);
    const details = {
      event,
      reason,
      edit: level,
    } as PianoRollChangeEventDetails;
    if (!change(next, details)) {
      return;
    }
    commit(next, {
      edit: level,
      event,
      reason,
    } as PianoRollCommitEventDetails);
    if (level === "velocity") {
      remember(id);
    }
  };

  // ---- grid

  const moveGrid = (event: PointerEvent, from: { x: number; y: number }) => {
    const current = gesture;
    if (!onGrid(current)) {
      return;
    }
    if (current.kind === "marquee") {
      moveMarquee(current, event);
      return;
    }
    if (current.kind === "paint") {
      // Every cell between the last move and this one is painted.
      const spacing = cellSpacing(current.grid);
      for (const point of strokePoints(
        from,
        event.clientX,
        event.clientY,
        spacing
      )) {
        movePaint(current, event, point);
      }
      return;
    }
    moveDraw(current, event);
  };

  /** Adds a note one grid cell long at `start` on `pitch`, painted by a drag; returns it, or null. */
  const paintNote = (start: number, pitch: number, event: PointerEvent) => {
    const cells = options.timeline.grid;
    const note = sanitizeNote(
      {
        id: createId(),
        length: cells.step > 0 ? cells.step : template().length,
        pitch,
        start,
        velocity: template().velocity,
      },
      bounds()
    );
    const details = {
      event,
      reason: "draw",
      edit: "add" as const,
    } as PianoRollChangeEventDetails;
    return change([...displayed(), note], details) ? note : null;
  };

  /** Sounds `pitch` in place of what the painting was sounding. */
  const soundPainted = (
    current: Extract<GridGesture, { kind: "paint" }>,
    pitch: number,
    event: PointerEvent
  ) => {
    if (current.sounding === pitch) {
      return;
    }
    if (current.sounding !== null) {
      silence(current.sounding, { event, reason: "draw" });
    }
    const details = {
      event,
      reason: "draw",
      velocity: template().velocity,
    } as PianoRollNoteOnEventDetails;
    current.sounding = sound(pitch, details) ? pitch : null;
  };

  const movePaint = (
    current: Extract<GridGesture, { kind: "paint" }>,
    event: PointerEvent,
    at: { x: number; y: number }
  ) => {
    const start = startAt(current.grid, {
      clientX: at.x,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
    });
    if (current.cells.has(start)) {
      return;
    }
    const pitch = event.altKey ? current.pitch : pitchAt(current.grid, at.y);
    const note = paintNote(start, pitch, event);
    if (!note) {
      return;
    }
    current.cells.add(start);
    current.ids.push(note.id);
    select([...current.ids], {
      event,
      reason: "draw",
    } as PianoRollSelectionEventDetails);
    soundPainted(current, pitch, event);
  };

  const moveMarquee = (
    current: Extract<GridGesture, { kind: "marquee" }>,
    event: PointerEvent
  ) => {
    const rect = boxOf(current.grid);
    const x = clamp(event.clientX - rect.left, 0, rect.width);
    const y = clamp(event.clientY - rect.top, 0, rect.height);
    band = {
      height: Math.abs(y - current.y),
      left: Math.min(x, current.x),
      top: Math.min(y, current.y),
      width: Math.abs(x - current.x),
    };
    const perPixel = unitsPerPixel(current.grid);
    const rowHeight = rect.height / rowsFor(displayed()).pitches.length;
    const within = notesWithin(
      displayed(),
      {
        end: (band.left + band.width) * perPixel,
        firstRow: Math.floor(band.top / rowHeight),
        lastRow: Math.ceil((band.top + band.height) / rowHeight) - 1,
        start: band.left * perPixel,
      },
      rowsFor(displayed()).rowOf
    );
    select([...new Set([...current.base, ...within])], {
      event,
      reason: "marquee",
    } as PianoRollSelectionEventDetails);
    notify();
  };

  const moveDraw = (
    current: Extract<GridGesture, { kind: "draw" }>,
    event: PointerEvent
  ) => {
    const dx = event.clientX - current.startX;
    const dy = event.clientY - current.startY;
    if (!current.started && dx * dx + dy * dy < DRAG_THRESHOLD ** 2) {
      return;
    }
    current.started = true;
    const { duration, grid, zoom } = options.timeline;
    const raw = timeAt(boxOf(current.grid), event.clientX, zoom, duration);
    const end = bypassesGrid(event) ? raw : snapToGrid(raw, grid);
    const length = Math.min(
      duration - current.start,
      Math.max(bounds().minLength, end - current.start)
    );
    const next = displayed().map((note) =>
      note.id === current.id ? { ...note, length } : note
    );
    change(next, {
      event,
      reason: "draw",
      edit: "add" as const,
    } as PianoRollChangeEventDetails);
  };

  const endGrid = (event: PointerEvent) => {
    const current = gesture;
    if (!onGrid(current)) {
      return;
    }
    gesture = null;
    if (current.kind === "marquee") {
      band = null;
      notify();
      return;
    }
    // Read before settling: the notes fall back to the known value after.
    const committed = [...displayed()];
    endEditing();
    const drawn =
      current.kind === "draw"
        ? committed.find((note) => note.id === current.id)
        : undefined;
    if (drawn) {
      drawTemplate = {
        length: drawn.length,
        velocity: drawTemplate?.velocity ?? 1,
      };
    }
    commit(committed, { edit: "add", event, reason: "draw" });
    if (current.sounding !== null) {
      silence(current.sounding, { event, reason: "draw" });
    }
  };

  /** Starts painting: the first note under the pointer, then one per cell the drag crosses. */
  const paintFrom = (
    event: PointerEvent,
    grid: HTMLElement,
    before: Before
  ) => {
    const start = startAt(grid, event);
    const pitch = pitchAt(grid, event.clientY);
    const note = paintNote(start, pitch, event);
    if (!note) {
      endEditing();
      return;
    }
    select([note.id], { event, reason: "draw" });
    grid.setPointerCapture?.(event.pointerId);
    const current: Extract<RollGesture, { kind: "paint" }> = {
      before,
      cells: new Set([note.start]),
      grid,
      ids: [note.id],
      kind: "paint",
      pitch: note.pitch,
      sounding: null,
    };
    gesture = current;
    soundPainted(current, note.pitch, event);
    follow(grid, event, moveGrid, endGrid);
  };

  const pressGrid: PianoRollController["pressGrid"] = (event, grid) => {
    if (options.disabled || event.button !== 0) {
      return;
    }
    settle(event);
    const before = beforeNow();
    if ((options.mode ?? "select") === "select") {
      const rect = grid.getBoundingClientRect();
      if (!event.shiftKey) {
        select([], { event, reason: "marquee" });
      }
      grid.setPointerCapture?.(event.pointerId);
      gesture = {
        base: event.shiftKey ? [...selectedIds()] : [],
        before,
        grid,
        kind: "marquee",
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };
      follow(grid, event, moveGrid, endGrid);
      return;
    }
    editing = true;
    notify();
    if (options.drawStyle === "paint") {
      paintFrom(event, grid, before);
      return;
    }
    const added = addNote(
      startAt(grid, event),
      pitchAt(grid, event.clientY),
      "draw",
      event
    );
    if (!added) {
      endEditing();
      return;
    }
    grid.setPointerCapture?.(event.pointerId);
    const soundingPitch = sound(added.note.pitch, {
      event,
      reason: "draw",
      velocity: added.note.velocity ?? 1,
    } as PianoRollNoteOnEventDetails)
      ? added.note.pitch
      : null;
    gesture = {
      before,
      grid,
      id: added.note.id,
      kind: "draw",
      sounding: soundingPitch,
      start: added.note.start,
      started: false,
      startX: event.clientX,
      startY: event.clientY,
    };
    follow(grid, event, moveGrid, endGrid);
  };

  const doubleClickGrid: PianoRollController["doubleClickGrid"] = (
    event,
    grid
  ) => {
    if (options.disabled || (options.mode ?? "select") !== "select") {
      return;
    }
    const added = addNote(
      startAt(grid, event),
      pitchAt(grid, event.clientY),
      "double-click",
      event
    );
    if (added) {
      commit(added.notes, { edit: "add", event, reason: "double-click" });
    }
  };

  const keyGrid: PianoRollController["keyGrid"] = (event) => {
    if (options.disabled) {
      return false;
    }
    if (shortcut(event)) {
      return true;
    }
    if (event.key === "Escape") {
      select([], { event, reason: "keyboard" });
      return true;
    }
    if (event.key === "a" && (event.metaKey || event.ctrlKey)) {
      select(
        displayed().map((note) => note.id),
        { event, reason: "keyboard" }
      );
      return true;
    }
    if (plainArrow(event)) {
      return arrowSelection(event);
    }
    return plainDelete(event) && deleteSelection(event);
  };

  /** The selection, Cmd+A's or a marquee's, moved or lengthened by an arrow as a note with the focus moves it: one step, false with nothing selected. */
  const arrowSelection = (event: KeyboardEvent) => {
    const chosen = selectedIds();
    if (chosen.size === 0) {
      return false;
    }
    const result = keyboardEdit(
      displayed(),
      chosen,
      event.key,
      event.shiftKey,
      options.timeline.step,
      bounds()
    );
    if (result) {
      applyKeyboard(result.notes, result.edit, event);
    }
    return true;
  };

  /** The selection, Cmd+A's or a marquee's, taken away in one step: false with nothing selected. */
  const deleteSelection = (event: KeyboardEvent) => {
    const chosen = selectedIds();
    if (chosen.size === 0) {
      return false;
    }
    if (
      applyKeyboard(
        displayed().filter((note) => !chosen.has(note.id)),
        "remove",
        event
      )
    ) {
      select([], { event, reason: "keyboard" });
    }
    return true;
  };

  const addAtPlayback: PianoRollController["addAtPlayback"] = (event) => {
    if (options.disabled) {
      return false;
    }
    const { pitches } = rowsFor(displayed());
    const pitch =
      lastPitch ?? pitches[Math.floor(pitches.length / 2)] ?? bounds().minPitch;
    const added = addNote(
      cellStart(options.timeline.position(), options.timeline.grid),
      pitch,
      "keyboard",
      event
    );
    if (!added) {
      return false;
    }
    commit(added.notes, { edit: "add", event, reason: "keyboard" });
    options.requestFocus?.(added.note.id);
    return true;
  };

  // ---- notes

  const moveNote = (event: PointerEvent) => {
    const current = gesture;
    if (current?.kind !== "note") {
      return;
    }
    // From where the pointer pressed in the grid to where it is in it now: the grid may have scrolled under a held pointer.
    const box = boxOf(current.grid);
    const dx = event.clientX - current.startX + (current.gridLeft - box.left);
    const dy = event.clientY - current.startY + (current.gridTop - box.top);
    if (!current.started) {
      if (dx * dx + dy * dy < DRAG_THRESHOLD ** 2) {
        return;
      }
      current.started = true;
      if (current.copy) {
        copyNotes(current, event);
      }
    }
    const next = draggedNotes(
      current,
      dx * unitsPerPixel(current.grid),
      dy,
      bypassesGrid(event) ? NO_GRID : options.timeline.grid,
      bounds()
    );
    const details = {
      event,
      reason: "drag",
      edit: current.edit,
    } as PianoRollChangeEventDetails;
    if (change(next, details)) {
      current.changed = true;
    }
    const moved = displayed().find((other) => other.id === current.anchor.id);
    if (moved) {
      audition(current, moved.pitch, event, current.anchor.velocity ?? 1);
    }
  };

  const endNote = (event: PointerEvent) => atOnce(() => letNoteGo(event));

  const letNoteGo = (event: PointerEvent) => {
    const current = gesture;
    if (current?.kind !== "note") {
      return;
    }
    gesture = null;
    // Read before settling: the notes fall back to the known value after.
    const committed = [...displayed()];
    endEditing();
    if (current.changed) {
      if (current.handle !== "move") {
        const resized = committed.find(
          (other) => other.id === current.anchor.id
        );
        if (resized) {
          drawTemplate = {
            length: resized.length,
            velocity: drawTemplate?.velocity ?? 1,
          };
        }
      }
      commit(committed, { edit: current.edit, event, reason: "drag" });
      if (current.edit === "duplicate") {
        // The copy is what was dragged: the keys should act on it next.
        options.requestFocus?.(current.anchor.id);
      }
    }
    if (current.sounding !== null) {
      silence(current.sounding, { event, reason: "drag" });
    }
  };

  const pressNote: PianoRollController["pressNote"] = (
    id,
    handle,
    event,
    element,
    grid
  ) => {
    if (options.disabled) {
      return;
    }
    settle(event);
    // Read before the selection and the press are written: after them, the browser would lay the roll out at once to answer.
    const rect = grid.getBoundingClientRect();
    const before = beforeNow();
    const selection = selectedIds();
    if (handle === "move" && event.shiftKey) {
      toggleSelected(id, event, "press");
      return;
    }
    let ids = selection;
    if (!selection.has(id)) {
      ids = new Set([id]);
      select([id], { event, reason: "press" });
    }
    const anchor = displayed().find((note) => note.id === id);
    if (!anchor) {
      return;
    }
    element.setPointerCapture?.(event.pointerId);
    const rows = rowsFor(displayed());
    const current: Extract<RollGesture, { kind: "note" }> = {
      anchor,
      before,
      changed: false,
      copy: handle === "move" && event.altKey,
      edit: handle === "move" ? "move" : "resize",
      grid,
      gridLeft: rect.left,
      gridTop: rect.top,
      handle,
      ids,
      origin: [...displayed()],
      rowHeight: rect.height / rows.pitches.length,
      rows,
      sounding: null,
      kind: "note",
      started: false,
      startX: event.clientX,
      startY: event.clientY,
    };
    atOnce(() => {
      editing = true;
      gesture = current;
      notify();
      audition(current, anchor.pitch, event, anchor.velocity ?? 1);
    });
    follow(element, event, moveNote, endNote);
  };

  const doubleClickNote: PianoRollController["doubleClickNote"] = (
    id,
    event
  ) => {
    if (!options.disabled) {
      removeNotes(id, new Set([id]), "double-click", event);
    }
  };

  const keyNote: PianoRollController["keyNote"] = (id, event) => {
    if (options.disabled) {
      return false;
    }
    if (event.key === "Delete" || event.key === "Backspace") {
      removeNotes(id, targetsOf(id), "keyboard", event);
      return true;
    }
    if (event.key === "Enter" || event.key === " ") {
      toggleSelected(id, event, "keyboard");
      return true;
    }
    const result = keyboardEdit(
      displayed(),
      targetsOf(id),
      event.key,
      event.shiftKey,
      options.timeline.step,
      bounds()
    );
    if (!result) {
      return false;
    }
    const before = displayed().find((note) => note.id === id)?.pitch;
    if (applyKeyboard(result.notes, result.edit, event)) {
      // Notes render in the order they are read, so a move can reorder them
      // and take the focus with it.
      options.requestFocus?.(id);
    }
    const after = displayed().find((note) => note.id === id);
    if (after && after.pitch !== before) {
      releaseKey(event);
      keySounding = sound(after.pitch, {
        event,
        reason: "keyboard",
        velocity: after.velocity ?? 1,
      } as PianoRollNoteOnEventDetails)
        ? after.pitch
        : null;
    }
    return true;
  };

  const releaseKey: PianoRollController["releaseKey"] = (event) => {
    if (keySounding === null) {
      return;
    }
    silence(keySounding, {
      event: event as FocusEvent | KeyboardEvent,
      reason: "keyboard",
    } as PianoRollNoteOffEventDetails);
    keySounding = null;
  };

  // ---- velocity

  const moveVelocity = (event: PointerEvent) => {
    const current = gesture;
    if (current?.kind !== "level" || !current.height) {
      return;
    }
    // Up is louder, or likelier: the bar follows the pointer.
    const delta = (current.startY - event.clientY) / current.height;
    const next = current.deviation
      ? setDeviation(current.origin, current.ids, delta)
      : changeLevel(current.origin, current.ids, current.level, delta);
    const details = {
      event,
      reason: "drag",
      edit: velocityEdit(current),
    } as PianoRollChangeEventDetails;
    if (change(next, details)) {
      current.changed = true;
    }
  };

  const endVelocity = (event: PointerEvent) => {
    const current = gesture;
    if (current?.kind !== "level") {
      return;
    }
    gesture = null;
    // Read before settling: the notes fall back to the known value after.
    const committed = [...displayed()];
    endEditing();
    if (current.changed) {
      commit(committed, { edit: velocityEdit(current), event, reason: "drag" });
      if (current.level === "velocity") {
        remember(current.id);
      }
    }
  };

  const pressVelocity: PianoRollController["pressVelocity"] = (
    id,
    event,
    element,
    lane,
    level = "velocity"
  ) => {
    if (options.disabled || event.button !== 0) {
      return;
    }
    settle(event);
    const before = beforeNow();
    const selection = selectedIds();
    if (event.shiftKey) {
      toggleSelected(id, event, "press");
      return;
    }
    // In draw mode the lane is a brush: the bars follow the pointer's height.
    if (
      (options.mode ?? "select") === "draw" &&
      lane &&
      !(event.metaKey || event.ctrlKey)
    ) {
      paintLevels(event, lane, level);
      return;
    }
    const height = lane?.getBoundingClientRect().height ?? 0;
    let ids = selection;
    if (!selection.has(id)) {
      ids = new Set([id]);
      select([id], { event, reason: "press" });
    }
    element.setPointerCapture?.(event.pointerId);
    editing = true;
    notify();
    gesture = {
      before,
      changed: false,
      deviation: level === "velocity" && (event.metaKey || event.ctrlKey),
      height,
      id,
      ids,
      kind: "level",
      level,
      origin: [...displayed()],
      startY: event.clientY,
    };
    follow(element, event, moveVelocity, endVelocity, false);
  };

  const keyVelocity: PianoRollController["keyVelocity"] = (
    id,
    event,
    level = "velocity"
  ) => {
    if (options.disabled) {
      return false;
    }
    const velocity = displayed().find((note) => note.id === id)?.[level] ?? 1;
    const target = {
      ArrowDown: velocity - VELOCITY_STEP,
      ArrowLeft: velocity - VELOCITY_STEP,
      ArrowRight: velocity + VELOCITY_STEP,
      ArrowUp: velocity + VELOCITY_STEP,
      End: 1,
      Home: 0,
      PageDown: velocity - VELOCITY_LARGE_STEP,
      PageUp: velocity + VELOCITY_LARGE_STEP,
    }[event.key];
    if (target === undefined) {
      return false;
    }
    nudgeLevel(id, level, target - velocity, "keyboard", event);
    return true;
  };

  const setVelocity: PianoRollController["setVelocity"] = (
    id,
    value,
    event,
    level = "velocity"
  ) => {
    const current = displayed().find((note) => note.id === id)?.[level] ?? 1;
    nudgeLevel(id, level, value - current, "input-change", event);
  };

  const setValue: PianoRollController["setValue"] = (notes, event) => {
    if (options.disabled) {
      return;
    }
    const limits = bounds();
    const next = notes.map((note) => holdNote(note, limits));
    const at = event ?? new Event("change");
    if (
      !change(next, {
        edit: "set",
        event: at,
        reason: "input-change",
      } as PianoRollChangeEventDetails)
    ) {
      return;
    }
    commit(next, {
      edit: "set",
      event: at,
      reason: "input-change",
    } as PianoRollCommitEventDetails);
  };

  // ---- painting a lane

  /** Sets the bars in the grid cell under the pointer to its height. */
  const movePaintLevel = (
    event: PointerEvent,
    at: { x: number; y: number } = { x: event.clientX, y: event.clientY }
  ) => {
    const current = gesture;
    if (current?.kind !== "levels") {
      return;
    }
    const rect = boxOf(current.lane);
    if (rect.height <= 0) {
      return;
    }
    const { duration, grid, zoom } = options.timeline;
    const time = timeAt(rect, at.x, zoom, duration);
    const from = grid.step > 0 ? cellStart(time, grid) : time;
    const to = grid.step > 0 ? from + grid.step : time;
    const value = clamp(1 - (at.y - rect.top) / rect.height, 0, 1);
    const hit = (note: Note) =>
      grid.step > 0 ? note.start >= from && note.start < to : false;
    const next = displayed().map((note) =>
      hit(note) && note[current.level] !== value
        ? { ...note, [current.level]: value }
        : note
    );
    const details = {
      event,
      reason: "draw",
      edit: current.level,
    } as PianoRollChangeEventDetails;
    if (change(next, details)) {
      current.changed = true;
    }
  };

  const endPaintLevel = (event: PointerEvent) => {
    const current = gesture;
    if (current?.kind !== "levels") {
      return;
    }
    gesture = null;
    // Read before settling: the notes fall back to the known value after.
    const committed = [...displayed()];
    endEditing();
    if (current.changed) {
      commit(committed, { edit: current.level, event, reason: "draw" });
    }
  };

  const paintLevels: PianoRollController["paintLevels"] = (
    event,
    lane,
    level = "velocity"
  ) => {
    if (
      options.disabled ||
      event.button !== 0 ||
      (options.mode ?? "select") !== "draw"
    ) {
      return;
    }
    settle(event);
    const before = beforeNow();
    event.preventDefault();
    lane.setPointerCapture?.(event.pointerId);
    editing = true;
    notify();
    gesture = { before, changed: false, kind: "levels", lane, level };
    movePaintLevel(event);
    follow(
      lane,
      event,
      (move, from) => {
        const spacing = cellSpacing(lane);
        for (const point of strokePoints(
          from,
          move.clientX,
          move.clientY,
          spacing
        )) {
          movePaintLevel(move, point);
        }
      },
      endPaintLevel
    );
  };

  // ---- stretch

  const moveStretch = (event: PointerEvent) => {
    const current = gesture;
    if (current?.kind !== "stretch") {
      return;
    }
    const { duration, grid, zoom } = options.timeline;
    const raw = timeAt(boxOf(current.grid), event.clientX, zoom, duration);
    const edge = bypassesGrid(event) ? raw : snapToGrid(raw, grid);
    const factor = (edge - current.anchor) / (current.moving - current.anchor);
    if (!(factor > 0)) {
      return;
    }
    const next = stretchNotes(
      current.origin,
      current.ids,
      factor,
      bounds(),
      current.anchor
    );
    const details = {
      event,
      reason: "drag",
      edit: "stretch" as const,
    } as PianoRollChangeEventDetails;
    if (change(next, details)) {
      current.changed = true;
    }
  };

  const endStretch = (event: PointerEvent) => {
    const current = gesture;
    if (current?.kind !== "stretch") {
      return;
    }
    gesture = null;
    // Read before settling: the notes fall back to the known value after.
    const committed = [...displayed()];
    endEditing();
    if (current.changed) {
      commit(committed, { edit: "stretch", event, reason: "drag" });
    }
  };

  const pressStretch: PianoRollController["pressStretch"] = (
    edge,
    event,
    element,
    grid
  ) => {
    if (options.disabled || event.button !== 0) {
      return;
    }
    settle(event);
    const before = beforeNow();
    const ids = selectedIds();
    const span = selectionSpan(displayed(), ids);
    if (!span || span.end <= span.start) {
      return;
    }
    event.preventDefault();
    element.setPointerCapture?.(event.pointerId);
    editing = true;
    notify();
    gesture = {
      anchor: edge === "end" ? span.start : span.end,
      before,
      changed: false,
      edge,
      grid,
      ids,
      kind: "stretch",
      moving: edge === "end" ? span.end : span.start,
      origin: [...displayed()],
    };
    follow(element, event, moveStretch, endStretch);
  };

  // ---- keys and commands

  const shortcut: PianoRollController["shortcut"] = (event) => {
    if (event.altKey) {
      return false;
    }
    const key = event.key.toLowerCase();
    const cells = options.timeline.grid;
    const copy = (cut: boolean) => {
      const chosen = selectedIds();
      if (chosen.size === 0) {
        return;
      }
      const current = displayed();
      clipboard = current.filter((note) => chosen.has(note.id));
      if (cut) {
        applyKeyboard(
          current.filter((note) => !chosen.has(note.id)),
          "remove",
          event
        );
        select([], { event, reason: "keyboard" });
      }
    };
    const duplicate = () => {
      const result = duplicateAfter(
        displayed(),
        selectedIds(),
        createId,
        bounds()
      );
      if (result && applyKeyboard(result.notes, "duplicate", event)) {
        select(result.copies, { event, reason: "keyboard" });
      }
    };
    const paste = () => {
      const result = pasteNotes(
        displayed(),
        clipboard,
        cellStart(options.timeline.position(), cells),
        createId,
        bounds()
      );
      if (result && applyKeyboard(result.notes, "paste", event)) {
        select(result.pasted, { event, reason: "keyboard" });
      }
    };
    // As in a DAW: with nothing selected, everything is quantized.
    const quantize = () => {
      const current = displayed();
      const chosen = selectedIds();
      const ids =
        chosen.size > 0 ? chosen : new Set(current.map((note) => note.id));
      applyKeyboard(
        quantizeNotes(
          current,
          ids,
          (start) => snapToGrid(start, cells),
          bounds()
        ),
        "quantize",
        event
      );
    };
    // With Shift the keys are left to the editor around the roll, such as Cmd+Shift+D to duplicate time.
    if (event.shiftKey) {
      return false;
    }
    const commands: Record<string, (() => void) | undefined> =
      event.metaKey || event.ctrlKey
        ? {
            c: () => copy(false),
            d: duplicate,
            v: paste,
            x: () => copy(true),
          }
        : { q: quantize };
    const run = commands[key];
    run?.();
    return run !== undefined;
  };

  const keyOn: PianoRollController["keyOn"] = (pitch, details) => {
    if (!details.event.shiftKey) {
      return sound(pitch, {
        ...details,
        velocity: 1,
      } as PianoRollNoteOnEventDetails);
    }
    if (details.reason === "glide") {
      return false;
    }
    // Takes every note on the row, or gives them all back.
    const row = displayed()
      .filter((note) => note.pitch === pitch)
      .map((note) => note.id);
    if (row.length === 0) {
      return false;
    }
    const selection = selectedIds();
    const all = row.every((id) => selection.has(id));
    select(
      all
        ? [...selection].filter((id) => !row.includes(id))
        : [...new Set([...selection, ...row])],
      {
        event: details.event,
        reason: details.reason,
      } as PianoRollSelectionEventDetails
    );
    return false;
  };

  const keyOff: PianoRollController["keyOff"] = (pitch, details) => {
    silence(pitch, details);
  };

  return {
    addAtPlayback,
    destroy: () => {
      const going = gesture;
      letGo();
      if (going) {
        giveUp(new Event("pointercancel"));
      }
    },
    doubleClickGrid,
    doubleClickNote,
    getSnapshot,
    keyGrid,
    keyNote,
    keyOff,
    keyOn,
    keyVelocity,
    pressGrid,
    pressNote,
    pressStretch,
    paintLevels,
    pressVelocity,
    releaseKey,
    setOptions: (next) => {
      options = next;
    },
    setValue,
    setVelocity,
    shortcut,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
