import type Spectrogram from "gl-spectrogram";
import type { Options } from "gl-spectrogram";
import { inked, paint } from "./colormaps";
import {
  bandOf,
  frequencyAt,
  shareOfFrequency,
  type WaveformFrequencyScale,
} from "./frequencies";
import type { SpectrogramLook } from "./look";
import { groundOf, rgbaOf } from "./page-color";
import {
  draftIn,
  laneRows,
  type PaintedBox,
  pieceShown,
  type RowsAt,
  sampleRange,
  type WaveformChannels,
  type WaveformDraft,
  watchColor,
  wipe,
} from "./wave";

export interface SpectrogramGlOptions {
  channels: WaveformChannels;
  draft?: WaveformDraft | null;
  /** How long the audio is, in the unit `range` is in. */
  duration: number;
  /** The shares of the frequency axis shown, `[low, high]`, 0 at its floor and 1 at half the sample rate. */
  frequencies: readonly [number, number];
  look: SpectrogramLook;
  range: readonly [number, number];
  /** The rows of tracks, as `[y, height]`, when they are not channels of one sound. */
  rows?: RowsAt;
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
  wear: (look: SpectrogramLook) => void;
}

/** The colours of a look in `ink` over `background`: a colormap's stops, or grey, the ink's ramp over the ground, bent by the gamma. */
function coloursOf(look: SpectrogramLook, ink: string, background: string) {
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
  const { channels, duration, rows: rowsAt, scale } = options;
  const length = Math.max(0, ...channels.map((each) => each.length));
  const sampleRate = duration > 0 ? length / duration : 44_100;
  const top = sampleRate / 2;
  let { draft = null, frequencies, look, range } = options;
  /** What the lanes' colours were made from. */
  let dressed = "";

  /** Gives the lanes the look's colours over the page as it is, when they change: each makes a ramp of 256 anew from them, longer than it takes to draw. */
  const dress = () => {
    const ink = getComputedStyle(canvas).color;
    const ground = groundOf(canvas);
    const next = `${look.map} ${look.gamma} ${ink} ${ground}`;
    if (next === dressed) {
      return;
    }
    dressed = next;
    const colours = coloursOf(look, ink, ground);
    for (const lane of lanes) {
      lane.update(colours satisfies Options);
    }
  };

  /** Draws the box of a draft again at its gain, on whole device pixels of its row. */
  const drawBox = (
    lane: Spectrogram,
    box: PaintedBox,
    gain: number,
    [, y, width, rowHeight]: [number, number, number, number],
    ratio: number
  ) => {
    const [start, end] = range;
    const [low, high] = frequencies;
    const place = (share: number, size: number) =>
      Math.round(Math.min(Math.max(share, 0), 1) * size * ratio) / ratio;
    const [left, right] = box.range.map((time) =>
      place((time - start) / (end - start), width)
    ) as [number, number];
    const [bottom, above] = box.band.map((hz) =>
      place((high - shareOfFrequency(scale, hz, top)) / (high - low), rowHeight)
    ) as [number, number];
    if (!(right > left && bottom > above)) {
      return false;
    }
    const timeAt = (x: number) => start + (x / width) * (end - start);
    const hzAt = (depth: number) =>
      frequencyAt(scale, high - (depth / rowHeight) * (high - low), top);
    lane
      .update({
        band: [hzAt(bottom), hzAt(above)],
        gain: Math.max(gain, LEAST_GAIN),
        range: sampleRange([timeAt(left), timeAt(right)], duration, length),
        // The frames of the whole row: the box alone may take others.
        size: lane.size,
        viewport: [left, y + above, right - left, bottom - above],
      } satisfies Options)
      .clear()
      .render();
    return lane.pending;
  };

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
    const { gain, of: boxes } = shown.boxes ?? { gain: 1, of: [] };
    for (const box of boxes) {
      pending =
        drawBox(lane, box, gain, [0, y, width, rowHeight], ratio) || pending;
    }
    return pending;
  };

  /** Draws a track or a channel in its row. Returns whether it is to be drawn again. */
  const drawLane = (
    lane: Spectrogram,
    index: number,
    row: [number, number, number, number],
    ratio: number
  ) => {
    if (draftIn(draft, index)) {
      return drawPieces(lane, draft, row, ratio);
    }
    lane.render();
    return lane.pending;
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
    const rows = rowsAt?.(height) ?? laneRows(height, lanes.length);
    if (rowsAt) {
      wipe(lanes[0]?.gl);
    }
    dress();
    const worn = {
      band: bandOf(frequencies, scale, top),
      depth: look.depth,
      method: look.method,
      size: look.size,
      gain: 1,
      pixelRatio: ratio,
      range: sampleRange(range, duration, length),
      scale,
    } satisfies Options;
    let pending = false;
    for (const [index, lane] of lanes.entries()) {
      const [y, rowHeight] = rows[index] ?? [0, height];
      if (y < height && y + rowHeight > 0) {
        const row: [number, number, number, number] = [0, y, width, rowHeight];
        lane.update({ ...worn, viewport: row } satisfies Options).clear();
        pending = drawLane(lane, index, row, ratio) || pending;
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
      const height = canvas.clientHeight;
      const rows = rowsAt?.(height) ?? laneRows(height, lanes.length);
      const [, rowHeight] = rows[row] ?? [0, 0];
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
