import {
  levelAt,
  segmentShape,
} from "@/components/audio-ui/envelope/core/geometry";
import type { ParameterDescriptor } from "@/lib/engine/device";
import {
  formatOf,
  parseOf,
  positionOf,
  valueAtPosition,
} from "@/models/parameter";
import { type Item, rangeOfParameter, type Wanted } from "@/models/sequence";

/**
 * An automation lane's line, pure: its points are values of a parameter at
 * places in beats, joined in the parameter's own travel (a cutoff's on its log
 * scale), each segment bent by the curve of the point it leaves, flat past
 * the ends, by steps for a switch or a choice. A point holds a number: a
 * number parameter's value, a switch's 0 or 1, a choice's index.
 */

/** Whether the line goes by steps, from a point's value to the next's: a switch's, a choice's. */
export const stepped = (parameter: ParameterDescriptor) =>
  parameter.kind === "toggle" || parameter.kind === "choice";

/** What a point holds for a parameter's value: a switch's 0 or 1, a choice's index. */
function numberOfValue(parameter: ParameterDescriptor, value: unknown) {
  if (parameter.kind === "toggle") {
    return value ? 1 : 0;
  }
  if (parameter.kind === "choice") {
    return Math.max(
      0,
      parameter.options.findIndex((option) => option.value === value)
    );
  }
  return value as number;
}

/** The parameter's value a point's number is: a switch's boolean, a choice's value. */
export function valueOfNumber(parameter: ParameterDescriptor, number: number) {
  if (parameter.kind === "toggle") {
    return number >= 0.5;
  }
  if (parameter.kind === "choice") {
    return parameter.options[Math.round(number)]?.value ?? parameter.default;
  }
  return number;
}

/** Where a point's number sits along the parameter's travel, from 0 to 1: the height a lane draws it at. */
export const positionOfNumber = (
  parameter: ParameterDescriptor,
  number: number
) => positionOf(parameter, valueOfNumber(parameter, number));

/** The number a point holds at a height of the lane, from 0 to 1: on the parameter's grid. */
export const numberAtPosition = (
  parameter: ParameterDescriptor,
  position: number
) => numberOfValue(parameter, valueAtPosition(parameter, position));

/** A point's number as a person reads it: `"2 kHz"`, `"-6 dB"`, `"On"`. */
export const textOfNumber = (parameter: ParameterDescriptor, number: number) =>
  formatOf(parameter, valueOfNumber(parameter, number));

/** The parameter's default, as a point holds it: where a lane with no points is. */
export const defaultNumber = (parameter: ParameterDescriptor) =>
  numberOfValue(parameter, parameter.default);

/** A value asked for, a number or text (`"2 kHz"`, `"on"`, an option), as a point holds it, held to the range; `undefined` when it names none. */
export function numberOfAsked(
  parameter: ParameterDescriptor,
  asked: unknown
): number | undefined {
  let value: unknown = asked;
  if (typeof asked === "string") {
    value = parseOf(parameter, asked);
  } else if (typeof asked === "boolean" && parameter.kind === "toggle") {
    value = asked;
  } else if (
    typeof asked === "number" &&
    (parameter.kind === "toggle" || parameter.kind === "choice")
  ) {
    // A switch's or a choice's number, as a point holds it.
    const { max, min } = rangeOfParameter(parameter) ?? { max: 1, min: 0 };
    return Number.isFinite(asked)
      ? Math.min(max, Math.max(min, Math.round(asked)))
      : undefined;
  }
  if (value === undefined) {
    return;
  }
  if (typeof value === "number") {
    const { max, min } = rangeOfParameter(parameter) ?? { max: 1, min: 0 };
    return Number.isFinite(value)
      ? Math.min(max, Math.max(min, value))
      : undefined;
  }
  return numberOfValue(parameter, value);
}

/** The points of a lane, as the line reads them: in order of place, ties in the order they came. */
export const lineOf = (items: readonly Item[], lane: string) =>
  items.filter((item) => item.lane === lane).sort((a, b) => a.start - b.start);

/** Where the line is at a place, from 0 to 1 of the parameter's travel: flat past its ends, at the default with no points. */
export function positionAt(
  points: readonly Wanted[],
  at: number,
  parameter: ParameterDescriptor
) {
  const heightOf = (item: Wanted) =>
    positionOfNumber(parameter, item.value ?? defaultNumber(parameter));
  const next = points.findIndex((point) => point.start > at);
  const before = points[next < 0 ? points.length - 1 : next - 1];
  const after = next < 0 ? undefined : points[next];
  if (!(before && after)) {
    const only = before ?? after;
    return only
      ? heightOf(only)
      : positionOfNumber(parameter, defaultNumber(parameter));
  }
  if (stepped(parameter)) {
    return heightOf(before);
  }
  return levelAt(
    { curve: before.curve, x: before.start, y: heightOf(before) },
    { x: after.start, y: heightOf(after) },
    (at - before.start) / (after.start - before.start || 1)
  );
}

/** The number the line has at a place, off the parameter's grid: what a point put there holds, so nothing changes. */
export function numberAt(
  points: readonly Wanted[],
  at: number,
  parameter: ParameterDescriptor
) {
  // Two points at one place make a step: the later one is what plays from there.
  const there = points
    .filter((point) => Math.abs(point.start - at) < 1e-9)
    .at(-1);
  if (there?.value !== undefined) {
    return there.value;
  }
  const position = positionAt(points, at, parameter);
  if (parameter.kind === "toggle" || parameter.kind === "choice") {
    return numberAtPosition(parameter, position);
  }
  const { step: _, ...free } = parameter;
  return Number((valueAtPosition(free, position) as number).toPrecision(6));
}

/** The place a point can go, held between the points beside it in its lane and the arrangement's ends. */
export function heldBetween(
  points: readonly Item[],
  id: string,
  at: number,
  length: number
) {
  const index = points.findIndex((point) => point.id === id);
  const low = points[index - 1]?.start ?? 0;
  const high = points[index + 1]?.start ?? length;
  return Math.min(high, Math.max(low, at));
}

/**
 * The curve that bends a segment through a height `y` at a share `t` of its
 * length, from -1 to 1, both in the travel's heights: where a line taken
 * there with Alt goes. `null` for a flat segment, or at its ends.
 */
export function curveThrough(
  from: number,
  to: number,
  t: number,
  y: number
): number | null {
  const rise = to - from;
  if (Math.abs(rise) < 1e-6 || t <= 0 || t >= 1) {
    return null;
  }
  const share = Math.min(0.999, Math.max(0.001, (y - from) / rise));
  // The shape falls as the curve grows, wherever along it: halved to the share.
  let low = -1;
  let high = 1;
  for (let step = 0; step < 40; step += 1) {
    const middle = (low + high) / 2;
    if (segmentShape(t, middle) > share) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return (low + high) / 2;
}

/** How far a point thinned out may be from the straight line its kept neighbours draw, a share of the travel. */
const THIN = 0.005;

/**
 * How far a line played by hand on a control may stray from the straight line
 * before a point of it is kept, a share of the travel: a step of the control,
 * as a slow drag goes up or down by one at a time, and never less than a
 * sliver of the travel. Pure.
 */
export function heldTolerance(parameter: ParameterDescriptor) {
  const { max, min, step } = parameter as {
    max?: number;
    min?: number;
    step?: number;
  };
  if (
    typeof step !== "number" ||
    typeof max !== "number" ||
    typeof min !== "number" ||
    max - min <= step
  ) {
    return THIN;
  }
  const share = Math.abs(
    positionOfNumber(parameter, min + step) - positionOfNumber(parameter, min)
  );
  return Math.max(THIN, share);
}

/**
 * A line played by hand, its places and values in order, with every point the
 * straight line between the points kept around it draws within `tolerance` of
 * the parameter's travel taken out: its ends kept. Pure.
 */
export function thinned(
  path: readonly { at: number; value: number }[],
  parameter: ParameterDescriptor,
  tolerance = THIN
): { at: number; value: number }[] {
  const last = path.length - 1;
  if (last < 2) {
    return path.map((each) => ({ ...each }));
  }
  const heights = path.map((each) => positionOfNumber(parameter, each.value));
  const kept = path.map((_, index) => index === 0 || index === last);
  const stretches: [number, number][] = [[0, last]];
  for (let stretch = stretches.pop(); stretch; stretch = stretches.pop()) {
    const [from, to] = stretch;
    const start = path[from] as { at: number };
    const length = (path[to] as { at: number }).at - start.at || 1;
    let farthest = 0;
    let at = -1;
    for (let index = from + 1; index < to; index += 1) {
      const share = ((path[index] as { at: number }).at - start.at) / length;
      const straight =
        (heights[from] ?? 0) +
        ((heights[to] ?? 0) - (heights[from] ?? 0)) * share;
      const off = Math.abs((heights[index] ?? 0) - straight);
      if (off > farthest) {
        farthest = off;
        at = index;
      }
    }
    if (farthest > tolerance) {
      kept[at] = true;
      stretches.push([from, at], [at, to]);
    }
  }
  return path.filter((_, index) => kept[index]).map((each) => ({ ...each }));
}

/** The shapes a stretch of automation can be given. */
export const AUTOMATION_SHAPES = [
  "sine",
  "triangle",
  "square",
  "sawtooth",
  "rampUp",
  "rampDown",
] as const;
export type AutomationShape = (typeof AUTOMATION_SHAPES)[number];

/** The points a turn of a sine is drawn through. */
const SINE_STEPS = 16;

/**
 * A shape over `length` beats, `cycles` times (a ramp once), from the
 * parameter's lowest value to its highest: its points from 0, two at one
 * place where it jumps. Pure.
 */
export function shapePoints(
  kind: AutomationShape,
  cycles: number,
  length: number,
  parameter: ParameterDescriptor
): { at: number; value: number }[] {
  const at = (position: number) => numberAtPosition(parameter, position);
  if (kind === "rampUp" || kind === "rampDown") {
    const [first, last] = kind === "rampUp" ? [0, 1] : [1, 0];
    return [
      { at: 0, value: at(first) },
      { at: length, value: at(last) },
    ];
  }
  const turns = Math.max(1, Math.round(cycles));
  const period = length / turns;
  const shaped: { at: number; value: number }[] = [];
  for (let turn = 0; turn < turns; turn += 1) {
    const start = turn * period;
    const half = start + period / 2;
    if (kind === "triangle") {
      shaped.push({ at: start, value: at(0) }, { at: half, value: at(1) });
    } else if (kind === "square") {
      shaped.push(
        { at: start, value: at(1) },
        { at: half, value: at(1) },
        { at: half, value: at(0) },
        { at: start + period, value: at(0) }
      );
    } else if (kind === "sawtooth") {
      shaped.push(
        { at: start, value: at(0) },
        { at: start + period, value: at(1) }
      );
    } else {
      for (let step = 0; step < SINE_STEPS; step += 1) {
        shaped.push({
          at: start + (period * step) / SINE_STEPS,
          value: at(0.5 + 0.5 * Math.sin((2 * Math.PI * step) / SINE_STEPS)),
        });
      }
    }
  }
  if (kind === "triangle") {
    shaped.push({ at: length, value: at(0) });
  } else if (kind === "sine") {
    shaped.push({ at: length, value: at(0.5) });
  }
  return shaped;
}

/** How far a point may be from the straight line its kept neighbours draw when a line is simplified, a share of the travel. */
const SIMPLE = 0.02;

/**
 * A lane's line with its points in `[from, to]` simplified: each one the
 * straight line between those kept around it draws within `SIMPLE` of the
 * travel taken out, the ends of the stretch, a jump and a bent segment's ends
 * kept, the rest as it was. Pure.
 */
export function simplifiedLine(
  line: readonly Item[],
  from: number,
  to: number,
  parameter: ParameterDescriptor
): Item[] {
  const inside = line
    .map((point, index) => ({ index, point }))
    .filter(
      ({ point }) => point.start >= from - 1e-6 && point.start <= to + 1e-6
    );
  const fixed = (k: number) => {
    const { point } = inside[k] as { point: Item };
    const before = inside[k - 1]?.point;
    const after = inside[k + 1]?.point;
    return (
      k === 0 ||
      k === inside.length - 1 ||
      (point.curve ?? 0) !== 0 ||
      (before?.curve ?? 0) !== 0 ||
      before?.start === point.start ||
      after?.start === point.start
    );
  };
  const dropped = new Set<number>();
  let runStart = 0;
  for (let k = 1; k < inside.length; k += 1) {
    if (!fixed(k)) {
      continue;
    }
    const run = inside.slice(runStart, k + 1);
    const kept = new Set(
      thinned(
        run.map(({ point }) => ({ at: point.start, value: point.value ?? 0 })),
        parameter,
        SIMPLE
      ).map((each) => each.at)
    );
    for (const { index, point } of run) {
      if (!kept.has(point.start)) {
        dropped.add(index);
      }
    }
    runStart = k;
  }
  return line.filter((_, index) => !dropped.has(index));
}
