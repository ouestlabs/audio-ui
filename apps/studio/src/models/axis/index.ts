import { type GridDivision, gridInterval } from "@/lib/engine/time";
import type { Signature } from "@/models/time";

/** px a ruler keeps between two numbers. */
const MARK_SPACING = 48;
/** A zoom within this share of the fitted one is the fitted one: a wheel never lands exactly on it. */
const FIT_TOLERANCE = 1.001;
/** px two grid lines keep between them. */
const LINE_SPACING = 8;

/** One number on a ruler: where it sits, in beats, and what it reads. */
export interface AxisMark {
  at: number;
  label: string;
}

/** What an axis is now: its zoom and everything that follows from it. */
export interface AxisState {
  /** px per beat as drawn: the zoom, or the fitted one. */
  drawn: number;
  /** px per beat when the whole duration fits the room beside the headers: the farthest zoom. */
  fit: number;
  /** Beats between two places a drag snaps to: following the zoom, or a fixed division. */
  grid: number;
  /** Beats between two lines drawn: the grid, or every few of it when they would touch. */
  lines: number;
  /** The ruler's numbers. */
  marks: readonly AxisMark[];
  /** px per beat, or `null` while the whole duration fits. */
  zoom: number | null;
}

/** How an axis divides its time. */
export interface AxisGrid {
  division: GridDivision;
  /** Whether a drag is held to it. */
  snap: boolean;
  triplet: boolean;
}

export interface TimeAxis {
  /** How the time is divided. */
  grid: () => AxisGrid;
  /** Divides the time another way, the fields given. */
  gridTo: (next: Partial<AxisGrid>) => void;
  /** px left of the lanes, taken by the track headers. */
  readonly header: number;
  readonly maxZoom: number;
  /** Tells the axis how wide it is drawn, in px, headers included. */
  measure: (width: number) => void;
  /** Tells the axis how long the time it spreads is, in beats: an arrangement whose length changes. */
  setDuration: (duration: number) => void;
  /** The grid a drag snaps to: the drawn grid, never finer than `step` while it follows the zoom, and 0 while it is off. */
  snapStep: (step: number) => number;
  state: () => AxisState;
  subscribe: (listener: () => void) => () => void;
  /** Sets the zoom in px per beat, held between the fitted one and `maxZoom`: at the fitted one or past it, the axis fits again. */
  zoomTo: (zoom: number | null) => void;
}

/** Seconds of a beat at 60 BPM: one, so the engine's grid, which speaks in seconds, speaks in beats. */
const inBeats = (signature: Signature) => ({ ...signature, bpm: 60 });

/**
 * The ruler's numbers at a zoom: every bar, or every few bars when bars are
 * narrow, and each beat as `bar.beat` once beats have room.
 */
export function marksAt(
  zoom: number,
  duration: number,
  signature: Signature
): AxisMark[] {
  const { beatsPerBar } = signature;
  const beats = zoom >= MARK_SPACING;
  let every = 1;
  if (!beats) {
    every = beatsPerBar;
    while (every * zoom < MARK_SPACING) {
      every *= 2;
    }
  }
  return Array.from({ length: Math.floor(duration / every) }, (_, index) => {
    const at = index * every;
    const bar = Math.floor(at / beatsPerBar) + 1;
    const beat = (at % beatsPerBar) + 1;
    return { at, label: beats && beat > 1 ? `${bar}.${beat}` : String(bar) };
  });
}

/**
 * A time axis: how a duration in beats spreads across a width, with no
 * framework and no DOM. The zoom is bounded the way a workstation bounds it,
 * from the whole duration fitting beside the track headers to `maxZoom`; the
 * grid and the ruler's numbers follow it. Every lane, ruler and roll drawn
 * over the same time reads one axis.
 */
export function createTimeAxis(options: {
  duration: number;
  /** px of track headers left of the lanes, or how many for a width. @default 0 */
  header?: number | ((width: number) => number);
  /** The closest zoom, in px per beat. @default 384, a 1/64 note keeping 24 px */
  maxZoom?: number;
  signature?: Signature;
}): TimeAxis {
  const { maxZoom = 384 } = options;
  let { duration } = options;
  const signature = options.signature ?? { beatsPerBar: 4, beatUnit: 4 };
  let width = 0;
  let zoom: number | null = null;
  const listeners = new Set<() => void>();

  const headerOf = () => {
    const { header = 0 } = options;
    return typeof header === "number" ? header : header(width);
  };
  const fitOf = () =>
    Math.min(
      maxZoom,
      Math.max(1, (width - headerOf()) / Math.max(duration, 1))
    );

  let division: AxisGrid = { division: "adaptive", snap: true, triplet: false };

  const compute = (): AxisState => {
    const fit = fitOf();
    const drawn = zoom ?? fit;
    const grid = gridInterval(division.division, drawn, inBeats(signature), {
      triplet: division.triplet,
    });
    let lines = grid;
    while (lines * drawn < LINE_SPACING && lines < duration) {
      lines *= 2;
    }
    return {
      drawn,
      fit,
      grid,
      lines,
      marks: marksAt(drawn, duration, signature),
      zoom,
    };
  };
  let state = compute();

  const update = () => {
    const next = compute();
    if (
      next.drawn === state.drawn &&
      next.fit === state.fit &&
      next.grid === state.grid &&
      next.marks.length === state.marks.length
    ) {
      return;
    }
    tell(next);
  };
  const tell = (next: AxisState) => {
    state = next;
    for (const listener of listeners) {
      listener();
    }
  };

  return {
    grid: () => division,
    gridTo: (next) => {
      division = { ...division, ...next };
      tell(compute());
    },
    get header() {
      return headerOf();
    },
    maxZoom,
    measure: (next) => {
      width = next;
      update();
    },
    setDuration: (next) => {
      duration = next;
      update();
    },
    snapStep: (step) => {
      if (!division.snap) {
        return 0;
      }
      return division.division === "adaptive" && !division.triplet
        ? Math.max(step, state.grid)
        : state.grid;
    },
    state: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    zoomTo: (next) => {
      zoom =
        next === null || next <= fitOf() * FIT_TOLERANCE
          ? null
          : Math.min(next, maxZoom);
      update();
    },
  };
}
