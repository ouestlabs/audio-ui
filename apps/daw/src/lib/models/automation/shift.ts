import type { ParameterDescriptor } from "@/lib/engine/device";
import {
  type Edit,
  type Item,
  rangeOfParameter,
  type Wanted,
} from "../sequence";
import {
  defaultNumber,
  lineOf,
  numberAt,
  numberAtPosition,
  positionOfNumber,
  stepped,
} from "./line";

/**
 * An automation lane's line as the commands over a stretch of time change it,
 * pure: time opened holds the value the line had there, time taken out leaves
 * a point at each edge with the value it had there, a copy of time holds its
 * points with the line's values at its edges; a stretch selected on a lane is
 * erased, pasted over, raised and its points moved together, the line kept on
 * either side. A bent segment cut keeps its shape: a part of an exponential
 * is one too, its curve as much shorter.
 */

/** Two places closer than this are one, in beats. */
const NEAR = 1e-6;
/** A curve this close to flat is a straight line. */
const FLAT = 0.005;

/** A bent segment's curve for a part of it, from a share `from` to a share `to` of its length. */
const partOf = (curve: number | undefined, from: number, to: number) => {
  const part = (curve ?? 0) * (to - from);
  return Math.abs(part) < FLAT ? undefined : part;
};

/** A point with its curve set, or taken off when it is flat. */
const withCurve = (point: Wanted, curve: number | undefined): Wanted => {
  const { curve: _, ...rest } = point;
  return curve === undefined ? rest : { ...rest, curve };
};

const same = (a: number | undefined, b: number | undefined) =>
  Math.abs((a ?? 0) - (b ?? 0)) <= 1e-6 * Math.max(1, Math.abs(a ?? 0));

/**
 * The part of a lane's line from `from` to `to`: its points there, `from`
 * taking the ones at it and `to` leaving them, and a point at each end with
 * the value the line had there, the bend cut to the part. An end that is not
 * finite is open, with no point.
 */
export function partOfLine(
  line: readonly Wanted[],
  from: number,
  to: number,
  parameter: ParameterDescriptor,
  lane: string
): Wanted[] {
  const inside: Wanted[] = line.filter(
    (point) => point.start >= from - NEAR && point.start < to - NEAR
  );
  const before = line.findLast((point) => point.start < from - NEAR);
  const after = line.find((point) => point.start >= to - NEAR);
  const shareOf = (a: Wanted, b: Wanted, at: number) =>
    (at - a.start) / (b.start - a.start || 1);
  // The last point's bend cut where the part ends.
  const last = inside.at(-1);
  if (last && after && Number.isFinite(to)) {
    inside[inside.length - 1] = withCurve(
      last,
      partOf(last.curve, 0, shareOf(last, after, to))
    );
  }
  const parts = [...inside];
  // The line coming in at the start, unless a point is there.
  if (
    Number.isFinite(from) &&
    !line.some((point) => Math.abs(point.start - from) < NEAR)
  ) {
    const next = line.find((point) => point.start >= from - NEAR);
    const head: Wanted = {
      lane,
      length: 0,
      start: from,
      value: numberAt(line, from, parameter),
    };
    parts.unshift(
      before && next
        ? withCurve(
            head,
            partOf(
              before.curve,
              shareOf(before, next, from),
              Math.min(1, shareOf(before, next, to))
            )
          )
        : head
    );
  }
  // The line going out at the end: what arrives there, the first point at it.
  if (Number.isFinite(to)) {
    parts.push({
      lane,
      length: 0,
      start: to,
      value:
        line.find((point) => Math.abs(point.start - to) < NEAR)?.value ??
        numberAt(line, to, parameter),
    });
  }
  return parts;
}

/** Points moved in time by `by` beats. */
const shifted = (points: readonly Wanted[], by: number) =>
  points.map((point) => ({ ...point, start: point.start + by }));

/** Whether a point a command made changes nothing of the line: on a flat stretch, after one of its value on a switch's steps, or alone at the default. */
function changesNothing(
  point: Wanted,
  previous: Wanted | undefined,
  next: Wanted | undefined,
  parameter: ParameterDescriptor
) {
  if (!(previous || next)) {
    return same(point.value, defaultNumber(parameter));
  }
  if (stepped(parameter) && previous) {
    return same(previous.value, point.value);
  }
  return (
    (!previous || same(previous.value, point.value)) &&
    (!next || same(next.value, point.value))
  );
}

/** The line without the points a command made that change nothing; two at one place with one value are one, the later one's bend going on. */
function tidy(points: readonly Wanted[], parameter: ParameterDescriptor) {
  const kept: Wanted[] = [];
  for (const [index, point] of points.entries()) {
    const previous = kept.at(-1);
    const one =
      previous &&
      same(previous.start, point.start) &&
      same(previous.value, point.value);
    if (one && point.id === undefined) {
      kept[kept.length - 1] = withCurve(previous, point.curve);
    } else if (one && previous.id === undefined) {
      kept[kept.length - 1] = point;
    } else if (
      point.id !== undefined ||
      !changesNothing(point, previous, points[index + 1], parameter)
    ) {
      kept.push(point);
    }
  }
  return kept;
}

/** A lane's line with `length` beats opened at `at`: what follows moves on, and the line holds the value it had at `at` through it. */
export const openedLine = (
  line: readonly Item[],
  at: number,
  length: number,
  parameter: ParameterDescriptor,
  lane: string
) =>
  tidy(
    [
      ...partOfLine(line, Number.NEGATIVE_INFINITY, at, parameter, lane),
      ...shifted(
        partOfLine(line, at, Number.POSITIVE_INFINITY, parameter, lane),
        length
      ),
    ],
    parameter
  );

/** A lane's line with the time from `from` to `to` taken out: what follows comes earlier, a point at each edge with the value the line had there. */
export const closedLine = (
  line: readonly Item[],
  from: number,
  to: number,
  parameter: ParameterDescriptor,
  lane: string
) =>
  tidy(
    [
      ...partOfLine(line, Number.NEGATIVE_INFINITY, from, parameter, lane),
      ...shifted(
        partOfLine(line, to, Number.POSITIVE_INFINITY, parameter, lane),
        from - to
      ),
    ],
    parameter
  );

/** What a copy of time holds of a lane's line: its part from `from` to `to`, from 0, as new points. */
export const copiedLine = (
  line: readonly Item[],
  from: number,
  to: number,
  parameter: ParameterDescriptor,
  lane: string
): Wanted[] =>
  line.length === 0
    ? []
    : shifted(partOfLine(line, from, to, parameter, lane), -from).map(
        ({ id: _, ...point }) => point
      );

/** What a copy of time holds of every lane's line that has points, from 0, each on its lane. */
export const copiedLines = (
  items: readonly Item[],
  lanes: readonly { id: string; parameter?: ParameterDescriptor }[],
  from: number,
  to: number
) =>
  lanes.flatMap((lane) =>
    lane.parameter
      ? copiedLine(lineOf(items, lane.id), from, to, lane.parameter, lane.id)
      : []
  );

/** A lane's line with time opened at `at` for a copy `length` long, and the copy's points of the lane in it. */
export const pastedLine = (
  line: readonly Item[],
  at: number,
  length: number,
  copy: readonly Wanted[],
  parameter: ParameterDescriptor,
  lane: string
) =>
  tidy(
    [
      ...partOfLine(line, Number.NEGATIVE_INFINITY, at, parameter, lane),
      ...shifted(copy, at),
      ...shifted(
        partOfLine(line, at, Number.POSITIVE_INFINITY, parameter, lane),
        length
      ),
    ],
    parameter
  );

const sameLine = (line: readonly Item[], next: readonly Wanted[]) =>
  line.length === next.length &&
  line.every((point, index) => {
    const wanted = next[index];
    return (
      wanted?.id === point.id &&
      same(wanted.start, point.start) &&
      same(wanted.value, point.value) &&
      same(wanted.curve, point.curve)
    );
  });

/**
 * The edits that make each lane's line what `lineOf` makes it: a lane that
 * changes has its points taken off and put back in their order, the ones it
 * had keeping their ids, so two at one place keep theirs.
 */
export function lineEdits(
  items: readonly Item[],
  lanes: readonly { id: string; parameter?: ParameterDescriptor }[],
  next: (
    line: readonly Item[],
    parameter: ParameterDescriptor,
    lane: string
  ) => Wanted[]
): Edit[] {
  return lanes.flatMap((lane): Edit[] => {
    const line = lineOf(items, lane.id);
    if (!lane.parameter) {
      return [];
    }
    const wanted = next(line, lane.parameter, lane.id);
    return sameLine(line, wanted)
      ? []
      : [
          ...line.map((point) => ({ id: point.id, type: "remove" as const })),
          ...wanted.map((item) => ({ item, type: "add" as const })),
        ];
  });
}

const before = Number.NEGATIVE_INFINITY;
const after = Number.POSITIVE_INFINITY;

/** A lane's line with the points from `from` to `to` taken out: a point at each edge with the value the line had there, a straight line between. */
export const erasedLine = (
  line: readonly Wanted[],
  from: number,
  to: number,
  parameter: ParameterDescriptor,
  lane: string
) =>
  tidy(
    [
      ...partOfLine(line, before, from, parameter, lane),
      ...partOfLine(line, to, after, parameter, lane),
    ],
    parameter
  );

/** A lane's line with a copy's points put over the `length` beats from `at`: the line kept on either side, a point at each edge with its value there. */
export const pastedOver = (
  line: readonly Wanted[],
  at: number,
  length: number,
  copy: readonly Wanted[],
  parameter: ParameterDescriptor,
  lane: string
) =>
  tidy(
    [
      ...partOfLine(line, before, at, parameter, lane),
      ...shifted(copy, at),
      ...partOfLine(line, at + length, after, parameter, lane),
    ],
    parameter
  );

/** A lane's line with stretches carried elsewhere, as clips moved take theirs: each taken `away` as an erase does, then each copy put `down` as a paste does, the copies made from the line before. */
export const carriedLine = (
  line: readonly Item[],
  away: readonly { from: number; to: number }[],
  down: readonly { at: number; copy: readonly Wanted[]; length: number }[],
  parameter: ParameterDescriptor,
  lane: string
) => {
  let next: Wanted[] = [...line];
  for (const { from, to } of away) {
    next = erasedLine(next, from, to, parameter, lane);
  }
  for (const { at, copy, length } of down) {
    next = pastedOver(next, at, length, copy, parameter, lane);
  }
  return next;
};

/** A point's number moved by `by` of the parameter's travel, held to it: at its ends, its range's own. */
function raisedBy(parameter: ParameterDescriptor, number: number, by: number) {
  if (by === 0) {
    return number;
  }
  const position = positionOfNumber(parameter, number) + by;
  const range = rangeOfParameter(parameter);
  if (range && position >= 1) {
    return range.max;
  }
  if (range && position <= 0) {
    return range.min;
  }
  return numberAtPosition(parameter, Math.min(1, Math.max(0, position)));
}

/** A lane's line with its part from `from` to `to` moved up or down by `by` of the parameter's travel, a point put at each edge: the line jumps there. */
export const raisedLine = (
  line: readonly Item[],
  from: number,
  to: number,
  by: number,
  parameter: ParameterDescriptor,
  lane: string
) =>
  tidy(
    [
      ...partOfLine(line, before, from, parameter, lane),
      ...partOfLine(line, from, to, parameter, lane).map((point) => ({
        ...point,
        value: raisedBy(parameter, point.value ?? 0, by),
      })),
      ...partOfLine(line, to, after, parameter, lane),
    ],
    parameter
  );

const isIn = (point: Item, from: number, to: number) =>
  point.start >= from - NEAR && point.start < to - NEAR;

/** How far in time a lane's points from `from` to `to` can move together, `[back, on]` in beats: no further than the points beside them, nor out of the arrangement. */
export function roomOf(
  line: readonly Item[],
  from: number,
  to: number,
  length: number
): readonly [number, number] {
  const inside = line.filter((point) => isIn(point, from, to));
  const [first] = inside;
  const last = inside.at(-1);
  if (!(first && last)) {
    return [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY];
  }
  const previous = line.findLast((point) => point.start < from - NEAR);
  const next = line.find((point) => point.start >= to - NEAR);
  return [
    (previous?.start ?? 0) - first.start,
    (next?.start ?? length) - last.start,
  ];
}

/** The edits that move a lane's points from `from` to `to` together: by `beats` in time, which `roomOf` holds, and by `by` of the parameter's travel. */
export const shiftEdits = (
  line: readonly Item[],
  from: number,
  to: number,
  beats: number,
  by: number,
  parameter: ParameterDescriptor
): Edit[] =>
  line
    .filter((point) => isIn(point, from, to))
    .map((point) => ({
      fields: {
        start: point.start + beats,
        value: raisedBy(parameter, point.value ?? 0, by),
      },
      id: point.id,
      type: "set" as const,
    }));

/** A copy's points of one parameter as another's: at the same heights of its travel. */
export const pointsAs = (
  points: readonly Wanted[],
  from: ParameterDescriptor | undefined,
  to: ParameterDescriptor,
  lane: string
): Wanted[] =>
  points.map((point) => ({
    ...point,
    lane,
    value:
      from && from !== to
        ? numberAtPosition(to, positionOfNumber(from, point.value ?? 0))
        : point.value,
  }));

/**
 * A lane's line from `from` to `to` scaled: each point's height in the
 * parameter's travel moved away from the lowest there, or toward it, by
 * `by` of its distance (`0.5` half as far again, `-0.5` half as near), held to
 * the travel; a point put at each edge with the line's value there, the rest
 * as it was. Pure.
 */
export function scaledLine(
  line: readonly Item[],
  from: number,
  to: number,
  by: number,
  parameter: ParameterDescriptor,
  lane: string
) {
  const inside = partOfLine(line, from, to, parameter, lane);
  const low = Math.min(
    ...inside.map((point) => positionOfNumber(parameter, point.value ?? 0))
  );
  return reshaped(
    line,
    from,
    to,
    parameter,
    lane,
    (position) => low + (position - low) * (1 + by)
  );
}

/**
 * A lane's line from `from` to `to` tilted: its height raised by `by` of the
 * travel at `edge`, by nothing at the other, evenly between, held to the
 * travel; a point at each edge, the rest as it was. Pure.
 */
export function tiltedLine(
  line: readonly Item[],
  from: number,
  to: number,
  edge: "end" | "start",
  by: number,
  parameter: ParameterDescriptor,
  lane: string
) {
  const length = to - from || 1;
  return reshaped(line, from, to, parameter, lane, (position, at) => {
    const share = (at - from) / length;
    return position + by * (edge === "end" ? share : 1 - share);
  });
}

/** The line with each point from `from` to `to` moved to the height `move` gives it, held to the travel. */
function reshaped(
  line: readonly Item[],
  from: number,
  to: number,
  parameter: ParameterDescriptor,
  lane: string,
  move: (position: number, at: number) => number
) {
  const moved = (point: Wanted) => ({
    ...point,
    value: numberAtPosition(
      parameter,
      Math.min(
        1,
        Math.max(
          0,
          move(positionOfNumber(parameter, point.value ?? 0), point.start)
        )
      )
    ),
  });
  const rest = partOfLine(line, to, after, parameter, lane);
  // A new point at its end with the line's value there, moved too: the line jumps back after it, to the one there, which keeps its id.
  const [end] = rest;
  return tidy(
    [
      ...partOfLine(line, before, from, parameter, lane),
      ...partOfLine(line, from, to, parameter, lane).map(moved),
      ...(end ? [moved({ ...end, curve: undefined, id: undefined })] : []),
      ...rest,
    ],
    parameter
  );
}