import type Spectrogram from "gl-spectrogram";
import type { Options } from "gl-spectrogram";
import { bandOf, type WaveformFrequencyScale } from "./frequencies";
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
  range: readonly [number, number];
  scale: WaveformFrequencyScale;
}

/** A spectrogram being painted: told what to show, and stopped. */
export interface SpectrogramPainter {
  destroy: () => void;
  show: (
    range: readonly [number, number],
    frequencies: readonly [number, number],
    draft?: WaveformDraft | null
  ) => void;
}

const CLEAR = /^(transparent|rgba\(0, 0, 0, 0\))$/;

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

/** A gain of nothing draws nothing. */
const LEAST_GAIN = 1e-4;

/**
 * Draws each row's spectrogram with `gl-spectrogram`, computed on the GPU for
 * what the view shows: its silence the ground under it, its loudest the
 * canvas's text colour. An edit being made is drawn as its pieces, each where
 * it goes, at its gain. Where WebGL 2 is missing, it draws nothing.
 */
export function attachSpectrogramGl(
  canvas: HTMLCanvasElement,
  options: SpectrogramGlOptions
): SpectrogramPainter {
  if (typeof ResizeObserver === "undefined") {
    return { destroy: () => undefined, show: () => undefined };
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
  let { draft = null, frequencies, range } = options;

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
    const colours = {
      background: groundOf(canvas),
      color: getComputedStyle(canvas).color,
    };
    const band = bandOf(frequencies, scale, top);
    let pending = false;
    for (const [index, lane] of lanes.entries()) {
      const [y, rowHeight] = rows[index] ?? [0, height];
      const row: [number, number, number, number] = [0, y, width, rowHeight];
      lane
        .update({
          ...colours,
          band,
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
    show: (nextRange, nextFrequencies, nextDraft = null) => {
      draft = nextDraft;
      range = nextRange;
      frequencies = nextFrequencies;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    },
  };
}
