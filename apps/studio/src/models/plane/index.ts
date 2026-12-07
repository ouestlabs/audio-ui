import type { NumberParameter } from "@/lib/engine/device";
import type { TimeAxis } from "@/models/axis";
import { formatOf, positionOf, valueAtPosition } from "@/models/parameter";

/** What a pitch axis is now. */
export interface PitchAxisState {
  /** px, all the rows together. */
  height: number;
  /** px of one row. */
  rowHeight: number;
  /** How many rows, from `min` to `max`. */
  rows: number;
}

/**
 * Pitches up a plane, one row each, the highest on top, as a piano roll
 * lays them: a row's height zooms between bounds, and a pitch's place, or
 * the pitch at a place, is read from it.
 */
export interface PitchAxis {
  readonly kind: "pitch";
  readonly max: number;
  readonly min: number;
  /** The pitch whose row holds `y`, px from the top, kept in range. */
  pitchAt: (y: number) => number;
  /** px from the top to the top of `pitch`'s row. */
  placeOf: (pitch: number) => number;
  /** Where to scroll so `pitches` sit in the middle of a view `height` px tall. */
  scrollToShow: (pitches: readonly number[], height: number) => number;
  state: () => PitchAxisState;
  subscribe: (listener: () => void) => () => void;
  /**
   * Zooms a row's height by `factor` around `y`, px down a view scrolled
   * `scrollTop` down the rows: returns where to scroll it so the pitch under
   * `y` stays there.
   */
  zoomAround: (factor: number, y: number, scrollTop: number) => number;
  /** Sets a row's height, held between the bounds. */
  zoomTo: (rowHeight: number) => void;
}

export function createPitchAxis(options: {
  max: number;
  /** px. @default 32 */
  maxRowHeight?: number;
  min: number;
  /** px. @default 6 */
  minRowHeight?: number;
  /** px. @default 12 */
  rowHeight?: number;
}): PitchAxis {
  const { max, maxRowHeight = 32, min, minRowHeight = 6 } = options;
  const rows = max - min + 1;
  const clampRow = (next: number) =>
    Math.min(maxRowHeight, Math.max(minRowHeight, next));
  let rowHeight = clampRow(options.rowHeight ?? 12);
  const compute = (): PitchAxisState => ({
    height: rows * rowHeight,
    rowHeight,
    rows,
  });
  let state = compute();
  const listeners = new Set<() => void>();

  const placeOf = (pitch: number) => (max - pitch) * rowHeight;
  const pitchAt = (y: number) =>
    Math.min(max, Math.max(min, max - Math.floor(y / rowHeight)));
  const zoomTo = (next: number) => {
    const held = clampRow(next);
    if (held === rowHeight) {
      return;
    }
    rowHeight = held;
    state = compute();
    for (const listener of listeners) {
      listener();
    }
  };

  return {
    kind: "pitch",
    max,
    min,
    pitchAt,
    placeOf,
    scrollToShow: (pitches, height) => {
      if (pitches.length === 0) {
        return Math.max(0, (state.height - height) / 2);
      }
      const top = placeOf(Math.max(...pitches));
      const bottom = placeOf(Math.min(...pitches)) + rowHeight;
      const middle = (top + bottom) / 2;
      return Math.min(
        Math.max(0, middle - height / 2),
        Math.max(0, state.height - height)
      );
    },
    state: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    zoomAround: (factor, y, scrollTop) => {
      const under = pitchAt(scrollTop + y);
      zoomTo(rowHeight * factor);
      return placeOf(under) - y;
    },
    zoomTo,
  };
}

/** One graduation of a value axis: its value, its text, and its place from 0 at the bottom to 1 at the top. */
/** A line of a plot's grid: where it sits from 0 at the bottom to 1 at the top, and whether it is a major one, a decade. */
export interface GridLine {
  major: boolean;
  position: number;
}

export interface Tick {
  label: string;
  position: number;
  value: number;
}

/**
 * A value up a plane, on its parameter's scale: a cutoff on log, a gain in
 * dB. It places a value, reads the value at a place, and gives the
 * graduations a reader expects on that scale.
 */
export interface ValueAxis {
  readonly kind: "value";
  /**
   * Every line of the grid, whether or not it has a label: on a log scale the
   * 1, 2 and 5 of each decade, as an equalizer's graph draws them, the decades
   * `major`; on a linear one the same steps as the graduations.
   */
  lines: () => readonly GridLine[];
  /** From 0 at the bottom to 1 at the top. */
  positionOf: (value: number) => number;
  /** The graduations that fit `height` px, keeping at least `spacing` px between two: the round ones first, and always both ends of the range. */
  ticks: (height?: number, spacing?: number) => readonly Tick[];
  valueAt: (position: number) => number;
}

/** How round a value reads: a power of ten most, then its 5, then its 2. */
function roundness(value: number) {
  const mantissa = Number(
    (
      Math.abs(value) /
      10 ** Math.floor(Math.log10(Math.abs(value) || 1))
    ).toPrecision(6)
  );
  if (mantissa === 1) {
    return 3;
  }
  return mantissa === 5 ? 2 : 1;
}

/** The 1, 2, 5 of each decade between `min` and `max`. */
function logTicks(min: number, max: number) {
  const ticks: number[] = [];
  for (
    let decade = 10 ** Math.floor(Math.log10(min));
    decade <= max;
    decade *= 10
  ) {
    for (const step of [1, 2, 5]) {
      const value = decade * step;
      if (value >= min && value <= max) {
        ticks.push(value);
      }
    }
  }
  return ticks;
}

/** Even steps of 1, 2 or 5 times a power of ten, about `count` of them. */
function linearTicks(min: number, max: number, count = 5) {
  const rough = (max - min) / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step =
    [1, 2, 5, 10].map((each) => each * power).find((each) => each >= rough) ??
    power * 10;
  const ticks: number[] = [];
  for (
    let value = Math.ceil(min / step) * step;
    value <= max + 1e-9;
    value += step
  ) {
    ticks.push(Number(value.toPrecision(12)));
  }
  return ticks;
}

export function createValueAxis(
  parameter: Pick<NumberParameter, "format" | "max" | "min" | "scale" | "unit">
): ValueAxis {
  const descriptor: NumberParameter = {
    ...parameter,
    default: parameter.min,
    id: "axis",
    label: "Axis",
  };
  const all = (
    parameter.scale === "log"
      ? logTicks(parameter.min, parameter.max)
      : linearTicks(parameter.min, parameter.max)
  ).map((value) => ({
    label: formatOf(descriptor, value),
    position: positionOf(descriptor, value),
    value,
  }));
  return {
    kind: "value",
    lines: () =>
      all.map((tick) => ({
        major: parameter.scale !== "log" || roundness(tick.value) === 3,
        position: tick.position,
      })),
    positionOf: (value) => positionOf(descriptor, value),
    ticks: (height = Number.POSITIVE_INFINITY, spacing = 18) => {
      const kept: Tick[] = [];
      for (const tick of [...all].sort(
        (a, b) => roundness(b.value) - roundness(a.value)
      )) {
        if (
          kept.every(
            (other) =>
              Math.abs(other.position - tick.position) * height >= spacing
          )
        ) {
          kept.push(tick);
        }
      }
      // Both ends of the range are always graduated: the plot's top and bottom say what they are.
      for (const end of [all.at(0), all.at(-1)]) {
        if (end && !kept.some((tick) => tick.value === end.value)) {
          kept.push(end);
        }
      }
      return kept.sort((a, b) => a.value - b.value);
    },
    valueAt: (position) =>
      Number((valueAtPosition(descriptor, position) as number).toPrecision(6)),
  };
}

/** A point of a plane: when, and how high, a pitch or a value. */
export interface PlanePoint {
  beat: number;
  y: number;
}

/**
 * A plane: time across, a pitch or a value up. It reads the point under a
 * place on screen and places a point, in px from the start of the lanes and
 * from the top, so a view draws and hit-tests with the same numbers the
 * models hold.
 */
export function createPlane(options: {
  /** px tall, for a value axis: a pitch axis knows its own height. */
  height?: number;
  x: TimeAxis;
  y: PitchAxis | ValueAxis;
}) {
  const { x, y } = options;
  const tall = () =>
    y.kind === "pitch" ? y.state().height : (options.height ?? 1);
  return {
    placeOf: (point: PlanePoint) => ({
      x: point.beat * x.state().drawn,
      y:
        y.kind === "pitch"
          ? y.placeOf(point.y)
          : (1 - y.positionOf(point.y)) * tall(),
    }),
    pointAt: (px: number, py: number): PlanePoint => ({
      beat: Math.max(0, px / x.state().drawn),
      y:
        y.kind === "pitch"
          ? y.pitchAt(py)
          : y.valueAt(1 - Math.min(1, Math.max(0, py / tall()))),
    }),
    x,
    y,
  };
}

export type Plane = ReturnType<typeof createPlane>;

/** A grid line's color: the foreground, faint. */
const GRID_COLOR = "color-mix(in oklab, var(--foreground) 14%, transparent)";
/** A minor line, between the decades: fainter. */
const MINOR_GRID_COLOR =
  "color-mix(in oklab, var(--foreground) 6%, transparent)";

/**
 * A plane's grid as a CSS background over its plot: a line across at each
 * graduation, on the value axis' own scale, a line up every
 * `1 / columns` of the width, and a line on each edge of the plot. Laid on the content box, so a frame's padding
 * stays clear. Plain CSS, for any framework's view.
 */
export function gridBackground(
  lines: readonly (Pick<GridLine, "position"> & { major?: boolean })[],
  columns: number
) {
  const across = lines.map((line) => {
    const at = `${(1 - line.position) * 100}%`;
    const color = line.major === false ? MINOR_GRID_COLOR : GRID_COLOR;
    return `linear-gradient(to bottom, transparent calc(${at} - 0.5px), ${color} calc(${at} - 0.5px), ${color} calc(${at} + 0.5px), transparent calc(${at} + 0.5px))`;
  });
  const up = `repeating-linear-gradient(to right, ${GRID_COLOR} 0 1px, transparent 1px calc(100% / ${columns}))`;
  // The plot is closed: a line on each of its four edges, so the grid reads as a whole.
  const edge = (side: string) =>
    `linear-gradient(to ${side}, ${GRID_COLOR} 0 1px, transparent 1px)`;
  return {
    backgroundImage: [
      ...across,
      up,
      edge("bottom"),
      edge("top"),
      edge("left"),
    ].join(", "),
    backgroundOrigin: "content-box",
    backgroundRepeat: "no-repeat",
    backgroundSize: "100% 100%",
  };
}
