// What the pictures are drawn with: the field, the inks, and the shapes a sound, a level or a function makes,
// on the 24 grid. A picture is written as audio.js writes its modules' icons (audiojs.github.io, credited in
// the README): classes that name its ink and its stroke, and a shape computed from what it draws.
import type { Shape } from "../../src/core/glyph.ts";
import { measure, SPEC, sample } from "./spec.ts";

/** The field a figure stands in, 2 to 22 each way, 2 px of air round it; its middle. */
export const L = 2;
export const R = 22;
export const T = 2;
export const B = 22;
export const C = 12;

/**
 * One shape of a picture, as the build writes it. Its classes: `hl` a line, `br` a bar (square ends), `rn`
 * round ends on a bar, `fl` a body filled, `ds` a dashed bound; `sf` the soft ink, `cy` the accent, `rd`
 * where something records; `dk` the ground laid over what is before it; `dkf` a line drawn round, the ground
 * inside it; `ha` a point a line runs through, the ground cut around it. `part:<name>` names it for a provider's `parts`.
 */
export interface Spec {
  cut?: true;
  geo: Record<string, number | string>;
  /** A point a line runs through: the ground is cut around it once the picture is fitted (`ha`). */
  halo?: true;
  ink?: "accent" | "record" | "soft";
  kind?: "bar" | "dash" | "fill";
  part?: string;
  tag: "circle" | "path" | "rect";
  width?: number;
}

export const f = (n: number) => +n.toFixed(2);

/** A number on the spec's snap, a quarter: where a rectangle's and a circle's numbers fall. */
const snap = (n: number) => Math.round(n / SPEC.snap) * SPEC.snap;
const ZERO_LENGTH = /[hv]0(?![\d.])/;
const ZERO_LENGTHS = /[hv]0(?![\d.])/g;
const DRAWS = /[LlHhVvCcSsQqTtAaZz]/;
const KEPT = new Set(["cy", "rd", "sf"]);

/** Whether a path is only dots: subpaths of no length, drawn round as wide as their stroke. */
const dotsOnly = (d: string) =>
  ZERO_LENGTH.test(d) && !DRAWS.test(d.replace(ZERO_LENGTHS, ""));

/**
 * A stroke's width in the spec's roles: a dot of one of its two sizes, the nearer; a hairline only in the soft
 * ink, a line elsewhere. `undefined` for the line, the width every glyph draws with.
 */
const roleOf = (
  width: number | undefined,
  d: string | undefined,
  soft: boolean
) => {
  const w = width ?? SPEC.widths.line;
  let role = w;
  if (d !== undefined && dotsOnly(d)) {
    const [small = 2.5, large = 3.5] = SPEC.dots;
    role = w <= (small + large) / 2 ? small : large;
  } else if (w === SPEC.widths.hairline && !soft) {
    role = SPEC.widths.line;
  }
  return role === SPEC.widths.line ? undefined : role;
};

/** A corner the spec has: none, 1, 2, or a pill, half the short side; never more than a pill. */
const cornerOf = (r: number, w: number, h: number) => {
  const pill = Math.min(w, h) / 2;
  if (r <= 0) {
    return 0;
  }
  if (r >= pill - 0.01) {
    return pill;
  }
  if (r < 0.75) {
    return 0;
  }
  return Math.min(r < 1.5 ? 1 : 2, pill);
};

/** A dot of a path of dots: `M x y h0`. */
const DOT_AT = /M\s*(-?[\d.]+)[\s,]+(-?[\d.]+)\s*h0/g;

/** The ground cut around a point (a dot, a disc, a handle), the spec's halo wide, so the line it sits on stops short of it. */
const haloOf = ({ geo, tag, width }: Spec): Spec[] => {
  const { gap } = SPEC.halo;
  if (tag === "path") {
    return [...String(geo.d).matchAll(DOT_AT)].map(([, x, y]) => ({
      cut: true,
      geo: {
        cx: Number(x),
        cy: Number(y),
        r: (width ?? SPEC.widths.line) / 2 + gap,
      },
      tag: "circle",
    }));
  }
  if (tag === "circle") {
    return [{ cut: true, geo: { ...geo, r: Number(geo.r) + gap }, tag }];
  }
  return [
    {
      cut: true,
      geo: {
        height: Number(geo.height) + 2 * gap,
        rx: ("rx" in geo ? Number(geo.rx) : 0) + gap,
        width: Number(geo.width) + 2 * gap,
        x: Number(geo.x) - gap,
        y: Number(geo.y) - gap,
      },
      tag,
    },
  ];
};

const specsOf = (
  classes: string,
  tag: Spec["tag"],
  geo: Spec["geo"],
  width?: number
): Spec[] => {
  const has = new Set(classes.split(" ").filter(Boolean));
  const part = [...has].find((each) => each.startsWith("part:"))?.slice(5);
  let ink: Spec["ink"];
  if (has.has("sf")) {
    ink = "soft";
  } else if (has.has("cy")) {
    ink = "accent";
  } else if (has.has("rd")) {
    ink = "record";
  }
  let kind: Spec["kind"];
  if (has.has("fl")) {
    kind = "fill";
  } else if (has.has("ds")) {
    kind = "dash";
  } else if (has.has("br") && !has.has("rn")) {
    kind = "bar";
  }
  const role =
    kind === "fill"
      ? undefined
      : roleOf(
          width,
          tag === "path" ? String(geo.d) : undefined,
          ink === "soft"
        );
  const base = {
    geo,
    tag,
    ...(role === undefined ? {} : { width: role }),
    ...(part ? { part } : {}),
  };
  if (has.has("dk")) {
    return [{ ...base, cut: true }];
  }
  const drawn: Spec = {
    ...base,
    ...(ink ? { ink } : {}),
    ...(kind ? { kind } : {}),
  };
  if (has.has("ha")) {
    drawn.halo = true;
  }
  return has.has("dkf") ? [{ cut: true, geo, tag }, drawn] : [drawn];
};

export const circle = (
  classes: string,
  cx: number,
  cy: number,
  r: number,
  width?: number
) =>
  specsOf(classes, "circle", { cx: snap(cx), cy: snap(cy), r: snap(r) }, width);
export const box = (
  classes: string,
  x: number,
  y: number,
  w: number,
  h: number,
  r = 0,
  width?: number
) => {
  const [sx, sy, sw, sh] = [snap(x), snap(y), snap(w), snap(h)];
  const rx = cornerOf(r, sw, sh);
  return specsOf(
    classes,
    "rect",
    { height: sh, width: sw, x: sx, y: sy, ...(rx ? { rx } : {}) },
    width
  );
};

/**
 * A path. A stroke wider than the spec's lines is the body it draws: each straight, level or upright stroke of
 * it becomes a filled bar, rounded at its ends as the stroke was, so it looks the same and keeps the roles.
 */
export const path = (classes: string, d: string, width?: number): Spec[] => {
  const has = new Set(classes.split(" ").filter(Boolean));
  const w = width ?? SPEC.widths.line;
  if (
    has.has("fl") ||
    has.has("dk") ||
    w <= SPEC.widths.subject ||
    dotsOnly(d)
  ) {
    return specsOf(classes, "path", { d }, width);
  }
  const lines = sample(d);
  const level = lines.every(
    (stroke) =>
      stroke.length === 2 &&
      stroke[0] !== undefined &&
      stroke[1] !== undefined &&
      (stroke[0][0] === stroke[1][0] || stroke[0][1] === stroke[1][1])
  );
  if (!level) {
    return specsOf(classes, "path", { d }, width);
  }
  const square = has.has("br") && !has.has("rn");
  const body = [
    "fl",
    ...[...has].filter((each) => KEPT.has(each) || each.startsWith("part:")),
  ].join(" ");
  return lines.flatMap(([p, q]) => {
    if (!(p && q)) {
      return [];
    }
    const [x0, x1] = [Math.min(p[0], q[0]), Math.max(p[0], q[0])];
    const [y0, y1] = [Math.min(p[1], q[1]), Math.max(p[1], q[1])];
    const across = x0 === x1;
    const cap = square ? 0 : w / 2;
    return across
      ? box(
          body,
          x0 - w / 2,
          y0 - cap,
          w,
          y1 - y0 + 2 * cap,
          square ? 0 : w / 2
        )
      : box(
          body,
          x0 - cap,
          y0 - w / 2,
          x1 - x0 + 2 * cap,
          w,
          square ? 0 : w / 2
        );
  });
};

/** A number in 0 to 1, the same each time for the same i. */
export const rnd = (i: number) => {
  const s = Math.sin(i * 12.9898 + 78.233) * 43_758.5453;
  return s - Math.floor(s);
};
/** A swell at `at`, `w` wide. */
export const hump = (p: number, middle: number, w: number) =>
  Math.exp(-(((p - middle) / w) ** 2));
/** A phrase of a sound over 0 to 1, its swells and its grain (`i`: where, for the grain). */
export const said = (p: number, i: number) =>
  (0.25 +
    hump(p, 0.2, 0.14) +
    0.8 * hump(p, 0.52, 0.12) +
    0.95 * hump(p, 0.82, 0.12)) *
  (0.6 + 0.4 * rnd(i));
/** A hit's envelope: struck at once, dying away. */
export const decay = (x: number, x0: number, tau: number) =>
  x < x0 ? 0 : Math.exp(-(x - x0) / tau);

/** A square, `s` on a side, as a piece of a path. */
export const square = (x: number, y: number, s: number) =>
  `M${f(x)} ${f(y)}h${s}v${s}h${-s}z`;
/** `n` numbers evenly from `a` to `b`. */
export const at = (a: number, b: number, n: number) =>
  Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
/** A line through points. */
export const line = (pts: readonly (readonly [number, number])[]) =>
  pts.map(([x, y], i) => `${i ? "L" : "M"}${f(x)} ${f(y)}`).join("");
/** A function `y(x)` drawn from `x0` to `x1` in `n` steps. */
export const plot = (y: (x: number) => number, x0 = L, x1 = R, n = 48) =>
  line(at(x0, x1, n + 1).map((x) => [x, y(x)] as const));
/** A shape filled under a curve, from `x0` to `x1`, down to `base`. */
export const under = (
  y: (x: number) => number,
  x0: number,
  x1: number,
  base = B,
  n = 48
) => `${plot(y, x0, x1, n)}V${base}H${f(x0)}Z`;
/**
 * The ground under a curve and `gap` past it, along its normal, down to `base`: laid as a `dk` cut, what
 * passes behind the curve stops short of it.
 */
export const ground = (
  y: (x: number) => number,
  x0: number,
  x1: number,
  gap: number,
  base = B,
  n = 48
) => {
  const pts = at(x0, x1, n + 1).map((x) => {
    const [a, b] = [Math.max(x0, x - 0.01), Math.min(x1, x + 0.01)];
    const slope = (y(b) - y(a)) / (b - a);
    const len = Math.hypot(1, slope);
    return [x + (gap * slope) / len, y(x) - gap / len] as const;
  });
  return `${line(pts)}V${base}H${f(pts[0]?.[0] ?? x0)}Z`;
};
/** Bars at `xs` about the line `y`, `a(x)` each way: a sound's peaks. */
export const peaks = (xs: readonly number[], a: (x: number) => number, y = C) =>
  xs
    .map((x) => {
      const h = Math.max(0.5, a(x));
      return `M${f(x)} ${f(y - h)}V${f(y + h)}`;
    })
    .join("");
/** Bars at `xs` from `base` up, `h(x)` tall: a meter's, a spectrum's. */
export const cols = (
  xs: readonly number[],
  h: (x: number) => number,
  base = B
) =>
  xs.map((x) => `M${f(x)} ${base}V${f(base - Math.max(0.5, h(x)))}`).join("");
/** Dots: a path of points, drawn round as wide as its stroke. */
export const dots = (pts: readonly (readonly [number, number])[]) =>
  pts.map(([x, y]) => `M${f(x)} ${f(y)}h0`).join("");
/** Pills from `a` to `b` at `y`, their round ends inside, `r` the stroke's half. */
export const pills = (
  spans: readonly (readonly [number, number, number])[],
  r: number
) => spans.map(([a, b, y]) => `M${f(a + r)} ${f(y)}H${f(b - r)}`).join("");
/** A point at an angle (degrees, 0 up, clockwise) `r` from `cx, cy`. */
export const polar = (cx: number, cy: number, r: number, a: number) =>
  [
    cx + r * Math.sin((a * Math.PI) / 180),
    cy - r * Math.cos((a * Math.PI) / 180),
  ] as const;
/** An arc from `a0` to `a1`, clockwise. */
export const arc = (
  cx: number,
  cy: number,
  r: number,
  a0: number,
  a1: number
) => {
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  return `M${f(x0)} ${f(y0)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${f(x1)} ${f(y1)}`;
};
/** A ring, as a path. */
export const ring = (cx: number, cy: number, r: number) =>
  `M${f(cx - r)} ${f(cy)}a${r} ${r} 0 1 0 ${f(2 * r)} 0a${r} ${r} 0 1 0 ${f(-2 * r)} 0z`;

export const { log10 } = Math;
export const sq = (v: number) => v * v;
/** A complex number's size squared; a response in dB from it. */
export const mag2 = (re: number, im: number) => re * re + im * im;
export const dB2 = (h2: number) => 10 * log10(h2);
/** The audible range, 20 Hz to 20 kHz, log, across `x0` to `x1`. */
export const audible = (x0: number, x1: number) => (x: number) =>
  20 * 1000 ** ((x - x0) / (x1 - x0));
/** A frequency response: dB(hz) to y(dB), the points past the field's top or foot left out. */
export const response = (
  dB: (hz: number) => number,
  y: (v: number) => number,
  x0 = L,
  x1 = R,
  n = 48
) => {
  const hz = audible(x0, x1);
  return line(
    at(x0, x1, n + 1)
      .map((x) => [x, y(dB(hz(x)))] as const)
      .filter(([, v]) => v >= T - 0.5 && v <= B + 0.5)
  );
};

/** A picture: what it draws, said once, and its shapes. */
export interface Picture {
  about: string;
  shapes: Spec[];
}
export const picture = (about: string, ...shapes: Spec[][]): Picture => ({
  about,
  shapes: shapes.flat(),
});

interface Module {
  about: string;
  shapes: {
    cls: string;
    geo: Record<string, number | string>;
    tag: Spec["tag"];
    width?: number;
  }[];
}
/** audio.js's module icons (audiojs.json, read from audiojs.github.io and moved to the 24 grid), by module. */
export const MODULES = (await Bun.file(
  new URL("audiojs.json", import.meta.url)
).json()) as Record<string, Module>;
const POINT = /(-?\d*\.?\d+) (-?\d*\.?\d+)/g;
/** One shape of an audio.js module's icon, as audiojs.json holds it. */
export type Raw = Module["shapes"][number];

/** Raw shapes as specs: each path's points moved by `move` when one is given (its paths absolute `M`, `L`, `Z` only). */
export const fromRaw = (
  shapes: readonly Raw[],
  move?: (x: number, y: number) => readonly [number, number]
) =>
  shapes.flatMap((s) => {
    if (s.tag === "path") {
      const d = String(s.geo.d);
      return path(
        s.cls,
        move
          ? d.replace(POINT, (_, x, y) =>
              move(Number(x), Number(y)).map(f).join(" ")
            )
          : d,
        s.width
      );
    }
    if (s.tag === "circle") {
      return circle(
        s.cls,
        Number(s.geo.cx),
        Number(s.geo.cy),
        Number(s.geo.r),
        s.width
      );
    }
    return box(
      s.cls,
      Number(s.geo.x),
      Number(s.geo.y),
      Number(s.geo.width),
      Number(s.geo.height),
      "rx" in s.geo ? Number(s.geo.rx) : 0,
      s.width
    );
  });

/**
 * audio.js's icon of a module, as specs: each path's points moved by `move` when one is given, to set it in a
 * picture of ours (its paths are drawn with absolute `M`, `L` and `Z` only where it is moved).
 */
export const theirs = (
  key: string,
  move?: (x: number, y: number) => readonly [number, number]
) => fromRaw(MODULES[key]?.shapes ?? [], move);

const PATH_TOKEN =
  /[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g;
const PATH_COMMAND = /^[A-Za-z]$/;
const SPACED_COMMAND = / ([A-Za-z]) /g;
const LEADING_COMMAND = /^([A-Za-z]) /;
/** How many numbers each command takes. */
const ARITY: Record<string, number> = {
  A: 7,
  C: 6,
  H: 1,
  L: 2,
  M: 2,
  Q: 4,
  S: 4,
  T: 2,
  V: 1,
  Z: 0,
};

/** What an arc's number is to a move: its radii lengths, its flags kept, its end a point or a step. */
const arcRole = (relative: boolean, slot: number) => {
  if (slot >= 2 && slot <= 4) {
    return "keep";
  }
  if (slot < 2) {
    return slot === 0 ? "sx" : "sy";
  }
  const across = slot === 5;
  if (relative) {
    return across ? "sx" : "sy";
  }
  return across ? "x" : "y";
};

/** What a path's number is to a move: an x or a y, a length across or up (a relative step, an arc's radius), or kept (an arc's flags). */
const roleIn = (
  command: string,
  slot: number
): "keep" | "sx" | "sy" | "x" | "y" => {
  const upper = command.toUpperCase();
  const relative = command !== upper;
  if (upper === "A") {
    return arcRole(relative, slot);
  }
  const across =
    upper === "H" || upper === "V" ? upper === "H" : slot % 2 === 0;
  if (relative) {
    return across ? "sx" : "sy";
  }
  return across ? "x" : "y";
};

/** A path moved by `k` (`ky` up, `k` unless given) about the origin, then by `tx, ty`: its points, its relative steps and its arcs' radii. */
export const scalePath = (
  d: string,
  k: number,
  tx: number,
  ty: number,
  ky = k
) => {
  const out: string[] = [];
  let command = "";
  let index = 0;
  for (const token of d.match(PATH_TOKEN) ?? []) {
    if (PATH_COMMAND.test(token)) {
      command = token;
      index = 0;
      out.push(token);
      continue;
    }
    const slot = index % (ARITY[command.toUpperCase()] ?? 2);
    index += 1;
    const v = Number(token);
    const role = roleIn(command, slot);
    const next = {
      keep: v,
      sx: v * k,
      sy: v * ky,
      x: v * k + tx,
      y: v * ky + ty,
    }[role];
    out.push(String(f(next)));
  }
  return out
    .join(" ")
    .replace(SPACED_COMMAND, "$1")
    .replace(LEADING_COMMAND, "$1");
};

const shapeOf = (spec: Spec): Shape => ({
  attrs: {
    ...spec.geo,
    ...(spec.width === undefined ? {} : { strokeWidth: spec.width }),
  },
  tag: spec.tag,
  ...(spec.cut ? { cut: true } : {}),
  ...(spec.ink ? { ink: spec.ink } : {}),
  ...(spec.kind ? { kind: spec.kind } : {}),
});

/** A picture's shapes moved by `k` about the middle of the grid, then by `tx, ty`. */
const moved = (shapes: Spec[], k: number, tx: number, ty: number): Spec[] => {
  const m = SPEC.grid / 2;
  const [ox, oy] = [m - k * m + tx, m - k * m + ty];
  return shapes.map((spec): Spec => {
    const g = spec.geo;
    if (spec.tag === "path") {
      return { ...spec, geo: { d: scalePath(String(g.d), k, ox, oy) } };
    }
    if (spec.tag === "circle") {
      return {
        ...spec,
        geo: {
          cx: snap(Number(g.cx) * k + ox),
          cy: snap(Number(g.cy) * k + oy),
          r: snap(Number(g.r) * k),
        },
      };
    }
    const [w, h] = [snap(Number(g.width) * k), snap(Number(g.height) * k)];
    const rx = "rx" in g ? cornerOf(Number(g.rx), w, h) : 0;
    return {
      ...spec,
      geo: {
        height: h,
        width: w,
        x: snap(Number(g.x) * k + ox),
        y: snap(Number(g.y) * k + oy),
        ...(rx ? { rx } : {}),
      },
    };
  });
};

/** Each point marked `ha` with the ground cut around it, as it lies once fitted. */
const withHalos = (shapes: Spec[]): Spec[] =>
  shapes.flatMap(({ halo, ...spec }) =>
    halo ? [...haloOf(spec), spec] : [spec]
  );

/**
 * A picture set on the grid as the spec has it: its figure's box centred, then brought in, never grown, until its
 * ink keeps the margin, and the ground cut around its points. A picture naming a part is left where it is drawn,
 * since an app may know where that part turns.
 */
export const fitted = (shapes: Spec[]): Spec[] => withHalos(placed(shapes));

const placed = (shapes: Spec[]): Spec[] => {
  if (shapes.some((spec) => spec.part)) {
    return shapes;
  }
  const m = SPEC.grid / 2;
  const [lo = 0, hi = SPEC.grid] = SPEC.ink;
  const boxOf = (each: Spec[]) => measure(each.map(shapeOf)).box;
  const [x0, y0, x1, y1] = boxOf(shapes);
  const [tx, ty] = [m - (x0 + x1) / 2, m - (y0 + y1) / 2];
  const keeps = (k: number) => {
    const b = boxOf(moved(shapes, k, tx, ty));
    return (
      b[0] >= lo - 1e-6 &&
      b[1] >= lo - 1e-6 &&
      b[2] <= hi + 1e-6 &&
      b[3] <= hi + 1e-6
    );
  };
  const centred = Math.abs(tx) <= 0.25 && Math.abs(ty) <= 0.25;
  if (
    centred &&
    keeps(1) &&
    boxOf(shapes).every((v, i) => (i < 2 ? v >= lo : v <= hi))
  ) {
    return shapes;
  }
  let [low, high] = [0.5, 1];
  if (keeps(1)) {
    low = 1;
  } else {
    for (let step = 0; step < 24; step += 1) {
      const k = (low + high) / 2;
      if (keeps(k)) {
        low = k;
      } else {
        high = k;
      }
    }
  }
  return moved(shapes, Math.floor(low * 1000) / 1000, tx, ty);
};

/**
 * The slash that says off (a mic, a speaker, fades taken away): an accent line across the glyph, the ground cleared
 * each side of it, so it reads over what it strikes.
 */
export const slash = (x0 = 4, y0 = 4, x1 = 20, y1 = 20, gap = 1.75) => {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const [nx, ny] = [(-(y1 - y0) / len) * gap, ((x1 - x0) / len) * gap];
  return [
    ...path(
      "dk",
      `M${f(x0 + nx)} ${f(y0 + ny)}L${f(x1 + nx)} ${f(y1 + ny)}L${f(x1 - nx)} ${f(y1 - ny)}L${f(x0 - nx)} ${f(y0 - ny)}Z`
    ),
    ...path("hl cy", `M${x0} ${y0}L${x1} ${y1}`, 1.75),
  ];
};
/** The live dot, in the record ink, at a glyph's top right: it is on, it records. */
export const live = (cx = 19.5, cy = 4.5) => circle("fl rd", cx, cy, 1.75);
/** A speaker's cone, as audio.js draws its speaker. */
export const CONE = "M2.75 9H6V15H2.75ZM6 9L11 4.5V19.5L6 15";
/** Peaks at `xs`, `hs` each way about the middle line: a short sound, its bars as tall as given. */
export const spikes = (xs: readonly number[], hs: readonly number[], y = C) =>
  xs
    .map((x, i) => `M${f(x)} ${f(y - (hs[i] ?? 0))}V${f(y + (hs[i] ?? 0))}`)
    .join("");
/** A spark: four points, its sides curving in, `r` from its middle to a point. */
export const star = (cx: number, cy: number, r: number) => {
  const [a, b] = [0.13 * r, 0.47 * r];
  return `M${f(cx)} ${f(cy - r)}C${f(cx + a)} ${f(cy - b)} ${f(cx + b)} ${f(cy - a)} ${f(cx + r)} ${f(cy)}C${f(cx + b)} ${f(cy + a)} ${f(cx + a)} ${f(cy + b)} ${f(cx)} ${f(cy + r)}C${f(cx - a)} ${f(cy + b)} ${f(cx - b)} ${f(cy + a)} ${f(cx - r)} ${f(cy)}C${f(cx - b)} ${f(cy - a)} ${f(cx - a)} ${f(cy - b)} ${f(cx)} ${f(cy - r)}Z`;
};
/**
 * A song as five columns, for its voice found (Vocals) or taken out (VocalRemover): each one's `x`, how far it
 * reaches each way from the middle, and how far its middle, the voice, reaches.
 */
export const COLUMNS = [
  [4, 6, 2.5],
  [8, 8.5, 4.5],
  [12, 7.5, 3.5],
  [16, 9, 5],
  [20, 6, 2.5],
] as const;
/** A rectangle as a path, `w` by `h` from `x, y`. */
export const rectPath = (x: number, y: number, w: number, h: number) =>
  `M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}z`;
/**
 * A keyboard, as audio.js draws its keys: `n` white keys across `x` to `x + w` from `y`, `h` tall, a gap between
 * them, for the soft ink; the black keys after the white keys `after` lists, `bh` tall, for the ink; and the white
 * key `lit`, if one is, apart from the others.
 */
export const keyboard = (
  x: number,
  y: number,
  w: number,
  h: number,
  n: number,
  after: readonly number[],
  bh: number,
  lit = -1
) => {
  const kw = (w - (n - 1)) / n;
  let white = "";
  let litKey = "";
  for (let i = 0; i < n; i += 1) {
    const key = rectPath(x + i * (kw + 1), y, kw, h);
    if (i === lit) {
      litKey += key;
    } else {
      white += key;
    }
  }
  const black = after
    .map((i) =>
      rectPath(x + (i + 1) * (kw + 1) - 0.5 - 0.4 * kw, y, 0.8 * kw, bh)
    )
    .join("");
  return { black, lit: litKey, white };
};
/** A keyboard's keys in their inks: the white ones soft, the lit one in the accent, the black ones in the ink. */
export const keys = (...args: Parameters<typeof keyboard>) => {
  const { black, lit, white } = keyboard(...args);
  return [
    ...path("fl sf", white),
    ...(lit ? path("fl cy", lit) : []),
    ...path("fl", black),
  ];
};
/** A unit of a rack: a soft slab `w` by `h` from `x, y`, the screws of its ears cut through it. */
export const unit = (x: number, y: number, w: number, h: number) => [
  ...box("fl sf", x, y, w, h, 1),
  ...circle("dk", x + 2.25, y + h / 2, 1),
  ...circle("dk", x + w - 2.25, y + h / 2, 1),
];
/** A clip, as the arrangement draws it: its body in the soft ink, whatever it holds, under its title bar, in the accent when it is `lit`. */
export const clip = (
  x: number,
  y: number,
  w: number,
  h: number,
  lit = false
) => [
  ...box("fl sf", x, y, w, h, 1),
  ...box(lit ? "fl cy" : "fl", x, y, w, 2, 1),
];
