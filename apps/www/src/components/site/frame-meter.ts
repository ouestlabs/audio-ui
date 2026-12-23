/** What the frames of half a second or so took. */
export interface FrameReading {
  /** What a frame may take on this display, in ms: the shortest it was seen to leave between two. */
  budget: number;
  fps: number;
  /** The frame that one in twenty is over: the ms its scripts took, and those its drawing did. None in a browser that does not say when it is idle. */
  heavy?: { drawing: number; script: number };
  /** The longest time between two frames, in ms. */
  longest: number;
}

/** A frame that kept the page from answering for more than 50 ms, and the script that took the most of it. */
export interface LongFrame {
  by: string;
  duration: number;
}

/** An entry of the Long Animation Frames API, which TypeScript has no type for. */
interface LongFrameEntry extends PerformanceEntry {
  scripts: { duration: number; invoker: string; sourceURL: string }[];
}

/** A frame longer than this is a pause, a hidden tab, not a slow frame: the reading starts again. */
const PAUSE_MS = 1000;
/** What starts work before a frame: the hand's events, heard before the page's own listeners. */
const INPUTS = [
  "pointerdown",
  "pointermove",
  "pointerup",
  "click",
  "wheel",
  "scroll",
  "keydown",
  "input",
];

const ascending = (values: readonly number[]) =>
  values.toSorted((a, b) => a - b);
/** The value `share` of the way through `sorted`. */
const at = (sorted: readonly number[], share: number) =>
  sorted[Math.floor(sorted.length * share)] ?? 0;

/**
 * Reads the page's own frames, and reports them every `every` ms. A frame's
 * work is all the thread did from the end of the frame before to the end of
 * its own drawing. Its drawing (style, layout and paint) is what follows its
 * last callback, asked of an empty document inside the page: a browser runs
 * the callbacks of a document before those of the documents it holds. Returns
 * how to stop.
 */
export function watchFrames(
  every: number,
  report: (reading: FrameReading) => void
) {
  const { scheduler } = window as {
    scheduler?: {
      postTask: (run: () => void, options: { priority: string }) => void;
    };
  };
  const measured = "requestIdleCallback" in window && scheduler !== undefined;
  const inner = document.createElement("iframe");
  inner.style.cssText =
    "position:fixed;width:4px;height:4px;border:0;visibility:hidden;contain:strict";
  inner.tabIndex = -1;
  if (measured) {
    document.body.appendChild(inner);
  }
  const last = inner.contentWindow ?? window;

  let frames: { drawing: number; interval: number; work: number }[] = [];
  let budget = Number.POSITIVE_INFINITY;
  let before = performance.now();
  let since = before;
  let interval = 0;
  let work = 0;
  /** Since when the thread works: none while it is idle. */
  let busySince: number | undefined;
  /** When the last callback of the frame was done, until the frame is drawn. */
  let calledAt: number | undefined;

  const say = (now: number) => {
    const intervals = ascending(frames.map((frame) => frame.interval));
    budget = Math.min(budget, at(intervals, 0.5));
    const heavy = at(ascending(frames.map((frame) => frame.work)), 0.95);
    const drawing = frames.find((frame) => frame.work === heavy)?.drawing ?? 0;
    report({
      budget,
      fps: Math.round((frames.length * 1000) / (now - since)),
      heavy: measured ? { drawing, script: heavy - drawing } : undefined,
      longest: intervals.at(-1) ?? 0,
    });
  };
  const rest = () => {
    if (busySince !== undefined) {
      work += performance.now() - busySince;
      busySince = undefined;
    }
  };
  /** Closes the frame: what the thread goes on with is the next one's. */
  const drawn = () => {
    if (calledAt === undefined) {
      return;
    }
    const now = performance.now();
    if (busySince !== undefined) {
      work += now - busySince;
      busySince = now;
    }
    if (interval <= PAUSE_MS) {
      frames.push({ drawing: now - calledAt, interval, work });
    } else {
      frames = [];
      since = now;
    }
    calledAt = undefined;
    work = 0;
    if (now - since >= every && frames.length > 0) {
      say(now);
      frames = [];
      since = now;
    }
  };
  // The next event or frame can come before the task that says the last one was drawn.
  const busy = () => {
    drawn();
    if (measured && busySince === undefined) {
      busySince = performance.now();
      window.requestIdleCallback(rest);
    }
  };
  const begin = (now: number) => {
    busy();
    interval = now - before;
    before = now;
    first = requestAnimationFrame(begin);
  };
  const end = () => {
    calledAt = performance.now();
    scheduler?.postTask(drawn, { priority: "user-blocking" });
    final = last.requestAnimationFrame(end);
  };
  let first = requestAnimationFrame(begin);
  let final = last.requestAnimationFrame(end);
  const listening = { capture: true, passive: true };
  for (const type of INPUTS) {
    window.addEventListener(type, busy, listening);
  }
  return () => {
    for (const type of INPUTS) {
      window.removeEventListener(type, busy, listening);
    }
    cancelAnimationFrame(first);
    last.cancelAnimationFrame(final);
    inner.remove();
  };
}

/** Reports each frame of more than 50 ms, where the browser does. Returns how to stop. */
export function watchLongFrames(report: (frame: LongFrame) => void) {
  const type = "long-animation-frame";
  if (!PerformanceObserver.supportedEntryTypes?.includes(type)) {
    return () => undefined;
  }
  const observer = new PerformanceObserver((list) => {
    for (const { duration, scripts } of list.getEntries() as LongFrameEntry[]) {
      const [script] = scripts.toSorted((a, b) => b.duration - a.duration);
      // A script that loads is invoked by its own address.
      const names = [script?.invoker, script?.sourceURL].map((name) =>
        name?.split("?")[0]?.split("/").at(-1)
      );
      report({
        by: [...new Set(names.filter(Boolean))].join(", "),
        duration,
      });
    }
  });
  observer.observe({ type });
  return () => observer.disconnect();
}
