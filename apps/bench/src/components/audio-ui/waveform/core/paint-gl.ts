import type Waveform from "gl-waveform";
import type { Options } from "gl-waveform";

/** The samples a waveform is drawn from: a channel each, as the decoder gives them. */
export type WaveformChannels = readonly ArrayLike<number>[];

export interface WaveformGlOptions {
  /** The samples, one array for each channel. */
  channels: WaveformChannels;
  /** How long the audio is, in the unit `range` is in. */
  duration: number;
  /** The stretch shown, `[start, end]` in `duration` units. */
  range: readonly [number, number];
  /** How far the RMS band shows inside the extremes; `false` hides it. @default true */
  rms?: boolean;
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

/** The rows a canvas of `height` px is divided into, one for each of `count` channels, as `[y, height]` in CSS px: the rounding gives each row the pixel its neighbour does not. */
export function laneRows(height: number, count: number) {
  return Array.from({ length: count }, (_, index) => {
    const top = Math.round((height * index) / count);
    return [top, Math.round((height * (index + 1)) / count) - top] as const;
  });
}

/**
 * Draws a recording's real shape on a canvas with `gl-waveform`: a row for
 * each channel, and in each row, zoomed out, every column of pixels as the
 * exact lowest and highest of its samples with their RMS inside, and zoomed
 * in, the samples joined by a line. In the canvas's text colour. It draws
 * again when the canvas is resized. Returns what stops it. Where WebGL 2 is
 * missing, or on a server, it draws nothing and the canvas stays empty.
 */
export function attachWaveformGl(
  canvas: HTMLCanvasElement,
  options: WaveformGlOptions
): () => void {
  if (typeof ResizeObserver === "undefined") {
    return () => undefined;
  }
  let gone = false;
  let lanes: Waveform[] = [];
  let observer: ResizeObserver | undefined;
  const { channels, duration, range, rms = true } = options;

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
    const rows = laneRows(height, lanes.length);
    const { color } = getComputedStyle(canvas);
    lanes.forEach((lane, index) => {
      const [top, rowHeight] = rows[index] ?? [0, height];
      const length = channels[index]?.length ?? 0;
      lane
        .update({
          color,
          pixelRatio: ratio,
          range: sampleRange(range, duration, length),
          rms,
          viewport: [0, top, width, rowHeight],
        } satisfies Options)
        .clear()
        .render();
    });
  };

  import("gl-waveform")
    .then(({ default: Lane }) => {
      if (gone) {
        return;
      }
      // One context for every row: a page has only so many.
      const first = new Lane(canvas, { data: channels[0] ?? [] });
      lanes = [first];
      for (let index = 1; index < channels.length; index += 1) {
        lanes.push(new Lane(first.gl, { data: channels[index] ?? [] }));
      }
      observer = new ResizeObserver(draw);
      observer.observe(canvas);
      draw();
    })
    .catch(() => undefined);

  return () => {
    gone = true;
    observer?.disconnect();
    for (const lane of lanes) {
      lane.destroy();
    }
    lanes = [];
  };
}
