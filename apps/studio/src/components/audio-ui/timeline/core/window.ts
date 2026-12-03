/** The stretch of the timeline the viewport shows, and the arithmetic that moves it: pure. */

/** A stretch of the timeline, in its units. */
export type TimelineWindow = readonly [number, number];

/** How the viewport is scrolled and zoomed, as last laid out. */
export interface WindowMetrics {
  /** Where value 0 sits in the scrolled content, in px: past a column of headers, for instance. */
  origin: number;
  scrollStart: number;
  /** Visible width, in px. */
  width: number;
  /** px per unit as drawn: the zoom, or what fitting the width gives. */
  zoom: number;
}

/** `start` and `length` held inside `[0, duration]`: a window pushed past an end stops against it, at its own length. */
export function windowAt(
  start: number,
  length: number,
  duration: number
): TimelineWindow {
  const span = Math.min(Math.max(length, 0), duration);
  const from = Math.min(Math.max(start, 0), duration - span);
  return [from, from + span];
}

/** The stretch the viewport shows, in units: the whole timeline until it is laid out. */
export function visibleRange(
  metrics: WindowMetrics,
  duration: number
): TimelineWindow {
  if (!(metrics.zoom > 0 && metrics.width > 0)) {
    return [0, duration];
  }
  const start = Math.min(
    duration,
    Math.max(0, metrics.scrollStart / metrics.zoom)
  );
  const span = Math.max(0, metrics.width - metrics.origin) / metrics.zoom;
  return [start, Math.min(duration, start + span)];
}

/** The zoom, in px per unit, at which the lanes the viewport shows hold `length` units. */
export const zoomFor = (metrics: WindowMetrics, length: number) =>
  Math.max(1, metrics.width - metrics.origin) / length;
