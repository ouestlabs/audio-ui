// The set's rules (style-spec.json), and what a glyph is measured by against them: where its ink reaches, how
// much ink it holds and where that ink sits, worked out from its shapes as drawn, without a browser.
import type { Glyph, Shape } from "../../src/core/glyph.ts";
import spec from "./style-spec.json";

export const SPEC = spec;

type Point = readonly [number, number];
type Box = [number, number, number, number];

const TOKEN = /[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g;
const COMMAND = /^[A-Za-z]$/;
const DOT = 1e-6;
const ARC_STEPS = 24;
const CURVE_STEPS = 12;

/** A path's subpaths as lines of points, its curves and arcs sampled. */
export function sample(d: string): Point[][] {
  const tokens = d.match(TOKEN) ?? [];
  const lines: Point[][] = [];
  let line: Point[] = [];
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  let qx = 0;
  let qy = 0;
  let last = "";
  let i = 0;
  const n = () => {
    i += 1;
    return Number(tokens[i - 1]);
  };
  const to = (nx: number, ny: number) => {
    if (line.length === 0) {
      line.push([x, y]);
    }
    line.push([nx, ny]);
    x = nx;
    y = ny;
  };
  const curve = (pts: Point[], steps: number) => {
    const [p0, ...rest] = [[x, y] as Point, ...pts];
    for (let k = 1; k <= steps; k += 1) {
      const t = k / steps;
      let level: Point[] = [p0, ...rest];
      while (level.length > 1) {
        level = level.slice(1).map((p, j) => {
          const q = level[j] as Point;
          return [q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t];
        });
      }
      const [px, py] = level[0] as Point;
      to(px, py);
    }
  };
  const arc = (
    rx: number,
    ry: number,
    degrees: number,
    large: number,
    sweep: number,
    ex: number,
    ey: number
  ) => {
    const [x0, y0] = [x, y];
    if (rx === 0 || ry === 0) {
      to(ex, ey);
      return;
    }
    const phi = (degrees * Math.PI) / 180;
    const [cos, sin] = [Math.cos(phi), Math.sin(phi)];
    const [dx, dy] = [(x0 - ex) / 2, (y0 - ey) / 2];
    const x1 = cos * dx + sin * dy;
    const y1 = -sin * dx + cos * dy;
    let [ax, ay] = [Math.abs(rx), Math.abs(ry)];
    const lambda = (x1 * x1) / (ax * ax) + (y1 * y1) / (ay * ay);
    if (lambda > 1) {
      ax *= Math.sqrt(lambda);
      ay *= Math.sqrt(lambda);
    }
    const top = ax * ax * ay * ay - ax * ax * y1 * y1 - ay * ay * x1 * x1;
    const bottom = ax * ax * y1 * y1 + ay * ay * x1 * x1;
    const sign = large === sweep ? -1 : 1;
    const k = sign * Math.sqrt(Math.max(0, top / bottom));
    const [cx1, cy1] = [(k * ax * y1) / ay, (-k * ay * x1) / ax];
    const cx = cos * cx1 - sin * cy1 + (x0 + ex) / 2;
    const cy = sin * cx1 + cos * cy1 + (y0 + ey) / 2;
    const angle = (ux: number, uy: number, vx: number, vy: number) =>
      Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    const start = angle(1, 0, (x1 - cx1) / ax, (y1 - cy1) / ay);
    let delta = angle(
      (x1 - cx1) / ax,
      (y1 - cy1) / ay,
      (-x1 - cx1) / ax,
      (-y1 - cy1) / ay
    );
    if (!sweep && delta > 0) {
      delta -= 2 * Math.PI;
    } else if (sweep && delta < 0) {
      delta += 2 * Math.PI;
    }
    for (let s = 1; s <= ARC_STEPS; s += 1) {
      const t = start + (delta * s) / ARC_STEPS;
      const [px, py] = [ax * Math.cos(t), ay * Math.sin(t)];
      to(cos * px - sin * py + cx, sin * px + cos * py + cy);
    }
  };
  while (i < tokens.length) {
    let command = tokens[i] as string;
    if (COMMAND.test(command)) {
      i += 1;
    } else if (last === "M" || last === "m") {
      command = last === "M" ? "L" : "l";
    } else {
      command = last;
    }
    const relative = command === command.toLowerCase();
    const [ox, oy] = relative ? [x, y] : [0, 0];
    switch (command.toUpperCase()) {
      case "M":
        if (line.length > 0) {
          lines.push(line);
        }
        line = [];
        x = ox + n();
        y = oy + n();
        [sx, sy] = [x, y];
        line.push([x, y]);
        break;
      case "L":
        to(ox + n(), oy + n());
        break;
      case "H":
        to(ox + n(), y);
        break;
      case "V":
        to(x, oy + n());
        break;
      case "C": {
        const pts: Point[] = [
          [ox + n(), oy + n()],
          [ox + n(), oy + n()],
          [ox + n(), oy + n()],
        ];
        [qx, qy] = pts[1] as Point;
        curve(pts, CURVE_STEPS);
        break;
      }
      case "S": {
        const first: Point = "CcSs".includes(last)
          ? [2 * x - qx, 2 * y - qy]
          : [x, y];
        const pts: Point[] = [
          first,
          [ox + n(), oy + n()],
          [ox + n(), oy + n()],
        ];
        [qx, qy] = pts[1] as Point;
        curve(pts, CURVE_STEPS);
        break;
      }
      case "Q": {
        const pts: Point[] = [
          [ox + n(), oy + n()],
          [ox + n(), oy + n()],
        ];
        [qx, qy] = pts[0] as Point;
        curve(pts, CURVE_STEPS);
        break;
      }
      case "T": {
        const control: Point = "QqTt".includes(last)
          ? [2 * x - qx, 2 * y - qy]
          : [x, y];
        [qx, qy] = control;
        curve([control, [ox + n(), oy + n()]], CURVE_STEPS);
        break;
      }
      case "A": {
        const [rx, ry, degrees, large, sweep] = [n(), n(), n(), n(), n()];
        arc(rx, ry, degrees, large, sweep, ox + n(), oy + n());
        break;
      }
      default:
        to(sx, sy);
        lines.push(line);
        line = [];
    }
    last = command;
  }
  if (line.length > 0) {
    lines.push(line);
  }
  return lines;
}

const at = (attrs: Shape["attrs"], key: string) => Number(attrs[key] ?? 0);

/** A shape's outline as lines of points: a path sampled, a circle or a rectangle, its corners rounded. */
const outline = (shape: Shape): Point[][] => {
  const { attrs } = shape;
  if (shape.tag === "path") {
    return sample(String(attrs.d));
  }
  if (shape.tag === "circle") {
    const [cx, cy, r] = [at(attrs, "cx"), at(attrs, "cy"), at(attrs, "r")];
    return [
      Array.from({ length: ARC_STEPS * 2 + 1 }, (_, k) => {
        const t = (k / (ARC_STEPS * 2)) * 2 * Math.PI;
        return [cx + r * Math.cos(t), cy + r * Math.sin(t)] as const;
      }),
    ];
  }
  const [x, y, w, h] = [
    at(attrs, "x"),
    at(attrs, "y"),
    at(attrs, "width"),
    at(attrs, "height"),
  ];
  const r = Math.min(at(attrs, "rx"), w / 2, h / 2);
  const corner = (cx: number, cy: number, from: number): Point[] =>
    Array.from({ length: 7 }, (_, k) => {
      const t = ((from + (k / 6) * 90) * Math.PI) / 180;
      return [cx + r * Math.cos(t), cy + r * Math.sin(t)] as const;
    });
  return [
    [
      ...corner(x + w - r, y + r, -90),
      ...corner(x + w - r, y + h - r, 0),
      ...corner(x + r, y + h - r, 90),
      ...corner(x + r, y + r, 180),
      [x + w, y + r],
    ],
  ];
};

const lengthOf = (line: Point[]) =>
  line.reduce((sum, p, k) => {
    const q = line[k - 1];
    return q ? sum + Math.hypot(p[0] - q[0], p[1] - q[1]) : sum;
  }, 0);

/** Whether a stroke shape is only dots: subpaths of no length, drawn round as wide as their stroke. */
export const isDots = (shape: Shape) =>
  shape.kind !== "fill" &&
  shape.tag === "path" &&
  outline(shape).every((line) => lengthOf(line) < DOT);

export const widthOf = (shape: Shape) =>
  "strokeWidth" in shape.attrs
    ? Number(shape.attrs.strokeWidth)
    : SPEC.widths.line;

interface Ink {
  box: Box;
  mass: number;
  mx: number;
  my: number;
}

/** Whether a point lies inside a closed outline (even and odd). */
const inside = (point: Point, polygon: Point[]) => {
  let within = false;
  polygon.forEach((a, k) => {
    const b = polygon[(k + 1) % polygon.length] as Point;
    if (
      a[1] > point[1] !== b[1] > point[1] &&
      point[0] < ((b[0] - a[0]) * (point[1] - a[1])) / (b[1] - a[1]) + a[0]
    ) {
      within = !within;
    }
  });
  return within;
};

/** Where a shape's ink reaches, how much of it there is, and where its weight sits; the ink `cuts` lay ground over left out. */
const inkOf = (shape: Shape, cuts: Point[][] = []): Ink => {
  const fill = shape.kind === "fill";
  const w = fill ? 0 : widthOf(shape);
  const alpha = shape.ink === "soft" ? SPEC.softOpacity : 1;
  const lines = outline(shape);
  const box: Box = [
    Number.POSITIVE_INFINITY,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  ];
  const reach = (px: number, py: number) => {
    box[0] = Math.min(box[0], px);
    box[1] = Math.min(box[1], py);
    box[2] = Math.max(box[2], px);
    box[3] = Math.max(box[3], py);
  };
  const butt = shape.kind === "bar" || shape.kind === "dash";
  for (const line of lines) {
    line.forEach((p, k) => {
      const q = line[k - 1];
      if (!butt || lengthOf(line) < DOT) {
        reach(p[0] - w / 2, p[1] - w / 2);
        reach(p[0] + w / 2, p[1] + w / 2);
      } else if (q) {
        // A square end stops at its point: the stroke reaches out only across the segment.
        const len = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
        const [nx, ny] = [
          ((q[1] - p[1]) / len) * (w / 2),
          ((p[0] - q[0]) / len) * (w / 2),
        ];
        for (const [ex, ey] of [p, q]) {
          reach(ex + nx, ey + ny);
          reach(ex - nx, ey - ny);
        }
      }
    });
  }
  let mass = 0;
  let mx = 0;
  let my = 0;
  const add = (m: number, px: number, py: number) => {
    mass += m;
    mx += m * px;
    my += m * py;
  };
  for (const line of lines) {
    if (fill) {
      let area = 0;
      let ax = 0;
      let ay = 0;
      line.forEach((p, k) => {
        const q = line[(k + 1) % line.length] as Point;
        const cross = p[0] * q[1] - q[0] * p[1];
        area += cross;
        ax += (p[0] + q[0]) * cross;
        ay += (p[1] + q[1]) * cross;
      });
      if (Math.abs(area) > DOT) {
        add((Math.abs(area) / 2) * alpha, ax / (3 * area), ay / (3 * area));
      }
      continue;
    }
    const length = lengthOf(line);
    const [first] = line;
    if (length < DOT && first) {
      add(Math.PI * (w / 2) ** 2 * alpha, first[0], first[1]);
      continue;
    }
    const dashed = shape.kind === "dash" ? 0.5 : 1;
    const [tail] = line.slice(-1);
    if (
      !butt &&
      first &&
      tail &&
      Math.hypot(first[0] - tail[0], first[1] - tail[1]) > DOT
    ) {
      // Its round ends: half a dot at each.
      add((Math.PI * (w / 2) ** 2 * alpha) / 2, first[0], first[1]);
      add((Math.PI * (w / 2) ** 2 * alpha) / 2, tail[0], tail[1]);
    }
    line.forEach((p, k) => {
      const q = line[k - 1];
      if (q) {
        const seg = Math.hypot(p[0] - q[0], p[1] - q[1]);
        const mid: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        if (!cuts.some((cut) => inside(mid, cut))) {
          add(seg * w * alpha * dashed, mid[0], mid[1]);
        }
      }
    });
  }
  return { box, mass, mx, my };
};

/** What a glyph is measured by: where its ink reaches, how much of the square it inks, and where its weight sits. */
export function measure(glyph: Glyph) {
  // A cut hides the ink of the shapes drawn before it: each shape is measured without what a later cut covers.
  const inks = glyph.flatMap((shape, k) =>
    shape.cut
      ? []
      : [
          inkOf(
            shape,
            glyph
              .slice(k + 1)
              .filter((each) => each.cut)
              .flatMap(outline)
          ),
        ]
  );
  const box: Box = [
    Math.min(...inks.map((each) => each.box[0])),
    Math.min(...inks.map((each) => each.box[1])),
    Math.max(...inks.map((each) => each.box[2])),
    Math.max(...inks.map((each) => each.box[3])),
  ];
  const mass = inks.reduce((sum, each) => sum + each.mass, 0);
  const { grid } = SPEC;
  return {
    box,
    centre: [
      inks.reduce((sum, each) => sum + each.mx, 0) / mass,
      inks.reduce((sum, each) => sum + each.my, 0) / mass,
    ] as const,
    coverage: mass / (grid * grid),
  };
}

const onSnap = (v: number) =>
  Math.abs(v / SPEC.snap - Math.round(v / SPEC.snap)) < 1e-6;

/** A stroke's width out of its roles: a dot of another size, a hairline not soft, a width the spec has not. */
const widthProblems = (drawn: Shape[]) => {
  const { hairline, line, subject } = SPEC.widths;
  const found: string[] = [];
  const strokes = drawn.filter((shape) => shape.kind !== "fill");
  for (const shape of strokes) {
    const w = widthOf(shape);
    if (isDots(shape)) {
      if (!SPEC.dots.includes(w)) {
        found.push(`dot ${w}`);
      }
    } else if (w === hairline && shape.ink !== "soft") {
      found.push("hairline not soft");
    } else if (![hairline, line, subject].includes(w)) {
      found.push(`width ${w}`);
    }
  }
  const subjects = strokes.filter(
    (shape) => !isDots(shape) && widthOf(shape) === subject
  );
  return subjects.length > 1 ? [...found, "two subject lines"] : found;
};

/** A corner the spec has not (a pill, half the short side, is one), and a rectangle or a circle off the snap. */
const geometryProblems = (drawn: Shape[]) => {
  const found: string[] = [];
  for (const shape of drawn.filter((each) => each.tag !== "path")) {
    const { attrs } = shape;
    const keys =
      shape.tag === "rect" ? ["x", "y", "width", "height"] : ["cx", "cy", "r"];
    if (!keys.every((key) => onSnap(at(attrs, key)))) {
      found.push(`${shape.tag} off the ${SPEC.snap} grid`);
    }
    if (shape.tag === "rect") {
      const rx = at(attrs, "rx");
      const pill = Math.min(at(attrs, "width"), at(attrs, "height")) / 2;
      if (rx !== 0 && !SPEC.radii.includes(rx) && Math.abs(rx - pill) > DOT) {
        found.push(`radius ${rx}`);
      }
    }
  }
  return found;
};

/** More than one accent: two shapes are one only as a line and its handle (a dot or a body). */
const accentProblems = (drawn: Shape[]) => {
  const accents = drawn.filter((shape) => shape.ink === "accent");
  const handle = accents.some((each) => isDots(each) || each.kind === "fill");
  return accents.length > 2 || (accents.length === 2 && !handle)
    ? [`${accents.length} accents`]
    : [];
};

/** Ink past the margin, a weight out of the set's band (a mark, a plus or a chevron, may be lighter), a figure off the middle. */
const measureProblems = (glyph: Glyph, mark: boolean) => {
  const found: string[] = [];
  const { box, centre, coverage } = measure(glyph);
  const [lo = 0, hi = SPEC.grid] = SPEC.ink;
  if (
    Math.min(box[0], box[1]) < lo - DOT ||
    Math.max(box[2], box[3]) > hi + DOT
  ) {
    found.push(`ink out [${box.map((v) => +v.toFixed(2)).join(" ")}]`);
  }
  const [band = 0, heavy = 1] = SPEC.weight;
  const light = mark ? SPEC.marks.weight : band;
  if (coverage < light || coverage > heavy) {
    found.push(
      `${coverage < light ? "light" : "heavy"} ${coverage.toFixed(3)}`
    );
  }
  const middle = SPEC.grid / 2;
  const [bx, by] = [
    (box[0] + box[2]) / 2 - middle,
    (box[1] + box[3]) / 2 - middle,
  ];
  if (Math.hypot(bx, by) > SPEC.centre.box) {
    found.push(`box off centre (${bx.toFixed(1)}, ${by.toFixed(1)})`);
  }
  const [dx, dy] = [centre[0] - middle, centre[1] - middle];
  if (Math.hypot(dx, dy) > SPEC.centre.weight) {
    found.push(`weight off centre (${dx.toFixed(1)}, ${dy.toFixed(1)})`);
  }
  return found;
};

/** Every rule of the spec a glyph breaks, said in a few words; none when it keeps them all. */
export function problems(glyph: Glyph, name = ""): string[] {
  const drawn = glyph.filter((shape) => !shape.cut);
  return [
    ...widthProblems(drawn),
    ...geometryProblems(drawn),
    ...accentProblems(drawn),
    ...measureProblems(glyph, SPEC.marks.glyphs.includes(name)),
  ];
}
