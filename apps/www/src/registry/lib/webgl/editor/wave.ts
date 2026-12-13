import type Waveform from "gl-waveform";
import type { Options } from "gl-waveform";
import { colormap, halfOf, hue, inked, temperature } from "./colormaps";
import { FILL_OPTIONS } from "./fills";
import type { WaveLook } from "./look";
import { lightness, type Rgba } from "./oklab";
import { groundOf, rgbaOf } from "./page-color";
import { coloured, type StretchesOf } from "./spectral-color";

/** The samples a waveform is drawn from: a channel each, as the decoder gives them. */
export type WaveformChannels = readonly ArrayLike<number>[];

/** A box of a spectrogram: its band in hertz over a stretch of time. */
export interface PaintedBox {
  band: readonly [number, number];
  range: readonly [number, number];
}

/** A piece of the sound an edit leaves: the stretch `from` it is made of, drawn at `to` for `length`, at `gain`. */
export interface PaintedPiece {
  from: readonly [number, number];
  gain: number;
  /** How long it is there. @default as long as it is now */
  length?: number;
  to: number;
}

/** What the wave's painter reads besides the samples: how each stretch is coloured, and the levels as a weighting hears them. The engine's analysis gives both. */
export interface WaveAnalysis {
  /** What each stretch of a sound holds in frequency, measured once: `createSpectralStretches` from `@/lib/engine/analysis`. Left out, the wave takes one colour whatever its look's `color`. */
  stretches?: (
    channels: readonly ArrayLike<number>[],
    rate: number
  ) => StretchesOf;
  /** A channel's levels as `weighting` hears them, a leaf of 256 samples at a time, as `gl-waveform` takes its peaks: `weighedLeaves` from `@/lib/engine/analysis`. Left out, the levels are drawn as they are. */
  weigh?: (
    samples: ArrayLike<number>,
    weighting: "a" | "k",
    rate: number
  ) => Promise<Float32Array>;
}

export interface WaveformGlOptions {
  /** The samples, one array for each channel. */
  channels: WaveformChannels;
  /** The colour of a row's sound, any CSS one, in place of the text's. */
  color?: (row: number) => string | undefined;
  /** An edit being made, drawn in place of the sound it is made of. */
  draft?: WaveformDraft | null;
  /** How long the audio is, in the unit `range` is in. */
  duration: number;
  /** The sample values at the bottom and the top of each row. @default [-1, 1] */
  levels?: readonly [number, number];
  look: WaveLook;
  /** The stretch shown, `[start, end]` in `duration` units. */
  range: readonly [number, number];
  /** The rows of tracks, as `[y, height]`, when they are not channels of one sound. */
  rows?: RowsAt;
}

/** What `gl-waveform` is told for a stretch of `duration`, in samples of a channel `length` long. */
export function sampleRange(
  range: readonly [number, number],
  duration: number,
  length: number
): [number, number] {
  const share = duration > 0 ? length / duration : 0;
  return [range[0] * share, range[1] * share];
}

/** The samples of a leaf of `gl-waveform`'s peaks: from one a pixel, the weighted levels are drawn. The engine's `weighedLeaves` weighs them so. */
export const WEIGHED_LEAF = 256;

/** How much of a weighted wave is its weighted levels at `samplesPerPixel`, 0 to 1: all from a leaf a pixel, none under a quarter of one, between them by octaves. As audio.js's render.js has it. */
export const heardShare = (samplesPerPixel: number) =>
  Math.max(0, Math.min(1, Math.log2(samplesPerPixel / WEIGHED_LEAF) / 2 + 1));

/** The opacities of the weighted levels and of the samples at share `t`: 1 - t² and 1 - (1 - t)², so where both lie the fill thins a sixteenth at most. */
export const heardFades = (t: number) =>
  [1 - (1 - t) ** 2, 1 - t ** 2] as const;

/** The pixels between two channels, which hold no sound. */
export const ROW_GAP = 4;

/** The rows in a canvas so many pixels high. */
export type RowsAt = (height: number) => readonly (readonly [number, number])[];

/** The rows a canvas of `height` px is divided into, one for each of `count` channels, as `[y, height]` in CSS px, apart by a gap and each with `head` px over it: the rounding gives each row the pixel its neighbour does not. */
export function laneRows(height: number, count: number, head = 0) {
  const room = Math.max(0, height - ROW_GAP * (count - 1) - head * count);
  return Array.from({ length: count }, (_, index) => {
    const top = Math.round((room * index) / count);
    return [
      top + ROW_GAP * index + head * (index + 1),
      Math.round((room * (index + 1)) / count) - top,
    ] as const;
  });
}

/** The part of a piece a row `width` px wide shows, on whole device pixels so one meets the next: where it is drawn, and the stretch of the sound drawn there. */
export function pieceShown(
  { from: [start, end], length = end - start, to }: PaintedPiece,
  range: readonly [number, number],
  width: number,
  ratio: number
) {
  const perPixel = (range[1] - range[0]) / (width * ratio);
  const pixelAt = (time: number) =>
    Math.min(
      Math.max(Math.round((time - range[0]) / perPixel), 0),
      Math.round(width * ratio)
    );
  const left = pixelAt(to);
  const right = pixelAt(to + length);
  const timeAt = (pixel: number) =>
    start + ((range[0] + pixel * perPixel - to) * (end - start)) / length;
  return right > left
    ? {
        left: left / ratio,
        range: [timeAt(left), timeAt(right)] as const,
        width: (right - left) / ratio,
      }
    : null;
}

/** A gain of nothing draws nothing: the levels are divided by it. */
const LEAST_GAIN = 1e-4;

/** An edit drawn before the engine made it: the row it is in, or every one, as pieces of the sound. */
export interface WaveformDraft {
  /** Boxes at another level, over the pieces: a spectrogram's alone. */
  boxes?: { gain: number; of: readonly PaintedBox[] } | null;
  pieces: readonly PaintedPiece[];
  row: number | null;
  /** Every row it is in, for an edit through several tracks. */
  rows?: readonly number[];
}

/** Whether an edit being made is drawn in row `index`. */
export const draftIn = (
  draft: WaveformDraft | null | undefined,
  index: number
): draft is WaveformDraft =>
  Boolean(draft) &&
  (draft?.rows ? draft.rows.includes(index) : (draft?.row ?? index) === index);

/** The attributes a theme is switched by, on the canvas or any element around it. */
const THEME_ATTRIBUTES = [
  "class",
  "data-color-scheme",
  "data-mode",
  "data-theme",
];

/**
 * Calls `changed` when the text colour of `element` is no longer the one it
 * had: a canvas keeps what was drawn, so a theme switched on an element
 * around it, or by the system, has to be seen. `style` is read on the page's
 * own elements only: nearer ones may write theirs every frame, as a
 * playhead's position. Returns what stops watching.
 */
export function watchColor(element: Element, changed: () => void) {
  const view = element.ownerDocument.defaultView;
  if (!view) {
    return () => undefined;
  }
  let { color } = view.getComputedStyle(element);
  const check = () => {
    const { color: next } = view.getComputedStyle(element);
    if (next !== color) {
      color = next;
      changed();
    }
  };
  const observer = new view.MutationObserver(check);
  const page = [
    element.ownerDocument.documentElement,
    element.ownerDocument.body,
  ];
  for (
    let node: Element | null = element;
    node !== null;
    node = node.parentElement
  ) {
    observer.observe(node, {
      attributeFilter: page.includes(node as HTMLElement)
        ? [...THEME_ATTRIBUTES, "style"]
        : THEME_ATTRIBUTES,
      attributes: true,
    });
  }
  const system = view.matchMedia?.("(prefers-color-scheme: dark)");
  system?.addEventListener("change", check);
  return () => {
    observer.disconnect();
    system?.removeEventListener("change", check);
  };
}

const known = new Map<string, string>();

/** A colour of the page's as it is where `canvas` is, a custom property's too; `text` with none. */
function inkOf(
  canvas: HTMLCanvasElement,
  color: string | undefined,
  text: string
) {
  if (!color) {
    return text;
  }
  // The text's colour goes with the theme, and what a custom property is with it.
  const key = `${color} ${text}`;
  const there = known.get(key);
  if (there) {
    return there;
  }
  const was = canvas.style.color;
  canvas.style.color = color;
  const ink = getComputedStyle(canvas).color;
  canvas.style.color = was;
  known.set(key, ink);
  return ink;
}

/** Empties a canvas. */
export function wipe(gl: WebGL2RenderingContext | undefined) {
  if (!gl) {
    return;
  }
  const cut = gl.isEnabled(gl.SCISSOR_TEST);
  gl.disable(gl.SCISSOR_TEST);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  if (cut) {
    gl.enable(gl.SCISSOR_TEST);
  }
}

/** A canvas being painted: told what to show, and stopped. */
export interface WaveformPainter {
  destroy: () => void;
  /** Shows another stretch, other levels and an edit being made, drawn on the next frame: the samples are not read again. */
  show: (
    range: readonly [number, number],
    levels: readonly [number, number],
    draft?: WaveformDraft | null
  ) => void;
  /** Draws in another look, on the next frame. */
  wear: (look: WaveLook) => void;
}

/** The colours kept of a map, from its low to its high. */
const TONES = 256;

/** A band under this share of the height is none: drawn, it would be a line along the axis. */
const LEAST_BAND = 0.01;

/** The text's own lightness drawn into 0.5 to 0.8, so a colour at it reads on a light page as on a dark one. */
const lightOf = (ink: Rgba) => Math.max(0.5, Math.min(0.8, lightness(ink)));

/** How clear a channel is in one lane, so where two cross both show. */
const CROSSED = 0.75;

/** The colours of `count` channels in one lane: the page's own, `--waveform-channel-1` and on, where it has one for each, or a hue each evenly round. */
export function channelInks(canvas: Element, count: number, ink: Rgba): Rgba[] {
  const style = getComputedStyle(canvas);
  const own = Array.from({ length: count }, (_, index) =>
    style.getPropertyValue(`--waveform-channel-${index + 1}`).trim()
  );
  return own.map((color, index) => {
    if (!own.every(Boolean)) {
      return hue(index, count, lightOf(ink));
    }
    const [red, green, blue] = rgbaOf(color);
    return [red, green, blue, CROSSED];
  });
}

/** The colours a wave is tinted in over the page: a map's, and the lightness they take. */
export function tonesOf(map: WaveLook["map"], ink: Rgba, ground: Rgba) {
  const L = lightOf(ink);
  const colorOf = () => {
    if (map === "temperature") {
      return (place: number) => temperature(place, L);
    }
    return map === "grey"
      ? halfOf(inked([ink[0], ink[1], ink[2], 1], 17).map(rgbaOf), ground)
      : colormap(map, ground);
  };
  const of = colorOf();
  const tones = Array.from({ length: TONES }, (_, index) =>
    of(index / (TONES - 1))
  );
  return {
    L,
    tone: (place: number) => tones[Math.round(place * (TONES - 1))] ?? ink,
  };
}

/** A colour at a share of its opacity. */
function faded(ink: string | Rgba, opacity: number): Rgba {
  const [red, green, blue, alpha = 1] =
    typeof ink === "string" ? rgbaOf(ink) : ink;
  return [red, green, blue, alpha * opacity];
}

/** A part of the sound and where it is drawn: in samples, and in CSS px of its row. */
export interface Drawn {
  amplitude: readonly [number, number];
  left: number;
  range: readonly [number, number];
  row: readonly [number, number];
  width: number;
}

/** How a part of a sound takes its colours: its look, the tones of its map where it is drawn, and its stretches by what each holds in frequency. */
export interface WaveInks {
  look: WaveLook;
  /** Left out, every stretch takes the one colour. */
  stretches?: StretchesOf;
  tones: () => ReturnType<typeof tonesOf>;
}

/**
 * Draws a part of a channel with `gl-waveform`, into its viewport, in
 * `color`, or stretch by stretch in what each holds in frequency: zoomed out
 * as it is heard when it has a `twin` weighed, zoomed in its samples, one
 * fading into the other. What the waveform draws in its rows, and what a clip
 * draws on a canvas shared by every clip.
 */
export function drawPart(
  [lane, twin]: readonly [Waveform, Waveform | undefined],
  channel: number,
  { amplitude, left, range: [from, to], row, width }: Drawn,
  color: string | Rgba,
  { look, stretches: stretchesOf, tones }: WaveInks
) {
  const perPixel = (to - from) / width;
  // A stretch of no length, as a sound of none shows, has nothing to draw.
  if (!(perPixel > 0)) {
    return;
  }
  // Zoomed out it is as it is heard, zoomed in its samples, one fading into the other.
  const [asHeard, asIs] = heardFades(twin ? heardShare(perPixel) : 0);
  const drawn: [Waveform | undefined, number][] = [
    [lane, asIs],
    [twin, asHeard],
  ];
  const at = (
    start: number,
    end: number,
    ink: string | Rgba = color,
    share = 1
  ) => {
    for (const [wave, opacity] of drawn) {
      if (wave && opacity > 0) {
        wave
          .update({
            amplitude: [amplitude[0] / share, amplitude[1] / share],
            color: opacity < 1 ? faded(ink, opacity) : ink,
            range: [start, end],
            viewport: [
              left + (start - from) / perPixel,
              row[0],
              (end - start) / perPixel,
              row[1],
            ],
          } satisfies Options)
          .render();
      }
    }
  };
  const { color: way } = look;
  if (way === "none" || !stretchesOf) {
    at(from, to);
    return;
  }
  const { L, tone } = tones();
  for (const stretch of stretchesOf(channel, from, to, perPixel)) {
    // Silent, it has no colour of its own.
    const inks: [string | Rgba, number][] = stretch.measure
      ? coloured(way, stretch.measure, tone, L)
      : [[color, 1]];
    for (const [ink, share] of inks) {
      if (share > LEAST_BAND) {
        at(stretch.from, stretch.to, ink, share);
      }
    }
  }
}

/**
 * Draws a recording's real shape on a canvas with `gl-waveform`: a row for
 * each channel, and in each row, zoomed out, every column of pixels as the
 * exact lowest and highest of its samples, filled as its look says, and
 * zoomed in, the samples joined by a line. In the canvas's text colour, or
 * each stretch in the colour of what it holds in frequency. With its channels
 * in one lane each has a hue of its own; weighted, its levels zoomed out are
 * as they are heard. It draws again
 * when the canvas is resized, the range, the levels or the look change, or the
 * colour does. Where WebGL 2 is missing, or on a server, it draws nothing and
 * the canvas stays empty.
 */
export function attachWaveformGl(
  canvas: HTMLCanvasElement,
  options: WaveformGlOptions,
  analysis: WaveAnalysis = {}
): WaveformPainter {
  if (typeof ResizeObserver === "undefined") {
    return {
      destroy: () => undefined,
      show: () => undefined,
      wear: () => undefined,
    };
  }
  let gone = false;
  let lanes: Waveform[] = [];
  /** Each lane's levels as they are heard, once they are weighed. */
  let heard: Waveform[] = [];
  let weighed = "none";
  let observer: ResizeObserver | undefined;
  let unwatch: (() => void) | undefined;
  let frame = 0;
  const { channels, duration, rows: rowsAt } = options;
  // A track shorter than another ends before it.
  const length = Math.max(0, ...channels.map((each) => each.length));
  let { draft = null, levels = [-1, 1], look, range } = options;
  const rate = duration > 0 ? length / duration : 44_100;
  const stretchesOf = analysis.stretches?.(channels, rate);
  let palette: { key: string; tones: ReturnType<typeof tonesOf> } | null = null;
  // Made again as the map or the page's colours change.
  const paletteOf = (color: string) => {
    const ground = groundOf(canvas);
    const key = `${look.map} ${color} ${ground}`;
    if (palette?.key !== key) {
      palette = {
        key,
        tones: tonesOf(look.map, rgbaOf(color), rgbaOf(ground)),
      };
    }
    return palette.tones;
  };

  /** How a part takes its colours, as the look is now. */
  const inksNow = (): WaveInks => ({
    look,
    stretches: stretchesOf,
    tones: () => paletteOf(getComputedStyle(canvas).color),
  });

  /** Draws a channel in its row: all of it, or the pieces an edit being made leaves of it. */
  const drawLane = (
    lane: Waveform,
    index: number,
    row: readonly [number, number],
    color: string | Rgba,
    [width, ratio]: readonly [number, number]
  ) => {
    if (!draftIn(draft, index)) {
      const whole = sampleRange(range, duration, length);
      drawPart(
        [lane, heard[index]],
        index,
        { amplitude: levels, left: 0, range: whole, row, width },
        color,
        inksNow()
      );
      return;
    }
    for (const piece of draft.pieces) {
      const shown = pieceShown(piece, range, width, ratio);
      if (shown) {
        const gain = Math.max(piece.gain, LEAST_GAIN);
        drawPart(
          [lane, heard[index]],
          index,
          {
            amplitude: [levels[0] / gain, levels[1] / gain],
            left: shown.left,
            range: sampleRange(shown.range, duration, length),
            row,
            width: shown.width,
          },
          color,
          inksNow()
        );
      }
    }
  };

  const draw = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!(width && height && lanes.length)) {
      return;
    }
    const ratio = window.devicePixelRatio || 1;
    const size: [number, number] = [
      Math.round(width * ratio),
      Math.round(height * ratio),
    ];
    if (canvas.width !== size[0] || canvas.height !== size[1]) {
      canvas.width = size[0];
      canvas.height = size[1];
    }
    // Tracks, which have names over their rows, keep a row each.
    const merged = look.lanes === "one" && !rowsAt && lanes.length > 1;
    const rows =
      rowsAt?.(height) ?? laneRows(height, merged ? 1 : lanes.length);
    const text = getComputedStyle(canvas).color;
    if (rowsAt) {
      // Their rows move, and may leave room under them.
      wipe(lanes[0]?.gl);
    }
    const inks = merged ? channelInks(canvas, lanes.length, rgbaOf(text)) : [];
    lanes.forEach((lane, index) => {
      const row = rows[merged ? 0 : index] ?? [0, height];
      if (row[0] >= height || row[0] + row[1] <= 0) {
        return;
      }
      const color = inks[index] ?? inkOf(canvas, options.color?.(index), text);
      const drawnAs = {
        ...FILL_OPTIONS[look.fill],
        pixelRatio: ratio,
        viewport: [0, row[0], width, row[1]],
      } satisfies Options;
      heard[index]?.update(drawnAs);
      lane.update(drawnAs);
      if (!(merged && index > 0)) {
        lane.clear();
      }
      drawLane(lane, index, row, color, [width, ratio]);
    });
  };

  const unheard = () => {
    for (const twin of heard) {
      twin.destroy();
    }
    heard = [];
  };
  /** Weighs the levels as the look has them. What was heard stays drawn until the new comes. */
  const weigh = async () => {
    const { weighting } = look;
    const { weigh: weighOf } = analysis;
    if (!lanes.length || weighting === weighed) {
      return;
    }
    weighed = weighting;
    if (weighting === "none" || !weighOf) {
      unheard();
      return;
    }
    const [leaves, { default: Lane }] = await Promise.all([
      Promise.all(channels.map((each) => weighOf(each, weighting, rate))),
      import("gl-waveform"),
    ]);
    const [first] = lanes;
    if (first && weighed === weighting) {
      unheard();
      heard = leaves.map((each) => new Lane(first.gl).peaks(each));
      draw();
    }
  };

  /** Each channel's lane, `made` those made so far, each other one in a task of its own: a lane reads every sample of its channel as it is made, which takes a while in a long sound. Null, the lanes let go, once the painter is gone. */
  const lanesOf = async (
    Lane: typeof Waveform,
    made: readonly Waveform[]
  ): Promise<readonly Waveform[] | null> => {
    if (gone) {
      for (const lane of made) {
        lane.destroy();
      }
      return null;
    }
    const [first] = made;
    if (!first || made.length >= channels.length) {
      return made;
    }
    await new Promise((resolve) => setTimeout(resolve));
    const next = gone
      ? made
      : [...made, new Lane(first.gl, { data: channels[made.length] ?? [] })];
    return lanesOf(Lane, next);
  };

  import("gl-waveform")
    .then(async ({ default: Lane }) => {
      if (gone) {
        return;
      }
      // One context for every row: a page has only so many. The rows are drawn once each has its lane.
      const made = await lanesOf(Lane, [
        new Lane(canvas, { data: channels[0] ?? [] }),
      ]);
      if (!made || gone) {
        for (const lane of made ?? []) {
          lane.destroy();
        }
        return;
      }
      lanes = [...made];
      observer = new ResizeObserver(draw);
      observer.observe(canvas);
      unwatch = watchColor(canvas, draw);
      draw();
      return weigh();
    })
    .catch(() => undefined);

  return {
    destroy: () => {
      gone = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      unwatch?.();
      unheard();
      for (const lane of lanes) {
        lane.destroy();
      }
      lanes = [];
    },
    show: (nextRange, nextLevels, nextDraft = null) => {
      draft = nextDraft;
      range = nextRange;
      levels = nextLevels;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    },
    wear: (next) => {
      look = next;
      weigh().catch(() => undefined);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    },
  };
}
