import type { ChangeDetails, CommitDetails } from "@ui-sdk/core";
import {
  bindDrag,
  byCellRange,
  type CellRange,
  createCellRange,
  createChange,
  createGridFocus,
  css,
  dispatch,
  type GridCell,
  type GridFocus,
  live,
  type PrimitiveInstance,
  type PropSpec,
  type SlotDefinition,
  selects,
  textToCells,
} from "@ui-sdk/core";
import { clamp } from "@ui-sdk/core/number";
import { definePrimitive } from "../assistive-inputs";

/** The pointer gesture that runs: one at a time. */
type Running = { data: Gesture; pointerId: number; stop: () => void };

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

/**
 * The step sequencer: a grid of steps to switch on and off, one row per
 * sound, painted by dragging, with a velocity bar under each step. It holds
 * two values, the pattern and the velocities, each controlled or its own.
 *
 * A cell and a velocity bar are written by the app with their `row` and their
 * `step`; the primitive keys them by the pair, as `cell`. A row may be
 * shorter than the longest: it loops at its own length, and its cells past
 * its end are outside (`data-outside`), taking no press, no paint and no key.
 * The step being played comes from a `source` and is marked straight in the
 * DOM, with `data-current`, on each row's own step (the step modulo the row's
 * length), so a clock ticking every step renders nothing.
 */

/** Which steps are on: a row per sound, a cell per step. */
/** The details of a change and of a commit, as the sequencer reports them. */
export type { ChangeDetails, CommitDetails } from "@ui-sdk/core";

export type Pattern = readonly (readonly boolean[])[];

/** Loudness per step, 0 to 1: a row per sound, like the pattern. A step it does not list is at full. */
export type Velocities = readonly (readonly number[])[];

/** A cell of the grid: its row and its step. */
export interface CellAddress {
  row: number;
  step: number;
}

/** The step being played, a live value an engine pushes to. */
export interface StepSource {
  getSnapshot: () => number;
  subscribe: (listener: () => void) => () => void;
}

/** What a step plays at until it is set. */
const DEFAULT_VELOCITY = 1;
/** What the arrow keys change a velocity by; Page Up and Page Down move five times as far. */
const VELOCITY_STEP = 0.05;
const VELOCITY_LARGE_STEP = 0.25;
/** A drag between two frames is followed in steps this long, in px, so a quick stroke misses no cell. */
const STROKE_SAMPLE_PX = 4;

const EMPTY: readonly never[] = [];

const cellKey = ({ row, step }: CellAddress) => `${row}:${step}`;

const isOn = (pattern: Pattern, { row, step }: CellAddress) =>
  pattern[row]?.[step] === true;

/** Whether a cell lies past its row's end: a row shorter than the longest has fewer steps, and loops at its own length. */
const isOutside = (pattern: Pattern, { row, step }: CellAddress) =>
  step >= (pattern[row]?.length ?? 0);

/** The steps of the longest row: how wide the grid is. */
const widthOf = (pattern: Pattern) =>
  pattern.reduce((widest, row) => Math.max(widest, row.length), 0);

/** The step a row of `length` steps plays while the pattern plays `step`: it loops at its own length. */
const ownStep = (step: number | null, length: number) =>
  step === null || length <= 0 ? null : step % length;

const velocityAt = (velocities: Velocities, { row, step }: CellAddress) =>
  velocities[row]?.[step] ?? DEFAULT_VELOCITY;

/** The length of each row, as one text to compare. */
const lengthsOf = (rows: readonly (readonly unknown[])[]) =>
  rows.map((row) => row.length).join(",");

/** `pattern` with one cell set. */
const setCell = (pattern: Pattern, { row, step }: CellAddress, on: boolean) =>
  pattern.map((cells, at) =>
    at === row
      ? cells.map((cell, index) => (index === step ? on : cell))
      : [...cells]
  );

/** `velocities` with one step set, grown to `rows` by `steps`. */
const setVelocity = (
  velocities: Velocities,
  { row, step }: CellAddress,
  velocity: number,
  rows: number,
  steps: number
) =>
  Array.from({ length: rows }, (_, rowAt) =>
    Array.from({ length: steps }, (_step, stepAt) =>
      rowAt === row && stepAt === step
        ? velocity
        : velocityAt(velocities, { row: rowAt, step: stepAt })
    )
  );

/** The velocity a press at `clientY` sets on a bar: its bottom is silent, its top full. */
const velocityAtY = (box: DOMRect, clientY: number) =>
  box.height <= 0
    ? DEFAULT_VELOCITY
    : clamp((box.bottom - clientY) / box.height, 0, 1);

/** The cell whose element holds the point. */
function cellAtPoint(
  nodes: ReadonlyMap<string, Element>,
  x: number,
  y: number
): CellAddress | null {
  for (const [key, node] of nodes) {
    const box = node.getBoundingClientRect();
    if (x >= box.left && x < box.right && y >= box.top && y < box.bottom) {
      const [row, step] = key.split(":").map(Number);
      return { row: row ?? 0, step: step ?? 0 };
    }
  }
  return null;
}

/** The points of a stroke from `from` to `to`, close enough together to touch every cell it crosses. */
function strokePoints(from: { x: number; y: number }, x: number, y: number) {
  const count = Math.max(
    1,
    Math.ceil(Math.hypot(x - from.x, y - from.y) / STROKE_SAMPLE_PX)
  );
  return Array.from({ length: count }, (_, index) => {
    const t = (index + 1) / count;
    return { x: from.x + (x - from.x) * t, y: from.y + (y - from.y) * t };
  });
}

export interface SequencerPrimitiveOptions {
  /** Uncontrolled starting pattern: a row per sound, each a list of steps. */
  defaultValue?: Pattern;
  /** Uncontrolled starting velocities. */
  defaultVelocities?: Velocities;
  disabled?: boolean;
  onValueChange?: (value: boolean[][], details: ChangeDetails) => void;
  onValueCommit?: (value: boolean[][], details: CommitDetails) => void;
  onVelocityChange?: (velocities: number[][], details: ChangeDetails) => void;
  onVelocityCommitted?: (
    velocities: number[][],
    details: CommitDetails
  ) => void;
  /** The step being played, a live value followed without a render. */
  source?: StepSource;
  /** The pattern: a row per sound, each a list of steps. */
  value?: Pattern;
  /** How loud each step plays, 0 to 1, a row per sound like the pattern. */
  velocities?: Velocities;
}

export interface SequencerState {
  disabled: boolean;
  /**
   * The pattern and the velocities as the gesture under way left them: a
   * controlled value that lags behind must not pull them back mid-gesture.
   * The options take over again whenever they change.
   */
  draftValue: Pattern | null;
  draftVelocities: Velocities | null;
  /** The length of each row of the pattern, which every part renders for. */
  lengths: string;
  /** Whether a pointer is painting cells. */
  painting: boolean;
  /** The block of cells selected with Shift and the arrows or a Shift press, or `null`: the active cell alone. */
  range: CellRange | null;
  /** The step being played, followed without a render. */
  source: StepSource | undefined;
  /** The cell the arrow keys start from: the one tab stop among the cells. */
  tabStop: CellAddress;
  /** The pattern the app holds, or the sequencer's own. */
  value: Pattern;
  /** The velocities the app holds, or the sequencer's own. */
  velocities: Velocities;
}

/** What a view draws the sequencer from: a row shorter than the longest draws its cells past its end as outside. */
export interface SequencerSnapshot {
  disabled: boolean;
  painting: boolean;
  rows: number;
  steps: number;
  /** The tab stop, kept inside the grid whatever its size now. */
  tabStop: CellAddress;
  value: Pattern;
  velocities: Velocities;
}

const views = new WeakMap<SequencerState, SequencerSnapshot>();

/** What the parts draw from `state`, worked out once per state. */
export function viewOf(state: SequencerState): SequencerSnapshot {
  const cached = views.get(state);
  if (cached) {
    return cached;
  }
  const rows = state.value.length;
  const steps = widthOf(state.value);
  const { row, step } = state.tabStop;
  const view: SequencerSnapshot = {
    disabled: state.disabled,
    painting: state.painting,
    rows,
    steps,
    tabStop:
      row < rows && step < steps
        ? state.tabStop
        : {
            row: Math.min(row, Math.max(0, rows - 1)),
            step: Math.min(step, Math.max(0, steps - 1)),
          },
    value: state.value,
    velocities: state.velocities,
  };
  views.set(state, view);
  return view;
}

/** What a part's className, style and children functions read of the grid. */
export interface SequencerRootState {
  disabled: boolean;
  /** Whether a pointer is painting cells. */
  painting: boolean;
  /** How many rows the pattern has: write a row for each. */
  rows: number;
  /** How many steps a row has: write a cell for each. */
  steps: number;
}

/** What a cell reads of itself. */
export interface CellState {
  disabled: boolean;
  /** Whether the step is on: also `aria-pressed`. */
  on: boolean;
}

/** What a velocity bar reads of itself. */
export interface VelocityState {
  disabled: boolean;
  on: boolean;
  /** How loud the step plays, 0 to 1. */
  velocity: number;
}

/** What a sequencer's `api` gives an adapter. */
export interface SequencerApi {
  /** The cells' elements by `row:step`, which a paint reads to find the one under the pointer. */
  cells: Map<string, HTMLElement>;
  /** Turns off every step of the selected block, committed at once. */
  clearRange: (event: KeyboardEvent) => void;
  /** Copies the selected block as text, a tab between steps and a line for each row: `1` for a step that is on. */
  copy: (event: ClipboardEvent) => void;
  /** The keyboard's way through the cells. A cell joins it as it binds. */
  grid: GridFocus;
  /** Moves the focus and the tab stop from `from` for an arrow, Home, End or Page key: the cell it went to, or null when the key is not the grid's. */
  moveFocusFrom: (
    from: CellAddress,
    event: KeyboardEvent
  ) => CellAddress | null;
  /** Pastes copied text into the pattern, from the top left of the selection. */
  paste: (event: ClipboardEvent) => void;
  /** The step being played, kept here so a cell that binds later marks itself. */
  playing: { step: number | null };
  /** Starts a press on a cell: a drag paints the cells the pointer crosses with the opposite of the first one's state. */
  pressCell: (
    cell: CellAddress,
    event: PointerEvent,
    root: HTMLElement
  ) => void;
  /** Starts a press on a step's velocity bar: a drag draws the velocities of the steps it crosses in that row. */
  pressVelocity: (
    cell: CellAddress,
    event: PointerEvent,
    root: HTMLElement
  ) => void;
  /** The selected block of cells, from `createCellRange`. */
  range: ReturnType<typeof createCellRange>;
  /** Moves the tab stop, without focusing anything. */
  setTabStop: (cell: CellAddress) => void;
  /** Sets one step's velocity and commits it at once: a key, an input or a reset. */
  setVelocity: (
    cell: CellAddress,
    velocity: number,
    reason: string,
    event: Event
  ) => void;
  /** Flips a cell from the keyboard, and commits it. */
  toggleCell: (cell: CellAddress, event: KeyboardEvent) => void;
  /** The velocity bars' elements by `row:step`. */
  velocities: Map<string, HTMLElement>;
}

/** The props every part takes. */
interface PartProps {
  id?: string;
}

/** The props of a part at one step of one row. */
interface AtStep extends PartProps {
  /** `row:step`, which keys the part: the adapter writes it. */
  cell: string;
  row: number;
  step: number;
}

/** The props of the native input inside a velocity bar, written by the adapter. */
interface BarInputProps {
  /** `row:step`, which keys the input. */
  cell: string;
  getAriaValueText?: (velocity: number) => string;
  row: number;
  step: number;
  /** The bar's velocity, for a framework to render the input when it changes: a field a framework holds goes back to the value it last rendered. */
  velocity?: number;
}

/** The sequencer's slots, by name, with the props and the public state of each. */
export type SequencerSlots = {
  cell: SlotDefinition<SequencerState, SequencerApi, AtStep, CellState>;
  root: SlotDefinition<
    SequencerState,
    SequencerApi,
    PartProps,
    SequencerRootState
  >;
  row: SlotDefinition<
    SequencerState,
    SequencerApi,
    PartProps & { index: number },
    SequencerRootState
  >;
  velocity: SlotDefinition<SequencerState, SequencerApi, AtStep, VelocityState>;
  "velocity-input": SlotDefinition<
    SequencerState,
    SequencerApi,
    BarInputProps,
    object
  >;
};

/**
 * The type of `sequencer`, written out: the kernel's own types its inferred
 * type would name are not exported, so a declaration could not print it.
 */
export interface SequencerPrimitive {
  options: Record<string, PropSpec> | undefined;
  slots: SequencerSlots;
  (
    initialOptions: SequencerPrimitiveOptions & { id: string }
  ): Omit<PrimitiveInstance, "api" | "get" | "types"> & {
    api: SequencerApi;
    get: () => SequencerState;
    types: {
      api: SequencerApi;
      options: SequencerPrimitiveOptions;
      slots: SequencerSlots;
      state: SequencerState;
    };
  };
}

const rootState = (state: SequencerState): SequencerRootState => {
  const view = viewOf(state);
  return {
    disabled: view.disabled,
    painting: view.painting,
    rows: view.rows,
    steps: view.steps,
  };
};

const addressOf = (props: { row?: number; step?: number }): CellAddress => ({
  row: Number(props.row ?? 0),
  step: Number(props.step ?? 0),
});

/** A cell's name, as the readers below call it. */
const named = ({ props }: { props: { row?: number; step?: number } }) => [
  cellKey(addressOf(props)),
];

/** Reaches the steps two patterns differ on, or two lists of velocities. Every step when a row came, went or changed length. */
const byStep = {
  moved: <Step>(
    before: readonly (readonly Step[])[],
    after: readonly (readonly Step[])[],
    notify: (name: string) => void
  ) => {
    if (lengthsOf(before) !== lengthsOf(after)) {
      return true;
    }
    for (const [row, steps] of after.entries()) {
      for (const [step, held] of steps.entries()) {
        if (held !== before[row]?.[step]) {
          notify(cellKey({ row, step }));
        }
      }
    }
    return false;
  },
  values: named,
};

/** Reaches the cell the tab stop leaves and the one it goes to. */
const byTabStop = {
  moved: (
    before: CellAddress,
    after: CellAddress,
    notify: (name: string) => void
  ) => {
    notify(cellKey(before));
    notify(cellKey(after));
  },
  values: named,
};

/** What no step shows: a gesture's drafts, and what the root shows for all of them. */
const unseen = {
  draftValue: [],
  draftVelocities: [],
  painting: [],
  source: [],
} as const;

/** What a cell shows of the pattern, the selection and the tab stop. */
const cellAttrs = (
  state: SequencerState,
  { api, props }: { api: SequencerApi; props: AtStep }
) => {
  const cell = addressOf(props);
  const view = viewOf(state);
  const on = isOn(view.value, cell);
  const selected = state.range
    ? (api.range.cellAttrs(state, { col: cell.step, row: cell.row }) as
        | { "data-range-edge"?: string; "data-selected"?: string }
        | undefined)
    : undefined;
  const stop = view.tabStop.row === cell.row && view.tabStop.step === cell.step;
  const outside = isOutside(view.value, cell);
  return {
    "aria-pressed": String(on),
    "data-disabled": view.disabled || outside ? "" : undefined,
    "data-on": on ? "" : undefined,
    "data-outside": outside ? "" : undefined,
    "data-range-edge": selected?.["data-range-edge"],
    "data-selected": selected?.["data-selected"],
    disabled: view.disabled || outside ? "" : undefined,
    tabindex: stop && !outside ? "0" : "-1",
  };
};

/** What a velocity bar shows of its step. */
const barAttrs = (state: SequencerState, { props }: { props: AtStep }) => {
  const cell = addressOf(props);
  const velocity = velocityAt(state.velocities, cell);
  const outside = isOutside(state.value, cell);
  return {
    "data-disabled": state.disabled || outside ? "" : undefined,
    "data-on": isOn(state.value, cell) ? "" : undefined,
    "data-outside": outside ? "" : undefined,
    "data-velocity": String(velocity),
    style: css({ "--sequencer-velocity": String(velocity) }),
  };
};

/** What the native input of a velocity bar holds and says. */
const barInputAttrs = (
  state: SequencerState,
  { props }: { props: BarInputProps }
) => {
  const cell = addressOf(props);
  const velocity = velocityAt(state.velocities, cell);
  const outside = isOutside(state.value, cell);
  return {
    "aria-valuetext": props.getAriaValueText
      ? props.getAriaValueText(velocity)
      : `${Math.round(velocity * 100)}%`,
    disabled: state.disabled || outside ? "" : undefined,
    tabindex: cell.step === viewOf(state).tabStop.step && !outside ? "0" : "-1",
    value: String(velocity),
  };
};

/** The root element a gesture follows, found from a part inside it. */
const rootOf = (el: HTMLElement | undefined) =>
  el?.closest<HTMLElement>('[data-slot="sequencer"]') ?? undefined;

/** One pointer gesture: a paint on the cells, or a draw on one row's velocity bars. */
interface Gesture {
  /** Whether it changed anything; if so its end commits. */
  changed: boolean;
  kind: "paint" | "velocity";
  /** Where the pointer was at the last move. */
  last: { x: number; y: number };
  /** The state a paint sets each cell it crosses to. */
  on: boolean;
  /** The row a velocity draw stays in. */
  row: number;
}

/** What the options give the state, whatever the gestures did: a draft gives way to them. */
const optionsState = (options: SequencerPrimitiveOptions) => ({
  disabled: options.disabled ?? false,
  draftValue: null,
  draftVelocities: null,
  source: options.source,
  ...(options.value === undefined
    ? {}
    : { lengths: lengthsOf(options.value), value: options.value }),
  ...(options.velocities === undefined
    ? {}
    : { velocities: options.velocities }),
});

export const sequencer: SequencerPrimitive = definePrimitive({
  agent: { actions: ["clearRange", "setVelocity", "toggleCell"] },
  api: (context) => {
    const change = createChange(context);
    const state = () => context.store.get() as SequencerState;
    const set = (next: Partial<SequencerState>) => context.store.set(next);
    const options = () => context.options() as SequencerPrimitiveOptions;
    const cells = new Map<string, HTMLElement>();
    const velocities = new Map<string, HTMLElement>();
    let running: Running | null = null;
    context.onDestroy(() => running?.stop());
    /** Moves the tab stop, from where a grid that got smaller holds it. */
    const setTabStop = (cell: CellAddress) => {
      set({ tabStop: viewOf(state()).tabStop });
      set({ tabStop: cell });
    };
    // The grid reads its active cell by row and column: the tab stop, by row and step.
    const grid = createGridFocus<{ active: GridCell }>(
      {
        options: context.options,
        parts: context.parts,
        store: {
          get: () => {
            const { row, step } = (context.store.get() as SequencerState)
              .tabStop;
            return { active: { col: step, row } };
          },
          set: ({ active }: { active: GridCell }) =>
            setTabStop({ row: active.row, step: active.col }),
          // The grid focus only reads and writes the active cell: the rest of a store is left out.
        } as never,
      },
      {
        cols: () => widthOf(currentValue()),
        key: "active",
        rows: () => currentValue().length,
      }
    );

    const range = createCellRange(context, {
      cols: () => widthOf(currentValue()),
      grid,
      key: "range",
      rows: () => currentValue().length,
    });

    /** The pattern and velocities as the gesture under way left them. */
    const currentValue = () => state().draftValue ?? state().value;
    const currentVelocities = () =>
      state().draftVelocities ?? state().velocities;

    /** Sets one cell, if it differs; says whether the change went through. */
    const setCellTo = (
      cell: CellAddress,
      on: boolean,
      reason: string,
      event: Event
    ) => {
      const current = currentValue();
      if (isOutside(current, cell) || isOn(current, cell) === on) {
        return false;
      }
      const next = setCell(current, cell, on);
      if (
        !change("value", next, {
          event,
          reason,
        })
      ) {
        return false;
      }
      set({ draftValue: next });
      return true;
    };

    /** Writes a block of steps from `top` and `left`, as one change and one commit. */
    const writeBlock = (
      top: number,
      left: number,
      block: boolean[][],
      reason: string,
      event: Event
    ) => {
      const current = currentValue();
      const next = current.map((row, rowIndex) =>
        row.map((on, step) => block[rowIndex - top]?.[step - left] ?? on)
      );
      if (
        next.every((row, rowIndex) =>
          row.every((on, step) => on === current[rowIndex]?.[step])
        )
      ) {
        return;
      }
      if (change("value", next, { event, reason })) {
        set({ draftValue: next });
        commitValue(reason, event);
        set({ draftValue: null });
      }
    };

    const commitValue = (reason: string, event: Event) =>
      dispatch(context, "onValueCommit", currentValue(), { event, reason });

    /** Sets one step's velocity, if it differs; says whether the change went through. */
    const changeVelocity = (
      cell: CellAddress,
      velocity: number,
      reason: string,
      event: Event
    ) => {
      const current = currentVelocities();
      const pattern = currentValue();
      if (isOutside(pattern, cell)) {
        return false;
      }
      const next = setVelocity(
        current,
        cell,
        clamp(velocity, 0, 1),
        pattern.length,
        widthOf(pattern)
      );
      if (next[cell.row]?.[cell.step] === velocityAt(current, cell)) {
        return false;
      }
      // `createChange` would call `onVelocitiesChange`: this one is named by hand.
      if (
        dispatch(context, "onVelocityChange", next, {
          event,
          reason,
        })
      ) {
        return false;
      }
      // Controlled velocities wait for the app to give them back.
      set(
        options().velocities === undefined
          ? { draftVelocities: next, velocities: next }
          : { draftVelocities: next }
      );
      return true;
    };

    const commitVelocities = (reason: string, event: Event) =>
      dispatch(context, "onVelocityCommitted", currentVelocities(), {
        event,
        reason,
      });

    /** Sets the velocity of the step under a point, in the row being drawn. */
    const drawVelocityAt = (
      row: number,
      x: number,
      y: number,
      event: PointerEvent
    ) => {
      for (const [key, node] of velocities) {
        const [nodeRow, nodeStep] = key.split(":").map(Number);
        const box = node.getBoundingClientRect();
        if (nodeRow === row && x >= box.left && x < box.right) {
          return changeVelocity(
            { row, step: nodeStep ?? 0 },
            velocityAtY(box, y),
            "drag",
            event
          );
        }
      }
      return false;
    };

    /** Applies one point of a stroke; says whether it changed anything. */
    const strokeAt = (
      gesture: Gesture,
      x: number,
      y: number,
      event: PointerEvent
    ) => {
      if (gesture.kind === "velocity") {
        return drawVelocityAt(gesture.row, x, y, event);
      }
      const crossed = cellAtPoint(cells, x, y);
      return crossed !== null && setCellTo(crossed, gesture.on, "paint", event);
    };

    /** Ends a gesture, committing what it changed. */
    const finish = (gesture: Gesture, event: PointerEvent) => {
      if (gesture.kind === "paint") {
        set({ painting: false });
        if (gesture.changed) {
          commitValue("paint", event);
        }
      } else if (gesture.changed) {
        commitVelocities("drag", event);
      }
      set({ draftValue: null, draftVelocities: null });
    };

    /** Follows a press on `root` until it lifts, drawing the stroke between moves. */
    const follow = (
      root: HTMLElement,
      event: PointerEvent,
      gesture: Gesture
    ) => {
      const entry: Running = {
        data: gesture,
        pointerId: event.pointerId,
        stop: () => undefined,
      };
      running = entry;
      entry.stop = bindDrag(root, event, {
        onEnd: (end) => {
          if (running === entry) {
            running = null;
          }
          finish(gesture, end);
        },
        onMove: ({ event: move }) => {
          for (const point of strokePoints(
            gesture.last,
            move.clientX,
            move.clientY
          )) {
            if (strokeAt(gesture, point.x, point.y, move)) {
              gesture.changed = true;
            }
          }
          gesture.last = { x: move.clientX, y: move.clientY };
        },
      });
    };

    /** Whether a press may start a gesture, ending a stale one of the same pointer first. */
    const accepts = (event: PointerEvent) => {
      if (state().disabled || event.button !== 0) {
        return false;
      }
      if (running) {
        if (running.pointerId !== event.pointerId) {
          return false;
        }
        const stale = running;
        running = null;
        stale.stop();
        finish(stale.data, event);
      }
      return true;
    };

    return {
      clearRange: (event: KeyboardEvent) => {
        const bounds = range.bounds(context.store.get());
        if (!bounds || state().disabled) {
          return;
        }
        writeBlock(
          bounds.top,
          bounds.left,
          Array.from({ length: bounds.bottom - bounds.top + 1 }, () =>
            Array.from({ length: bounds.right - bounds.left + 1 }, () => false)
          ),
          "keyboard",
          event
        );
      },
      copy: (event: ClipboardEvent) => {
        if (state().disabled) {
          return;
        }
        event.preventDefault();
        event.clipboardData?.setData(
          "text/plain",
          range.text(context.store.get(), (cell) =>
            isOn(currentValue(), { row: cell.row, step: cell.col }) ? "1" : "0"
          )
        );
      },
      paste: (event: ClipboardEvent) => {
        const bounds = range.bounds(context.store.get());
        if (!bounds || state().disabled) {
          return;
        }
        event.preventDefault();
        const rows = textToCells(
          event.clipboardData?.getData("text/plain") ?? ""
        );
        writeBlock(
          bounds.top,
          bounds.left,
          rows.map((row) => row.map((text) => text.trim() === "1")),
          "paste",
          event
        );
      },
      range,
      cells,
      grid,
      moveFocusFrom: (from: CellAddress, event: KeyboardEvent) => {
        setTabStop(from);
        if (!range.keydown(event)) {
          return null;
        }
        return state().tabStop;
      },
      playing: { step: null as number | null },
      pressCell: (
        cell: CellAddress,
        event: PointerEvent,
        root: HTMLElement
      ) => {
        if (isOutside(currentValue(), cell) || !accepts(event)) {
          return;
        }
        const gesture: Gesture = {
          changed: false,
          kind: "paint",
          last: { x: event.clientX, y: event.clientY },
          on: !isOn(currentValue(), cell),
          row: cell.row,
        };
        set({ painting: true });
        gesture.changed = setCellTo(cell, gesture.on, "press", event);
        follow(root, event, gesture);
      },
      pressVelocity: (
        cell: CellAddress,
        event: PointerEvent,
        root: HTMLElement
      ) => {
        if (!accepts(event)) {
          return;
        }
        const gesture: Gesture = {
          changed: false,
          kind: "velocity",
          last: { x: event.clientX, y: event.clientY },
          on: false,
          row: cell.row,
        };
        gesture.changed = drawVelocityAt(
          cell.row,
          event.clientX,
          event.clientY,
          event
        );
        follow(root, event, gesture);
      },
      setTabStop,
      setVelocity: (
        cell: CellAddress,
        velocity: number,
        reason: string,
        event: Event
      ) => {
        if (changeVelocity(cell, velocity, reason, event)) {
          commitVelocities(reason, event);
        }
        set({ draftVelocities: null });
      },
      toggleCell: (cell: CellAddress, event: KeyboardEvent) => {
        if (setCellTo(cell, !isOn(currentValue(), cell), "keyboard", event)) {
          commitValue("keyboard", event);
        }
        set({ draftValue: null });
      },
      velocities,
    };
  },
  controlled: ["value", "velocities"],
  // What a press, a stroke or a clock changes renders nothing: each part writes what it shows of it, `live`. A key left out would render every part of a pattern the app holds.
  live: [
    "draftValue",
    "draftVelocities",
    "painting",
    "range",
    "source",
    "tabStop",
    "value",
    "velocities",
  ],
  name: "sequencer",
  options: {
    defaultValue: "value",
    defaultVelocities: "value",
    disabled: "boolean",
    onValueChange: "callback",
    onValueCommit: "callback",
    onVelocityChange: "callback",
    onVelocityCommitted: "callback",
    source: "value",
    value: "value",
    velocities: "value",
  },
  slots: (slot) => ({
    cell: slot<AtStep, CellState>({
      attrs: (state: SequencerState, part) => {
        const cell = addressOf(part.props);
        return {
          ...cellAttrs(state, part),
          "data-row": String(cell.row),
          "data-step": String(cell.step),
          type: "button",
        };
      },
      live: live(cellAttrs),
      selects: selects({
        ...unseen,
        range: { moved: byCellRange.moved, values: named },
        tabStop: byTabStop,
        value: byStep,
        velocities: [],
      }),
      bind: (el, part) => {
        const cell = addressOf(part.props);
        const key = cellKey(cell);
        part.api.cells.set(key, el);
        const leave = part.api.range.bind(el, {
          col: cell.step,
          row: cell.row,
        });
        el.toggleAttribute(
          "data-current",
          ownStep(
            part.api.playing.step,
            part.store.get().value[cell.row]?.length ?? 0
          ) === cell.step
        );
        return () => {
          leave();
          part.api.cells.delete(key);
        };
      },
      on: {
        focus: (_event, { api, props }) => api.setTabStop(addressOf(props)),
        keydown: (event, { api, props, store }) => {
          const cell = addressOf(props);
          if (store.get().disabled || isOutside(store.get().value, cell)) {
            return;
          }
          if (
            (event.key === " " || event.key === "Enter") &&
            !(event.shiftKey || event.ctrlKey || event.metaKey)
          ) {
            event.preventDefault();
            api.toggleCell(cell, event);
            return;
          }
          if (event.key === "Delete" || event.key === "Backspace") {
            event.preventDefault();
            api.clearRange(event);
            return;
          }
          api.moveFocusFrom(cell, event);
        },
        pointerdown: (event, { api, el, props, store }) => {
          const root = rootOf(el);
          if (!root || store.get().disabled || event.button !== 0) {
            return;
          }
          event.preventDefault();
          const cell = addressOf(props);
          // Shift stretches a block from the active cell; a plain press paints.
          if (event.shiftKey) {
            api.range.pointerdown(event, { col: cell.step, row: cell.row });
            return;
          }
          api.setTabStop(cell);
          el?.focus({ preventScroll: true });
          api.pressCell(cell, event, root);
        },
      },
      props: { cell: "key", row: "number", step: "number" },
      state: (state: SequencerState, { props }) => ({
        disabled: state.disabled,
        on: isOn(state.value, addressOf(props)),
      }),
    }),
    root: slot<object, SequencerRootState>({
      on: {
        copy: (event, { api }) => api.copy(event as ClipboardEvent),
        paste: (event, { api }) => api.paste(event as ClipboardEvent),
      },
      attrs: (state: SequencerState) => ({
        "data-disabled": state.disabled ? "" : undefined,
        role: "group",
        // For a stylesheet to lay each row's cells out in a line.
        style: css({
          "--sequencer-steps": String(viewOf(state).steps),
          "touch-action": "none",
        }),
      }),
      live: live((state: SequencerState) => ({
        "data-painting": state.painting ? "" : undefined,
        style: css({ "--sequencer-steps": String(viewOf(state).steps) }),
      })),
      // The step being played is marked on its cells without a render.
      bind: (_el, part) => {
        let watched: StepSource | undefined;
        let stop: () => void = () => undefined;
        /** The rows' lengths the marks were last made for. */
        let lengths = "";
        // Each cell marked at its row's own step: a row shorter than the longest loops at its own length.
        const mark = () => {
          const { value } = part.store.get();
          for (const [key, node] of part.api.cells) {
            const [row = 0, step = 0] = key.split(":").map(Number);
            node.toggleAttribute(
              "data-current",
              ownStep(part.api.playing.step, value[row]?.length ?? 0) === step
            );
          }
        };
        const follow = () => {
          const current = part.store.get();
          const step = current.source?.getSnapshot() ?? -1;
          const next =
            step >= 0 && step < viewOf(current).steps ? Math.floor(step) : null;
          if (next !== part.api.playing.step || current.lengths !== lengths) {
            part.api.playing.step = next;
            ({ lengths } = current);
            mark();
          }
        };
        const watch = () => {
          const { source } = part.store.get();
          if (source !== watched) {
            stop();
            watched = source;
            stop = source ? source.subscribe(follow) : () => undefined;
          }
          follow();
        };
        watch();
        const off = part.store.subscribe(watch);
        return () => {
          off();
          stop();
          part.api.playing.step = null;
        };
      },
      state: (state: SequencerState) => rootState(state),
    }),
    // A paint shows on the root alone (`data-painting`): a row or a step drawn again for it, every one of a full pattern, twice a press, made a press slow.
    row: slot<{ index: number }, SequencerRootState>({
      attrs: (state: SequencerState) => ({
        "data-disabled": state.disabled ? "" : undefined,
        role: "group",
      }),
      props: { index: "key" },
      state: (state: SequencerState) => rootState(state),
    }),
    velocity: slot<AtStep, VelocityState>({
      attrs: (state: SequencerState, part) => {
        const { style, ...shown } = barAttrs(state, part);
        return {
          ...shown,
          style: `${style};${css({ "touch-action": "none" })}`,
        };
      },
      live: live(barAttrs),
      selects: selects({
        ...unseen,
        range: [],
        tabStop: [],
        value: byStep,
        velocities: byStep,
      }),
      bind: (el, part) => {
        const key = cellKey(addressOf(part.props));
        part.api.velocities.set(key, el);
        return () => part.api.velocities.delete(key);
      },
      on: {
        // A press draws the velocity where the pointer is, and a drag draws across the row; Alt brings it back to full.
        pointerdown: (event, { api, el, props, store }) => {
          const root = rootOf(el);
          if (
            !root ||
            store.get().disabled ||
            event.button !== 0 ||
            isOutside(store.get().value, addressOf(props))
          ) {
            return;
          }
          event.preventDefault();
          el?.querySelector<HTMLInputElement>('input[type="range"]')?.focus({
            preventScroll: true,
          });
          const cell = addressOf(props);
          if (event.altKey) {
            api.setVelocity(cell, DEFAULT_VELOCITY, "reset", event);
            return;
          }
          api.pressVelocity(cell, event, root);
        },
      },
      props: { cell: "key", row: "number", step: "number" },
      state: (state: SequencerState, { props }) => {
        const cell = addressOf(props);
        return {
          disabled: state.disabled,
          on: isOn(state.value, cell),
          velocity: velocityAt(state.velocities, cell),
        };
      },
    }),
    // The native range input of a velocity bar: it takes the keys and carries the name. A row of bars is one tab stop, on the step the grid's tab stop is on; the arrows across move along it, up and down change it.
    "velocity-input": slot<BarInputProps>({
      attrs: (state: SequencerState, part) => ({
        ...barInputAttrs(state, part),
        max: "1",
        min: "0",
        step: "any",
        style: css(hiddenInput),
        type: "range",
      }),
      live: live(barInputAttrs),
      selects: selects({
        ...unseen,
        range: [],
        // Every row has a bar at the tab stop's step.
        tabStop: {
          moved: (before, after, notify) => {
            notify(String(before.step));
            notify(String(after.step));
          },
          values: ({ props }) => [String(props.step)],
        },
        value: byStep,
        velocities: byStep,
      }),
      on: {
        focus: (_event, { api, props }) => api.setTabStop(addressOf(props)),
        change: (event, { api, el, props }) =>
          api.setVelocity(
            addressOf(props),
            Number((el as HTMLInputElement).value),
            "input-change",
            event
          ),
        keydown: (event, { api, props, store }) => {
          if (store.get().disabled) {
            return;
          }
          const cell = addressOf(props);
          if (event.key === "Delete" || event.key === "Backspace") {
            event.preventDefault();
            api.setVelocity(cell, DEFAULT_VELOCITY, "reset", event);
            return;
          }
          // Across, to the bar of the step before or after, in the same row.
          const across = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
          if (across !== undefined) {
            event.preventDefault();
            api.velocities
              .get(cellKey({ row: cell.row, step: cell.step + across }))
              ?.querySelector<HTMLInputElement>('input[type="range"]')
              ?.focus();
            return;
          }
          const velocity = velocityAt(store.get().velocities, cell);
          const target = {
            ArrowDown: velocity - VELOCITY_STEP,
            ArrowUp: velocity + VELOCITY_STEP,
            End: 1,
            Home: 0,
            PageDown: velocity - VELOCITY_LARGE_STEP,
            PageUp: velocity + VELOCITY_LARGE_STEP,
          }[event.key];
          if (target === undefined) {
            return;
          }
          event.preventDefault();
          api.setVelocity(cell, target, "keyboard", event);
        },
      },
      // Written by the adapter from its velocity bar, so the input is the step's own.
      props: {
        cell: "key",
        getAriaValueText: "value",
        row: "number",
        step: "number",
        velocity: "number",
      },
    }),
  }),
  state: (options: SequencerPrimitiveOptions): SequencerState => ({
    disabled: options.disabled ?? false,
    draftValue: null,
    draftVelocities: null,
    lengths: lengthsOf(options.value ?? options.defaultValue ?? EMPTY),
    painting: false,
    source: options.source,
    range: null,
    tabStop: { row: 0, step: 0 },
    value: options.value ?? options.defaultValue ?? EMPTY,
    velocities: options.velocities ?? options.defaultVelocities ?? EMPTY,
  }),
  sync: optionsState,
});
