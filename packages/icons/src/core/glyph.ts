/** The width of a line, on the 24 grid, where a shape gives none: a pixel and a half at 24 px. */
export const STROKE_WIDTH = 1.5;

/** The opacity of the soft ink: the quieter one that sets off what matters, an axis, a bound, what was before. */
export const SOFT_OPACITY = 0.45;

/**
 * The ink a shape takes, beside the text's color: `soft`, the quieter one;
 * `accent`, the one thing that marks, is produced or set, once in an icon at
 * most (`--icon-accent`); `record`, where something records (`--icon-record`).
 * Both variables fall back to the text's color.
 */
export type Ink = "accent" | "record" | "soft";

/**
 * How a shape is drawn, beside a line (round at its ends and turns): `bar`,
 * a stroke with square ends, as a level or a sample is; `fill`, a body
 * filled; `dash`, the line something would have gone on, or a bound.
 */
export type Stroke = "bar" | "dash" | "fill";

/** One shape of a glyph, on a 24 grid: its figure in the field from 2 to 22 each way. */
export interface Shape {
  attrs: Record<string, number | string>;
  /** Not drawn: what the shapes before it drew is hidden under it, as the ground laid over them. */
  cut?: true;
  ink?: Ink;
  kind?: Stroke;
  tag: "circle" | "path" | "rect";
}

/** What an icon draws: shapes in the inks of one style. */
export type Glyph = readonly Shape[];

interface Options {
  /** Attributes of its own, beside its geometry: a name (`data-part`) a provider's `parts` finds it by. */
  attrs?: Record<string, number | string>;
  cut?: true;
  ink?: Ink;
  kind?: Stroke;
  /** The width of its stroke, where it is not `STROKE_WIDTH`. */
  width?: number;
}

const shapeOf = (
  tag: Shape["tag"],
  geometry: Record<string, number | string>,
  { attrs, cut, ink, kind, width }: Options
): Shape => ({
  attrs: {
    ...geometry,
    ...(width === undefined ? {} : { strokeWidth: width }),
    ...attrs,
  },
  tag,
  ...(cut ? { cut } : {}),
  ...(ink ? { ink } : {}),
  ...(kind ? { kind } : {}),
});

export const path = (d: string, options: Options = {}): Shape =>
  shapeOf("path", { d }, options);

export const circle = (
  cx: number,
  cy: number,
  r: number,
  options: Options = {}
): Shape => shapeOf("circle", { cx, cy, r }, options);

export const rect = (
  x: number,
  y: number,
  width: number,
  height: number,
  rx: number,
  options: Options = {}
): Shape =>
  shapeOf("rect", { height, width, x, y, ...(rx ? { rx } : {}) }, options);

export interface CurveOptions {
  /** The start of the input, at the left of the field. @default -1 */
  from?: number;
  /** The top of the output, at the top of the field. @default 1 */
  max?: number;
  /** The bottom of the output, at the bottom of the field. @default -1 */
  min?: number;
  /** How many points the line is drawn with. @default 41 */
  samples?: number;
  /** The end of the input, at the right of the field. @default 1 */
  to?: number;
}

const FIELD = 2;
const SPAN = 20;
const trim = (value: number) => Number(value.toFixed(2));

/**
 * The glyph of a function: its curve over `from` to `to`, drawn across the
 * field of the 24 grid, output up the page, as the other icons draw a
 * function's shape. An output out of `min` to `max` is held at the edge. A
 * device's own function gives a button that draws what the device does.
 */
export function curveGlyph(
  shape: (input: number) => number,
  { from = -1, max = 1, min = -1, samples = 41, to = 1 }: CurveOptions = {}
): Glyph {
  const points = Array.from({ length: samples }, (_, index) => {
    const input = from + (index / (samples - 1)) * (to - from);
    const output = Math.max(min, Math.min(max, shape(input)));
    const x = FIELD + ((input - from) / (to - from)) * SPAN;
    const y = FIELD + ((max - output) / (max - min)) * SPAN;
    return `${index === 0 ? "M" : "L"}${trim(x)} ${trim(y)}`;
  });
  return [path(points.join(""), { width: 1.75 })];
}
