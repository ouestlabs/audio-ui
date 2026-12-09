/** The stretch of the audio shown, and the arithmetic that moves it. */

export type WaveformWindow = readonly [number, number];

/** `start` and `length` held inside `[0, duration]`: a window pushed past an end stops against it, at its own length. */
export function windowAt(
  start: number,
  length: number,
  duration: number
): WaveformWindow {
  const span = Math.min(Math.max(length, 0), duration);
  const from = Math.min(Math.max(start, 0), duration - span);
  return [from, from + span];
}

/** The window an app or a gesture asks for, kept inside the audio; the whole of it when it asks for nothing usable. */
export function shownWindow(
  range: WaveformWindow | null,
  duration: number
): WaveformWindow {
  if (!range) {
    return [0, duration];
  }
  const length = range[1] - range[0];
  return Number.isFinite(length) && length > 0 && Number.isFinite(range[0])
    ? windowAt(range[0], length, duration)
    : [0, duration];
}

/** A window as ui-sdk's viewport holds it, over a surface `width` px wide where zoom 1 shows the whole audio. */
export function viewportOf(
  [start, end]: WaveformWindow,
  duration: number,
  width: number
) {
  const zoom = end > start ? duration / (end - start) : 1;
  return {
    x: duration > 0 ? -(start / duration) * width * zoom : 0,
    y: 0,
    zoom,
  };
}

/** The window a viewport shows. */
export function windowOf(
  { x, zoom }: { x: number; zoom: number },
  duration: number,
  width: number
): WaveformWindow {
  const scale = width * zoom;
  return scale > 0
    ? windowAt((-x / scale) * duration, duration / zoom, duration)
    : [0, duration];
}

/** The window moved the least that shows `value`: unchanged when it already does, and a page on from it when `value` ran past its end. */
export function revealed(
  [start, end]: WaveformWindow,
  value: number,
  duration: number
): WaveformWindow {
  if (value >= start && value <= end) {
    return [start, end];
  }
  const length = end - start;
  return windowAt(value < start ? value : value - length, length, duration);
}
