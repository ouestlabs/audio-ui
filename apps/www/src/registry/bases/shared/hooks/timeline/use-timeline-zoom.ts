import {
  type RefObject,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createSource, type Source } from "@/registry/primitives/primitive";

/** The width of the track headers before any is drawn, in px. */
const LEAD_PX = 160;

/** The width of the track headers, which the lanes start after. */
function leadWidth(viewport: HTMLElement) {
  return (
    viewport.querySelector<HTMLElement>('[data-slot="timeline-track-header"]')
      ?.offsetWidth ?? LEAD_PX
  );
}

/** A stretch of the timeline, in seconds. */
type Window = readonly [number, number];

export interface UseTimelineZoomOptions {
  /** The arrangement's length, in seconds: fitted, the view shows all of it. */
  duration: number;
  /** The zoom it starts at, in px per second: one kept from before, say. With none, it fits. */
  initialZoom?: number;
  /** The closest the view zooms, in px per second. @default 240 */
  maxZoom?: number;
  /** The `TimelineViewport` the timeline scrolls in: the fit is the room beside its track headers. */
  viewportRef: RefObject<HTMLDivElement | null>;
}

/**
 * The zoom of an arrangement's timeline, in px per second. It fits the
 * viewport's width beside the track headers until it is zoomed, and never goes
 * wider than that. The timeline holds the zoom, which moves on every frame of
 * a pinch: this follows it as a live source, never a state, so a zoom renders
 * only what reads it. Give it the ref of the `TimelineViewport`, spread
 * `timeline` on `Timeline`, and read `zoom` when it is needed, or follow it
 * with `useTimelineZoomValue`. `zoomAround` keeps a time where it is on screen
 * (the + and - keys), `zoomTo` fits a stretch of time (Z), and `zoomBack`
 * steps back through the windows they left (X): each shows a window through
 * `Timeline`'s `reveal`. `rescale` keeps the view on the same bars when the
 * tempo changes by `ratio`.
 */
export function useTimelineZoom({
  duration,
  initialZoom,
  maxZoom = 240,
  viewportRef,
}: UseTimelineZoomOptions) {
  const [fit, setFit] = useState(0);
  // The fit as last measured, for what reads the zoom outside a render.
  const fitted = useRef(0);
  // The zoom the timeline drew last, or null while it fits.
  const [zoomed] = useState(() =>
    createSource<number | null>(initialZoom ?? null)
  );
  // The zoom as drawn: the one set, never less than the fit.
  const [zoom] = useState<Source<number>>(() => ({
    getSnapshot: () =>
      Math.max(zoomed.getSnapshot() ?? fitted.current, fitted.current) || 8,
    subscribe: zoomed.subscribe,
  }));
  useLayoutEffect(() => {
    const element = viewportRef.current;
    if (!element) {
      return;
    }
    // The header column is narrower in a narrow panel: fit what is left beside it.
    const measure = () => {
      const next = Math.max(
        0,
        (element.clientWidth - leadWidth(element)) / duration
      );
      if (next === fitted.current) {
        return;
      }
      fitted.current = next;
      setFit(next);
      // What follows the zoom drawn reads it again.
      zoomed.set(zoomed.getSnapshot());
    };
    measure();
    // Measured again on the next frame, outside the layout pass that resized it.
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    observer.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [duration, viewportRef, zoomed]);

  // The window the timeline shows, as it reports it: the whole arrangement until it moves.
  const shown = useRef<Window | null>(null);
  const shownNow = useCallback(
    (): Window => shown.current ?? [0, duration],
    [duration]
  );
  // The window asked of the timeline: each command asks a new one.
  const [reveal, setReveal] = useState<Window | undefined>();
  // The windows Z and the + and - keys left behind: X goes back through them.
  const history = useRef<Window[]>([]);
  /** Shows the window from `start` of `length` seconds, kept for `zoomBack`. */
  const show = useCallback(
    (start: number, length: number) => {
      history.current.push(shownNow());
      setReveal([start, start + length]);
    },
    [shownNow]
  );
  /** Zooms by `factor` around the time `at`, which stays where it is on screen; out of view, around the middle of the view. */
  const zoomAround = useCallback(
    (at: number, factor: number) => {
      const [from, to] = shownNow();
      const element = viewportRef.current;
      const lanes = element ? element.clientWidth - leadWidth(element) : 0;
      // No closer than the closest zoom, which the timeline would hold anyway.
      const length = Math.max((to - from) / factor, lanes / maxZoom);
      const inView = at >= from && at <= to;
      const share = inView ? (at - from) / (to - from) : 0.5;
      const around = inView ? at : (from + to) / 2;
      show(around - share * length, length);
    },
    [maxZoom, show, shownNow, viewportRef]
  );
  /** Fits the stretch from `start` to `end` seconds in the view. */
  const zoomTo = useCallback(
    (start: number, end: number) => {
      if (end > start) {
        show(start, end - start);
      }
    },
    [show]
  );
  const zoomBack = useCallback(() => {
    const previous = history.current.pop();
    if (previous) {
      setReveal([previous[0], previous[1]]);
    }
  }, []);
  /** Sets the zoom as a share of the fitted view, around the middle of the view: 1 or less shows everything. */
  const setRatio = useCallback(
    (ratio: number) => {
      const [from, to] = shownNow();
      const length = duration / Math.max(ratio, 1);
      setReveal([(from + to) / 2 - length / 2, (from + to) / 2 + length / 2]);
    },
    [duration, shownNow]
  );
  /** Keeps the same bars shown when the tempo changes the length of a bar by `ratio`. */
  const rescale = useCallback(
    (ratio: number) => {
      const [from, to] = shownNow();
      setReveal([from * ratio, to * ratio]);
    },
    [shownNow]
  );
  // What `Timeline` takes: the zoom it starts at, never less than the fit, and the window asked of it.
  const timeline = useMemo(
    () => ({
      defaultZoom: initialZoom,
      maxZoom,
      minZoom: fit || undefined,
      onRangeChange: (next: Window) => {
        shown.current = next;
      },
      onZoomChange: (next: number | null) => zoomed.set(next),
      reveal,
    }),
    [fit, initialZoom, maxZoom, reveal, zoomed]
  );
  return useMemo(
    () => ({
      /** The zoom that shows the whole arrangement, in px per second. */
      fit,
      /** The largest share of the fitted view the zoom reaches. */
      maxRatio: fit > 0 ? maxZoom / fit : 1,
      rescale,
      setRatio,
      timeline,
      /** The zoom drawn, in px per second, live: read `getSnapshot()` when it is needed. */
      zoom,
      zoomAround,
      zoomBack,
      zoomTo,
    }),
    [
      fit,
      maxZoom,
      rescale,
      setRatio,
      timeline,
      zoom,
      zoomAround,
      zoomBack,
      zoomTo,
    ]
  );
}

/** What `useTimelineZoom` returns. */
export type TimelineZoom = ReturnType<typeof useTimelineZoom>;

/**
 * What `select` makes of the zoom drawn, for a component that shows it:
 * rendered again only when that changes, such as the share of the fitted view
 * a field shows or the spacing of a ruler's numbers. `select` returns a
 * number, a string or a boolean, compared as it is.
 */
export function useTimelineZoomValue<Value>(
  view: TimelineZoom,
  select: (zoom: number) => Value
) {
  const { zoom } = view;
  const read = () => select(zoom.getSnapshot());
  return useSyncExternalStore(zoom.subscribe, read, read);
}
