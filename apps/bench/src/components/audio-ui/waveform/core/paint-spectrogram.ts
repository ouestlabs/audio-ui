import type Spectrogram from "gl-spectrogram";
import type { Options } from "gl-spectrogram";
import { inked, paint } from "./colormaps";
import {
  bandOf,
  shareOfFrequency,
  type WaveformFrequencyScale,
} from "./frequencies";
import type { WaveformSpectrogramLook } from "./look";
import type { Rgba } from "./oklab";
import {
  laneRows,
  pieceShown,
  sampleRange,
  type WaveformChannels,
  type WaveformDraft,
  watchColor,
} from "./paint-gl";

export interface SpectrogramGlOptions {
  channels: WaveformChannels;
  draft?: WaveformDraft | null;
  /** How long the audio is, in the unit `range` is in. */
  duration: number;
  /** The shares of the frequency axis shown, `[low, high]`, 0 at its floor and 1 at half the sample rate. */
  frequencies: readonly [number, number];
  /** The pixels left over each row, for a name. @default 0 */
  head?: number;
  look: WaveformSpectrogramLook;
  range: readonly [number, number];
  scale: WaveformFrequencyScale;
}

/** A spectrogram being painted: told what to show, and stopped. */
export interface SpectrogramPainter {
  destroy: () => void;
  /** The loudness drawn at `time` and `hz` in row `row`, in dB; `null` off the picture, before it is drawn, or while an edit is drawn. */
  read: (time: number, hz: number, row: number) => number | null;
  show: (
    range: readonly [number, number],
    frequencies: readonly [number, number],
    draft?: WaveformDraft | null
  ) => void;
  wear: (look: WaveformSpectrogramLook) => void;
}

const CLEAR = /^(transparent|rgba\(0, 0, 0, 0\))$/;

/** A CSS colour as red, green, blue and alpha from 0 to 1, as the browser paints it. */
function rgbaOf(color: string): Rgba {
  const pixel = document.createElement("canvas").getContext("2d", {
    willReadFrequently: true,
  });
  if (!pixel) {
    return [1, 1, 1, 1];
  }
  pixel.fillStyle = color;
  pixel.fillRect(0, 0, 1, 1);
  const [red = 255, green = 255, blue = 255, alpha = 255] = pixel.getImageData(
    0,
    0,
    1,
    1
  ).data;
  return [red / 255, green / 255, blue / 255, alpha / 255];
}

/** The colours of a look over `canvas`: a colormap's stops, or grey, the text colour's ramp over the ground, bent by the gamma. */
function coloursOf(canvas: HTMLCanvasElement, look: WaveformSpectrogramLook) {
  const background = groundOf(canvas);
  const ink = getComputedStyle(canvas).color;
  const stops = paint(look.map, look.gamma);
  if (stops) {
    return { background, color: stops };
  }
  // Even, grey is gl-spectrogram's own ramp of one colour; bent, it is 17 stops of the ink, as audio.js's.
  return {
    background,
    color: look.gamma === 1 ? ink : inked(rgbaOf(ink), 17, look.gamma),
  };
}

/** The colour under the canvas: the first one of it, or of what is around it, that is painted. */
function groundOf(element: Element) {
  const view = element.ownerDocument.defaultView;
  for (
    let node: Element | null = element;
    node && view;
    node = node.parentElement
  ) {
    const { backgroundColor } = view.getComputedStyle(node);
    if (!CLEAR.test(backgroundColor)) {
      return backgroundColor;
    }
  }
  return "white";
}

/** How far from the pointer a reading looks for the loudest, in CSS px up and down. */
const READ_REACH = 4;

/** The quietest a cell holds: gl-spectrogram's floor. */
const FLOOR_DB = -150;

/** A gain of nothing draws nothing. */
const LEAST_GAIN = 1e-4;

/**
 * Draws each row's spectrogram with `gl-spectrogram`, computed on the GPU for
 * what the view shows, in its look: grey from the ground under it to the
 * canvas's text colour, or a colormap. An edit being made is drawn as its pieces, each where
 * it goes, at its gain. Where WebGL 2 is missing, it draws nothing.
 */
export function attachSpectrogramGl(
  canvas: HTMLCanvasElement,
  options: SpectrogramGlOptions
): SpectrogramPainter {
  if (typeof ResizeObserver === "undefined") {
    return {
      destroy: () => undefined,
      read: () => null,
      show: () => undefined,
      wear: () => undefined,
    };
  }
  let gone = false;
  let lanes: Spectrogram[] = [];
  let observer: ResizeObserver | undefined;
  let unwatch: (() => void) | undefined;
  let frame = 0;
  const { channels, duration, head = 0, scale } = options;
  const length = Math.max(0, ...channels.map((each) => each.length));
  const sampleRate = duration > 0 ? length / duration : 44_100;
  const top = sampleRate / 2;
  let { draft = null, frequencies, look, range } = options;

  const drawPieces = (
    lane: Spectrogram,
    shown: WaveformDraft,
    [, y, width, rowHeight]: [number, number, number, number],
    ratio: number
  ) => {
    let pending = false;
    for (const piece of shown.pieces) {
      const part = pieceShown(piece, range, width, ratio);
      if (part) {
        lane
          .update({
            gain: Math.max(piece.gain, LEAST_GAIN),
            range: sampleRange(part.range, duration, length),
            viewport: [part.left, y, part.width, rowHeight],
          })
          .render();
        pending ||= lane.pending;
      }
    }
    return pending;
  };

  const draw = () => {
    cancelAnimationFrame(frame);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!(width && height && lanes.length)) {
      return;
    }
    const ratio = window.devicePixelRatio || 1;
    const size = [Math.round(width * ratio), Math.round(height * ratio)];
    if (canvas.width !== size[0] || canvas.height !== size[1]) {
      [canvas.width, canvas.height] = size as [number, number];
    }
    const rows = laneRows(height, lanes.length, head);
    const colours = coloursOf(canvas, look);
    const band = bandOf(frequencies, scale, top);
    let pending = false;
    for (const [index, lane] of lanes.entries()) {
      const [y, rowHeight] = rows[index] ?? [0, height];
      const row: [number, number, number, number] = [0, y, width, rowHeight];
      lane
        .update({
          ...colours,
          band,
          depth: look.depth,
          method: look.method,
          size: look.size,
          gain: 1,
          pixelRatio: ratio,
          range: sampleRange(range, duration, length),
          scale,
          viewport: row,
        } satisfies Options)
        .clear();
      if (draft && (draft.row ?? index) === index) {
        pending = drawPieces(lane, draft, row, ratio) || pending;
      } else {
        lane.render();
        pending ||= lane.pending;
      }
    }
    // Zoomed out, a render leaves columns short of frames: it draws again until they are whole.
    if (pending) {
      frame = requestAnimationFrame(draw);
    }
  };

  import("gl-spectrogram")
    .then(({ default: Lane }) => {
      if (gone) {
        return;
      }
      const first = new Lane(canvas, { data: channels[0] ?? [], sampleRate });
      lanes = [first];
      for (let index = 1; index < channels.length; index += 1) {
        lanes.push(
          new Lane(first.gl, { data: channels[index] ?? [], sampleRate })
        );
      }
      observer = new ResizeObserver(draw);
      observer.observe(canvas);
      unwatch = watchColor(canvas, draw);
      draw();
    })
    .catch(() => undefined);

  return {
    destroy: () => {
      gone = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      unwatch?.();
      for (const lane of lanes) {
        lane.destroy();
      }
      lanes = [];
    },
    read: (time, hz, row) => {
      const lane = lanes[row];
      const width = canvas.clientWidth;
      const [start, end] = range;
      const [low, high] = frequencies;
      if (!lane || draft || !(width && end > start)) {
        return null;
      }
      const [, rowHeight] = laneRows(canvas.clientHeight, lanes.length, head)[
        row
      ] ?? [0, 0];
      const ratio = window.devicePixelRatio || 1;
      const x = ((time - start) / (end - start)) * width;
      const depth = (high - shareOfFrequency(scale, hz, top)) / (high - low);
      // Counted from the bottom, as a column's levels are.
      const at = Math.floor((1 - depth) * rowHeight * ratio);
      const reach = Math.ceil(READ_REACH * ratio);
      // The picture is reassigned, its sound in thin lines: the loudest near the pointer is read, not its one cell.
      // The last render left the lane's viewport on its row: the columns are read there.
      let loudest: number | null = null;
      for (const step of [-1, 0, 1]) {
        const column = lane.pick(x + step);
        for (
          let index = at - reach;
          column && index <= at + reach;
          index += 1
        ) {
          loudest = Math.max(
            loudest ?? FLOOR_DB,
            column.levels[index] ?? FLOOR_DB
          );
        }
      }
      return loudest;
    },
    show: (nextRange, nextFrequencies, nextDraft = null) => {
      draft = nextDraft;
      range = nextRange;
      frequencies = nextFrequencies;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    },
    wear: (next) => {
      look = next;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    },
  };
}
