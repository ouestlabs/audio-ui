// From audiojs/audio (logo/logo.js, MIT, see LICENSE.md), used here with audio.js's agreement. Changes: written in TypeScript, the imports
// are the npm packages the site bundles (window-function, periodic-function), and nothing touches the document until a logo is made.
// The audio logo, drawn: a signal through a window, filled with a gradient rectangle bent to the waveform, printed.
// One sine cycle through a Hann window is the logo itself: sin x (1 + cos x), i.e. sin x + ½ sin 2x.
import * as periodic from "periodic-function";
import * as windows from "window-function";

/** A window as the collection has it: a function of its position and its length. */
type WindowFunction = (index: number, length: number) => number;
const windowFunctions = windows as unknown as Record<string, WindowFunction>;

// Every window of the collection but its helpers, rectangular first
const SKIP = [
  "generate",
  "apply",
  "enbw",
  "scallopLoss",
  "cola",
  "rectangular",
];
export const WINDOWS: string[] = [
  "rectangular",
  ...Object.keys(windows).filter((name) => !SKIP.includes(name)),
];

/** A signal in turns. */
export type Signal = (turns: number) => number;

// Signals in turns, each shifted to cross zero falling at mid-period, as sine does
export const SIGNALS: Record<string, Signal> = {
  sine: (t) => periodic.sine(t),
  triangle: (t) => periodic.triangle(t - 0.25),
  square: (t) => periodic.square(t),
  sawtooth: (t) => periodic.sawtooth(t),
  clausen: (t) => periodic.clausen(t),
  noise: (t) => periodic.noise(t),
};

// Ways to print the tone: smooth or dithered, per dot, or engraved, in lines, bars and marks
export const DITHERS = [
  "smooth",
  "bayer2",
  "bayer4",
  "bayer8",
  "blue",
  "white",
  "floyd",
  "atkinson",
];
export const SCREENS = [
  "halftone",
  "lines",
  "spikes",
  "bars",
  "contours",
  "traces",
  "mesh",
  "guilloche",
  "stipple",
];
const MODES = [...DITHERS, ...SCREENS];
const TONE = MODES.length; // internal pass: raw tone, one texel per cell, read back for error diffusion

const LABELS: Record<string, string> = {
  bartlettHann: "Bartlett–Hann",
  blackmanHarris: "Blackman–Harris",
  blackmanNuttall: "Blackman–Nuttall",
  confinedGaussian: "Confined Gaussian",
  dpss: "DPSS",
  exactBlackman: "Exact Blackman",
  hannPoisson: "Hann–Poisson",
  kaiserBesselDerived: "Kaiser–Bessel",
  rifeVincent: "Rife–Vincent",
  bayer2: "Bayer 2×2",
  bayer4: "Bayer 4×4",
  bayer8: "Bayer 8×8",
  blue: "Blue noise",
  white: "White noise",
  floyd: "Floyd–Steinberg",
  guilloche: "Guilloché",
};
export const label = (name: string) =>
  LABELS[name] ??
  name
    .replace(/[A-Z]/g, (c) => ` ${c.toLowerCase()}`)
    .replace(/^./, (c) => c.toUpperCase());

// The logo's lobes stand .94 of the window's half-width, so the window's peak stands HEIGHT
const HEIGHT = 0.94 / ((3 * Math.sqrt(3)) / 8);
const SPAN = 1.2;
const SAMPLES = 2048; // the waveform texture covers x in ±SPAN, the window -1…1
const M = 256; // samples per window
const PROFILE = 256; // samples per gradient
const MORPH = 600; // ms from one choice to the next, unless set otherwise
const AXIS = 4.5 / 96; // the zero axis's width, a share of the window's: the logo's own baseline stroke

/** An error diffusion kernel as dx, dy, weight; dy runs down the page. */
type Kernel = readonly (readonly [number, number, number])[];
const KERNELS: Record<string, Kernel> = {
  floyd: [
    [1, 0, 7 / 16],
    [-1, 1, 3 / 16],
    [0, 1, 5 / 16],
    [1, 1, 1 / 16],
  ],
  // Atkinson passes on 6/8 of the error and drops the rest: highlights and shadows stay clean
  atkinson: [
    [1, 0, 1 / 8],
    [2, 0, 1 / 8],
    [-1, 1, 1 / 8],
    [0, 1, 1 / 8],
    [1, 1, 1 / 8],
    [0, 2, 1 / 8],
  ],
};

const VERT = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`;

const FRAG = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
${MODES.map((m, i) => `#define ${m.toUpperCase()} ${i}`).join("\n")}
#define TONE ${TONE}

uniform vec2 uCentre;   // where the axis crosses the middle of the window, device px
uniform float uScale;   // device px per unit
uniform float uCell;    // dot, device px
uniform float uGrid;    // fragments per cell: uCell on screen, 1 when writing one texel per cell
uniform float uPitch;   // line and screen period, a mark and its gap, device px
uniform float uWidth;   // a mark: dot, nib or line width, device px
uniform float uDuty;    // the share of a period a mark fills at full tone
uniform float uLines;   // lines across a lobe, for the engravings that follow it
uniform float uAxis;    // the zero axis across the window: its width, device px
uniform float uFaint;   // and how much of the figure's ink it takes, 0 for none
uniform float uSpan;    // uWave covers x in -uSpan…uSpan
uniform int uMode;
uniform bool uClear;    // no ground: the figure alone, its paper as opacity, over whatever lies beneath
uniform vec3 uGround, uFigure;
uniform sampler2D uWave, uProfile, uNoise, uDots;
out vec4 o;

const float PI = 3.14159265;

// The waveform, any: signed height, sampled by the page
float wave(float x) { return abs(x) < uSpan ? textureLod(uWave, vec2(.5 + .5 * x / uSpan, .5), 0.).r : 0.; }
float slope(float x) {
  float d = 2. * uSpan / float(textureSize(uWave, 0).x);
  return (wave(x + d) - wave(x - d)) / (2. * d);
}
// The gradient, paper 1 at the axis (t = 0) to ink 0 at the edge (t = 1)
float profile(float t) {
  float n = float(textureSize(uProfile, 0).x);
  return textureLod(uProfile, vec2((t * (n - 1.) + .5) / n, .5), 0.).r;
}

// The morph read backwards: a point under the waveform maps to the gradient rectangle's height t, 0 at the axis and
// 1 at the waveform's edge. Alongside: how much of an aa-wide cell the waveform covers, and how far inside its
// outline the point lies, device px
vec3 morph(vec2 p, float aa) {
  float h = wave(p.x), y = p.y * sign(h), top = abs(h), s = slope(p.x), lean = sqrt(1. + s * s);
  float cover = clamp(y / aa + .5, 0., 1.) + clamp((top - y) / (aa * lean) + .5, 0., 1.) - 1.;
  float edge = top > 1e-6 ? min(y, (top - y) / lean) * uScale : -1e3;
  return vec3(clamp(y / max(top, 1e-6), 0., 1.), max(cover, 0.), edge);
}
float tone(vec3 m) { return m.y * profile(m.x); }

// Ordered dither matrix of side 2^n by bit interleaving (Bayer 1973)
float bayer(uvec2 c, uint n) {
  uint v = 0u;
  for (uint i = 0u; i < n; i++) {
    uint x = c.x >> i & 1u, y = c.y >> i & 1u;
    v = v << 2 | (x ^ y) << 1 | x;
  }
  return (float(v) + .5) / float(1u << 2u * n);
}

// pcg2d (Jarzynski & Olano 2020)
float white(uvec2 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * 1664525u; v.y += v.x * 1664525u;
  v ^= v >> 16u;
  v.x += v.y * 1664525u; v.y += v.x * 1664525u;
  v ^= v >> 16u;
  return float(v.x >> 8) / 16777216.;
}

// Cosine spot on a 45° screen
float halftone(vec2 f) {
  vec2 k = f * (PI * 1.41421356 / uPitch);
  return .5 - .5 * cos(k.x) * cos(k.y);
}

// A line screen: 0 on each whole u, where a line is centred, 1 midway between
float tri(float u) { return abs(2. * fract(u + .5) - 1.); }

// Paper where the tone clears the threshold, antialiased across the threshold's edge
float screen(float v, float threshold) {
  float d = v - threshold, a = clamp(d / max(fwidth(d), 1e-4) + .5, 0., 1.);
  return v <= 0. ? 0. : v >= 1. ? 1. : a;
}

// A line of width w device px through each whole u, whatever the spacing
float rule(float u, float w) {
  float d = abs(u - round(u)) / max(length(vec2(dFdx(u), dFdy(u))), 1e-6);
  return clamp(w / 2. - d + .5, 0., 1.);
}

// Pen stippling: one nib-sized dot per cell, jittered, each inked if its blue-noise rank is under the tone at its
// centre. Denser where lighter, and even at every density.
float stipple(vec2 f) {
  float s = uPitch, r = uWidth / 2.;
  ivec2 base = ivec2(floor(f / s));
  float paper = 0.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    uvec2 k = uvec2(base + ivec2(i, j) + 4096);
    vec2 centre = (vec2(base + ivec2(i, j)) + .5 + .7 * (vec2(white(k), white(k + 7919u)) - .5)) * s;
    float d = length(f - centre);
    if (d > r + 1.) continue;
    if (texelFetch(uNoise, ivec2(k % 64u), 0).r < tone(morph((centre - uCentre) / uScale, 1. / uScale)))
      paper = max(paper, clamp(r - d + .5, 0., 1.));
  }
  return paper;
}

// Bars, the waveform's usual display: each the waveform's height at its centre, a mark wide and a gap apart,
// standing on the axis and filled with the gradient
float bars(vec2 c) {
  float at = round(c.x / uPitch) * uPitch, h = wave(at / uScale), y = c.y / uScale * sign(h), top = abs(h), aa = 1. / uScale;
  float across = clamp(uWidth / 2. - abs(c.x - at) + .5, 0., 1.);
  float along = clamp(y / aa + .5, 0., 1.) + clamp((top - y) / aa + .5, 0., 1.) - 1.;
  return across * max(along, 0.) * profile(clamp(y / max(top, 1e-6), 0., 1.));
}

void main() {
  vec2 cell = floor(gl_FragCoord.xy / uGrid), c = gl_FragCoord.xy - uCentre;
  vec3 m = morph(((cell + .5) * uCell - uCentre) / uScale, uCell / uScale);
  float v = tone(m), mark = uDuty * v;
  // The gradient rectangle's rows bend with the waveform; its columns stand upright. Swelling with the tone up to a
  // mark wide, or one mark wide throughout; inside the outline, and the outline itself.
  float rows = screen(mark, tri(m.x * uLines)), columns = screen(mark, tri(c.x / uPitch));
  float row = rule(m.x * uLines, uWidth), column = rule(c.x / uPitch, uWidth);
  float inside = clamp(m.z + .5, 0., 1.), outline = clamp(uWidth / 2. - abs(m.z) + .5, 0., 1.);
  float wobble = .5 * sin(2. * PI * c.x / (6. * uPitch));
  float braid = max(screen(mark, tri(m.x * uLines + wobble)), screen(mark, tri(m.x * uLines - wobble)));
  uvec2 u = uvec2(cell);
  float paper = v;
  switch (uMode) {
    case BAYER2: paper = step(bayer(u, 1u), v); break;
    case BAYER4: paper = step(bayer(u, 2u), v); break;
    case BAYER8: paper = step(bayer(u, 3u), v); break;
    case BLUE: paper = step(texelFetch(uNoise, ivec2(u % 64u), 0).r, v); break;
    case WHITE: paper = step(white(u), v); break;
    case FLOYD: case ATKINSON: paper = texelFetch(uDots, ivec2(u), 0).r; break;
    case HALFTONE: paper = screen(mark, halftone(gl_FragCoord.xy)); break;
    // Paper lines as wide as the tone: rows of equal amplitude, upright columns, the rectangle's rows bent
    case LINES: paper = screen(mark, tri(c.y / uPitch)); break;
    case SPIKES: paper = columns; break;
    case BARS: paper = bars(c); break;
    case CONTOURS: paper = rows; break;
    // The bent rows at one width: the waveform traced at every level down to the axis
    case TRACES: paper = max(inside * row, outline); break;
    // The bent grid itself: its rows, columns and outline, all one width
    case MESH: paper = max(inside * max(row, column), outline); break;
    // Two families of the bent rows, waving against each other as on a banknote
    case GUILLOCHE: paper = braid; break;
    case STIPPLE: paper = stipple(gl_FragCoord.xy); break;
  }
  // the axis the wave stands on, faint, whatever the wave is: silence too
  if (uFaint > 0. && uMode != TONE) paper = max(paper, uFaint * clamp(uAxis / 2. - abs(c.y) + .5, 0., 1.) * clamp(uScale - abs(c.x) + .5, 0., 1.));
  o = uMode == TONE ? vec4(v, 0, 0, 1) : uClear ? vec4(uFigure * paper, paper) : vec4(mix(uGround, uFigure, paper), 1);
}`;

// A window as M samples across -1…1 with peak 1: flat top's cosine sum peaks at 4.64 as the collection documents it
const shapes = new Map<string, number[]>();
function shape(name: string): number[] {
  const held = shapes.get(name);
  if (held) {
    return held;
  }
  const w = Array.from(windows.generate(windowFunctions[name], M));
  const peak = w.reduce((most, v) => Math.max(most, Math.abs(v)), 0) || 1;
  const made = w.map((v) => v / peak);
  shapes.set(name, made);
  return made;
}
function sample(w: readonly number[], x: number): number {
  if (!(x >= -1 && x <= 1)) {
    return 0;
  }
  const p = ((x + 1) / 2) * (M - 1);
  const i = Math.min(M - 2, Math.trunc(p));
  return w[i] + (w[i + 1] - w[i]) * (p - i);
}
// A trace, one period sampled evenly from its start, read at t turns between samples, round and round
function around(trace: ArrayLike<number>, t: number): number {
  const u = (t - Math.floor(t)) * trace.length;
  const i = Math.floor(u);
  const k = u - i;
  return trace[i % trace.length] * (1 - k) + trace[(i + 1) % trace.length] * k;
}

// A gradient is half a window, centre to edge, stretched to run paper to ink: Bartlett's is linear, Hann's is
// sine ease-in-out, Gaussian's a softer one. Rectangular has no fall, so it fills flat.
const profiles = new Map<string, Float32Array>();
function profileOf(name: string): Float32Array {
  const held = profiles.get(name);
  if (held) {
    return held;
  }
  const w = shape(name);
  const top = sample(w, 0);
  const end = sample(w, 1);
  const fall = top - end;
  const made = Float32Array.from({ length: PROFILE }, (_, i) =>
    Math.abs(fall) < 1e-6
      ? 1
      : Math.min(1, Math.max(0, (sample(w, i / (PROFILE - 1)) - end) / fall))
  );
  profiles.set(name, made);
  return made;
}

// Pickers' drawings: a window as its outline filled, a signal as one period traced, a gradient as its ramp
const path = (f: (x: number) => number, from: number, to: number) =>
  Array.from(
    { length: 25 },
    (_, i) =>
      `${i ? "L" : "M"}${i} ${(6 - 5 * f(from + ((to - from) * i) / 24)).toFixed(2)}`
  ).join("");
export const drawing = {
  window: (name: string) =>
    `<svg class="icon" viewBox="0 0 24 12" aria-hidden="true"><path d="${path((x) => 2 * sample(shape(name), x) - 1, -1, 1)}V11H0Z" fill="currentColor"/></svg>`,
  signal: (name: string) =>
    `<svg class="icon" viewBox="0 0 24 12" aria-hidden="true"><path d="${path(SIGNALS[name], 0, 1)}" fill="none" stroke="currentColor" stroke-width="1.25"/></svg>`,
  gradient: (name: string) => {
    const p = profileOf(name);
    const stops = Array.from(
      { length: 9 },
      (_, i) =>
        `color-mix(in srgb, currentColor ${(100 * p[Math.round((i / 8) * (PROFILE - 1))]).toFixed(0)}%, transparent)`
    );
    return `<span class="icon swatch" style="background: linear-gradient(to right, ${stops})"></span>`;
  },
};

/** What a morph is drawing: each choice, and how much of it. */
type Mix = [string, number][];

// What's drawn morphs to a new choice over `span` ms, from wherever the last change had got to; in none, it changes at once
function morpher(first: string) {
  let from: Mix = [[first, 1]];
  let to = first;
  let since = Number.NEGATIVE_INFINITY;
  let span = MORPH;
  const mix = (now: number): Mix => {
    const k = span > 0 ? Math.min(1, Math.max(0, now - since) / span) : 1;
    const e = k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2;
    const out = new Map<string, number>([[to, e]]);
    for (const [key, w] of from) {
      out.set(key, (out.get(key) ?? 0) + w * (1 - e));
    }
    return [...out].filter(([, w]) => w > 1e-4);
  };
  return {
    mix,
    settled: (now: number) => now - since >= span,
    to(key: string, now: number, ms: number) {
      if (key !== to) {
        from = ms > 0 ? mix(now) : [];
        to = key;
        since = now;
        span = ms;
      }
    },
  };
}

// The two canvases they read back and paint with, made when first wanted: a server has no document.
const SHEET = { willReadFrequently: true };
let inkContext: CanvasRenderingContext2D | undefined;
let sheetCanvas: HTMLCanvasElement | undefined;
const ink = () => {
  inkContext ??= document
    .createElement("canvas")
    .getContext("2d", SHEET) as CanvasRenderingContext2D;
  return inkContext;
};
const sheet = () => {
  sheetCanvas ??= document.createElement("canvas");
  return sheetCanvas;
};

/** Channels of a colour, 0…1. */
type Rgb = [number, number, number];

// Any CSS color, the site's oklch tokens included, as sRGB channels 0…1
function rgb(color: string): Rgb {
  const context = ink();
  context.fillStyle = "#000";
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}
// Pixels read back from GL, rows bottom-up, as a PNG in one color with the red channel as opacity
// kept off the GPU, so what is put on it reads back at once, never waiting for what the GPU has queued
function png(rgba: Uint8Array, w: number, h: number, [r, g, b]: Rgb): string {
  const canvas = sheet();
  Object.assign(canvas, { height: h, width: w });
  const context = canvas.getContext("2d", SHEET) as CanvasRenderingContext2D;
  const image = context.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const from = ((h - 1 - y) * w + x) * 4;
      const to = (y * w + x) * 4;
      image.data.set([r * 255, g * 255, b * 255, rgba[from]], to);
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL("image/png");
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a += 0x6d_2b_79_f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

// Blue-noise threshold map by void-and-cluster (Ulichney 1993), seeded so every load matches; made once per page
let blue: Float32Array | undefined;
function blueNoise(n = 64, sigma = 1.5): Float32Array {
  if (blue) {
    return blue;
  }
  const N = n * n;
  const R = 6;
  const kern: number[] = [];
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      kern.push(dx, dy, Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma)));
    }
  }
  let on: Uint8Array<ArrayBufferLike> = new Uint8Array(N);
  let energy: Float64Array<ArrayBufferLike> = new Float64Array(N);
  const set = (i: number, bit: number) => {
    on[i] = bit;
    const x = i % n;
    const y = (i - x) / n;
    const sign = bit ? 1 : -1;
    for (let k = 0; k < kern.length; k += 3) {
      energy[((y + kern[k + 1] + n) % n) * n + ((x + kern[k] + n) % n)] +=
        sign * kern[k + 2];
    }
  };
  const extreme = (bit: number, sign: number) => {
    let best = -1;
    let e = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < N; i++) {
      if (on[i] === bit && sign * energy[i] > e) {
        e = sign * energy[i];
        best = i;
      }
    }
    return best;
  };
  const cluster = () => extreme(1, 1);
  const vacancy = () => extreme(0, -1);

  const rand = mulberry32(1);
  const ones = Math.round(N / 10);
  const rank = new Float32Array(N);
  for (let k = 0; k < ones; ) {
    const i = Math.trunc(rand() * N);
    if (!on[i]) {
      set(i, 1);
      k++;
    }
  }
  // Move the tightest cluster into the largest void until nothing moves
  for (;;) {
    const c = cluster();
    set(c, 0);
    const v = vacancy();
    set(v, 1);
    if (v === c) {
      break;
    }
  }
  const seed = [on.slice(), energy.slice()] as const;
  for (let k = ones; k > 0; ) {
    const c = cluster();
    set(c, 0);
    k -= 1;
    rank[c] = k;
  }
  [on, energy] = seed;
  for (let k = ones; k < N; k++) {
    const v = vacancy();
    set(v, 1);
    rank[v] = k;
  }
  blue = rank.map((r) => (r + 0.5) / N);
  return blue;
}

// Serpentine error diffusion over the cell grid. rgba rows run bottom-up, as readPixels returns them;
// cells with no tone lie outside the shape and neither take nor pass on error.
function diffuse(rgba: Uint8Array, w: number, h: number, kernel: Kernel) {
  const e = new Float32Array(w * h);
  const out = new Uint8Array(w * h);
  for (let i = 0; i < e.length; i++) {
    e[i] = rgba[i * 4] / 255;
  }
  for (let row = 0; row < h; row++) {
    const y = h - 1 - row;
    const dir = row & 1 ? -1 : 1;
    for (let k = 0; k < w; k++) {
      const x = dir > 0 ? k : w - 1 - k;
      const i = y * w + x;
      if (!rgba[i * 4]) {
        continue;
      }
      const q = e[i] > 0.5 ? 1 : 0;
      const err = e[i] - q;
      out[i] = q * 255;
      for (const [dx, dy, wt] of kernel) {
        const nx = x + dx * dir;
        const ny = y - dy;
        if (nx >= 0 && nx < w && ny >= 0) {
          e[ny * w + nx] += err * wt;
        }
      }
    }
  }
  return out;
}

/** What the logo draws: a signal (a name of SIGNALS, or a trace) through a window, with a gradient, printed. */
export interface LogoState {
  amplitude: number;
  axis: number;
  cycles: number;
  figure: string;
  gap: number;
  gradient: string;
  ground: string;
  morph: number;
  phase: number;
  print: string;
  signal: string | ArrayLike<number>;
  size: number;
  window: string;
}

/** What `logo` returns: change what is drawn, draw a frame, and read the drawing back. */
export interface LogoView {
  /** The waveform as last rendered, in one colour: a favicon. */
  favicon: (color: string, size?: number) => string;
  /** A print mode as a mask. */
  icon: (mode: string, width?: number, height?: number) => string;
  /** Draws a frame and tells whether a morph is still under way. */
  render: (now?: number) => boolean;
  /** Device px per unit. */
  scale: () => number;
  set: (changes: Partial<LogoState>, now?: number) => void;
  readonly state: LogoState;
}

/** How a frame is printed, in device px. */
interface PrintOptions {
  axis?: number;
  centre: [number, number];
  dot: number;
  faint?: number;
  figure: Rgb;
  gap: number;
  ground: Rgb;
  height: number;
  lines: number;
  pixels?: boolean;
  scale: number;
  width: number;
}

/**
 * Draws the logo into a canvas, sized to it. Returns null without WebGL 2.
 * set({ signal, window, gradient, print, cycles, phase, amplitude, size, gap, ground, figure, morph, axis }, now) changes
 * what's drawn: signal, window and gradient morph over `morph` ms (MORPH by default; 0, at once) from now, on render's clock; phase
 * is in turns; size, a mark's, and gap, between marks, in CSS px; colors any CSS color. A signal is a name of SIGNALS
 * or a trace: one period sampled evenly from its start, falling through zero at mid-period as SIGNALS do, which turns
 * and repeats as they do; read afresh each render, so an array refilled in place changes with no morph. axis, 0…1, is
 * how much of the figure's ink the zero axis takes, across the window, at least a pixel thick, wave or none: 0, none,
 * by default; half, it is faint.
 * render(now) draws a frame and tells whether a morph is still under way.
 * clear draws the figure alone over the page, no ground. fit 'width' spans the window across the canvas, which must be
 * tall enough for the wave; by default the whole wave fits, window and height.
 */
export function logo(
  canvas: HTMLCanvasElement,
  {
    onresize,
    clear = false,
    fit = "all",
  }: { clear?: boolean; fit?: string; onresize?: () => void } = {}
): LogoView | null {
  const context = canvas.getContext("webgl2", {
    alpha: clear,
    antialias: false,
  });
  if (!context) {
    return null;
  }
  // Named again, so the functions below read it as made.
  const gl: WebGL2RenderingContext = context;
  const state: LogoState = {
    amplitude: 1,
    axis: 0,
    cycles: 1,
    figure: "#fff",
    gap: 6,
    gradient: "bartlett",
    ground: "#000",
    morph: MORPH,
    phase: 0,
    print: "smooth",
    signal: "sine",
    size: 2,
    window: "hann",
  };
  // the last trace given, which a morph away from it still draws
  let trace: ArrayLike<number> = [];
  const key = () =>
    `${typeof state.signal === "string" ? state.signal : "trace"} ${state.window}`;
  const wave = morpher(key());
  const fill = morpher(state.gradient);

  const prog = program(gl);
  const U: Record<string, WebGLUniformLocation | null> = {};
  gl.useProgram(prog);
  const uniforms = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < uniforms; i++) {
    const active = gl.getActiveUniform(prog, i);
    if (active) {
      U[active.name] = gl.getUniformLocation(prog, active.name);
    }
  }
  gl.uniform1i(U.uNoise, 0);
  gl.uniform1i(U.uDots, 1);
  gl.uniform1i(U.uWave, 3);
  gl.uniform1i(U.uProfile, 4);
  gl.uniform1f(U.uSpan, SPAN);
  // the blue-noise map, for the two prints that read it (blue, stipple), made the first time one prints: void-and-cluster
  // over 64 × 64 held up a phone's first paint a tenth of a second or more, for a mark printed smooth
  texture(gl, 0);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.R32F,
    1,
    1,
    0,
    gl.RED,
    gl.FLOAT,
    new Float32Array(1)
  );
  let noisy = false;
  texture(gl, 1);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const [toneFbo] = target(gl, 2);
  const [outFbo] = target(gl, 5);
  texture(gl, 3, gl.LINEAR);
  texture(gl, 4, gl.LINEAR);

  const xs = Float32Array.from(
    { length: SAMPLES },
    (_, i) => SPAN * ((2 * (i + 0.5)) / SAMPLES - 1)
  );
  const heights = new Float32Array(SAMPLES);
  const profile = new Float32Array(PROFILE);
  const upload = (unit: number, data: Float32Array) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.R16F,
      data.length,
      1,
      0,
      gl.RED,
      gl.FLOAT,
      data
    );
  };
  const pass = (w: number, h: number, grid: number, mode: number) => {
    gl.viewport(0, 0, w, h);
    gl.uniform1f(U.uGrid, grid);
    gl.uniform1i(U.uMode, mode);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  // Prints the uploaded waveform and gradient in a mode, onto the canvas or, for pixels, into memory.
  // dot is a mark's size and gap the space between marks, device px; lines, how many cross a lobe.
  function print(
    mode: string,
    {
      width: W,
      height: H,
      dot,
      gap,
      scale: unit,
      centre,
      lines,
      ground,
      figure,
      axis = 0,
      faint = 0,
      pixels = false,
    }: PrintOptions
  ): Uint8Array | undefined {
    const kernel = KERNELS[mode];
    const cell = mode === "smooth" || SCREENS.includes(mode) ? 1 : dot;
    if (!noisy && (mode === "blue" || mode === "stipple")) {
      noisy = true;
      gl.activeTexture(gl.TEXTURE0);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.R32F,
        64,
        64,
        0,
        gl.RED,
        gl.FLOAT,
        blueNoise()
      );
    }
    gl.uniform3fv(U.uGround, ground);
    gl.uniform3fv(U.uFigure, figure);
    gl.uniform2f(U.uCentre, centre[0], centre[1]);
    gl.uniform1f(U.uScale, unit);
    gl.uniform1f(U.uCell, cell);
    gl.uniform1f(U.uPitch, dot + gap);
    gl.uniform1f(U.uWidth, dot);
    gl.uniform1f(U.uDuty, dot / (dot + gap));
    gl.uniform1f(U.uLines, lines);
    gl.uniform1f(U.uAxis, axis);
    gl.uniform1f(U.uFaint, faint);
    gl.uniform1i(U.uClear, clear && !pixels ? 1 : 0);
    if (kernel) {
      const w = Math.ceil(W / cell);
      const h = Math.ceil(H / cell);
      const rgba = new Uint8Array(w * h * 4);
      size(gl, 2, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, toneFbo);
      pass(w, h, 1, TONE);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.R8,
        w,
        h,
        0,
        gl.RED,
        gl.UNSIGNED_BYTE,
        diffuse(rgba, w, h, kernel)
      );
    }
    if (pixels) {
      size(gl, 5, W, H);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, pixels ? outFbo : null);
    pass(W, H, cell, MODES.indexOf(mode));
    if (!pixels) {
      return;
    }
    const rgba = new Uint8Array(W * H * 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return rgba;
  }

  // Device px per unit
  const scale = () =>
    fit === "width"
      ? canvas.width / 2
      : Math.min(canvas.width / 2.5, canvas.height / (2.1 * HEIGHT));

  function set(changes: Partial<LogoState>, now = performance.now()) {
    Object.assign(state, changes);
    if (typeof state.signal !== "string") {
      trace = state.signal;
    }
    wave.to(key(), now, state.morph);
    fill.to(state.gradient, now, state.morph);
  }

  function render(now = performance.now()) {
    const turn = state.phase;
    const n = state.cycles;
    heights.fill(0);
    for (const [name, weight] of wave.mix(now)) {
      const [signalName, windowName] = name.split(" ");
      const f: Signal = SIGNALS[signalName] ?? ((t) => around(trace, t));
      const w = shape(windowName);
      const a = HEIGHT * weight * state.amplitude;
      for (let i = 0; i < SAMPLES; i++) {
        const x = xs[i];
        if (x >= -1 && x <= 1) {
          heights[i] += a * sample(w, x) * f((n * x) / 2 + 0.5 - turn);
        }
      }
    }
    profile.fill(0);
    for (const [name, weight] of fill.mix(now)) {
      const p = profileOf(name);
      for (let i = 0; i < PROFILE; i++) {
        profile[i] += weight * p[i];
      }
    }
    upload(3, heights);
    upload(4, profile);
    const { width: W, height: H, clientWidth } = canvas;
    if (W && H && clientWidth) {
      const s = scale();
      const px = W / clientWidth;
      const dot = Math.max(1, Math.round(state.size * px));
      const gap = state.gap * px; // CSS px to canvas px
      print(state.print, {
        axis: Math.max(px, AXIS * 2 * s),
        centre: [W / 2, H / 2],
        dot,
        faint: state.axis,
        figure: rgb(state.figure),
        gap,
        ground: rgb(state.ground),
        height: H,
        lines: Math.max(2, Math.round((HEIGHT * s) / (dot + gap))),
        scale: s,
        width: W,
      });
    }
    return !(wave.settled(now) && fill.settled(now));
  }

  // A print mode as a mask: the gradient rectangle itself, unbent, printed that way. Uploads its own waveform;
  // the next render puts the logo's back.
  function icon(mode: string, width = 48, height = 24) {
    upload(
      3,
      xs.map((x) => (Math.abs(x) < 1 ? 1 : 0))
    );
    upload(4, profileOf("bartlett"));
    return png(
      print(mode, {
        centre: [width / 2, 0],
        dot: 2,
        figure: [1, 1, 1],
        gap: 4,
        ground: [0, 0, 0],
        height,
        lines: height / 6,
        pixels: true,
        scale: width / 2,
        width,
      }) as Uint8Array,
      width,
      height,
      [1, 1, 1]
    );
  }

  // The waveform as last rendered, in one color: a favicon. Flat, whatever the gradient: a tab shows it at 16 px,
  // too few for a fall from paper to ink. Fit to the window's peak, not the wave's, so a crest turning through
  // the middle stays whole and the icon keeps its size, with a pixel spare for the antialiased edge. Drawn on the
  // sheet, not printed by the shader: pixels read back from the GPU wait for all it has queued, the page's own
  // drawing too, which behind a window-wide waveform held the page 50 to 100 ms, a few times a second as it turned.
  function favicon(color: string, size = 64) {
    const unit = (size / 2 - 1) / Math.max(1, HEIGHT * state.amplitude);
    const mid = size / 2;
    const axis = Math.max(2, AXIS * 2 * unit);
    const paper = sheet();
    Object.assign(paper, { height: size, width: size });
    const context = paper.getContext("2d", SHEET) as CanvasRenderingContext2D;
    context.fillStyle = color;
    // the axis, faint, under the wave, which stands on it in full
    context.globalAlpha = Math.min(1, Math.max(0, state.axis));
    context.fillRect(mid - unit, mid - axis / 2, 2 * unit, axis);
    context.globalAlpha = 1;
    context.beginPath();
    context.moveTo(mid - unit, mid);
    for (let i = 0; i < SAMPLES; i++) {
      if (xs[i] >= -1 && xs[i] <= 1) {
        context.lineTo(mid + xs[i] * unit, mid - heights[i] * unit);
      }
    }
    context.lineTo(mid + unit, mid);
    context.fill();
    return paper.toDataURL("image/png");
  }

  const resize = new ResizeObserver(([e]) => {
    const box = e.devicePixelContentBoxSize?.[0];
    canvas.width = box
      ? box.inlineSize
      : Math.round(e.contentRect.width * devicePixelRatio);
    canvas.height = box
      ? box.blockSize
      : Math.round(e.contentRect.height * devicePixelRatio);
    onresize?.();
  });
  try {
    resize.observe(canvas, { box: "device-pixel-content-box" });
  } catch {
    resize.observe(canvas);
  }

  return { favicon, icon, render, scale, set, state };
}

function program(gl: WebGL2RenderingContext): WebGLProgram {
  const p = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ] as const) {
    const s = gl.createShader(type) as WebGLShader;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(s) ?? "The shader did not compile");
    }
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p) ?? "The program did not link");
  }
  return p;
}

function texture(
  gl: WebGL2RenderingContext,
  unit: number,
  filter: number = gl.NEAREST
): WebGLTexture {
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

// A framebuffer drawing into an RGBA texture held on its own unit, never sampled while drawn into
function target(
  gl: WebGL2RenderingContext,
  unit: number
): [WebGLFramebuffer, WebGLTexture] {
  const fbo = gl.createFramebuffer();
  const t = texture(gl, unit);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA8,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null
  );
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    t,
    0
  );
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return [fbo, t];
}
function size(gl: WebGL2RenderingContext, unit: number, w: number, h: number) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA8,
    w,
    h,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null
  );
}
