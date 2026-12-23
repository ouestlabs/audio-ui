import { useEffect, useRef, useState } from "react";
import {
  type FrameReading,
  type LongFrame,
  watchFrames,
  watchLongFrames,
} from "@/components/site/frame-meter";

/** How long a reading lasts, in ms: short enough to follow a gesture, long enough to read. */
const WINDOW_MS = 500;
/** Below this, the page drops frames: the reading turns red. */
const SMOOTH_FPS = 55;
/** How long a long frame stays written, in ms: it is over before it can be read. */
const KEPT_MS = 5000;
/** The most of what made a frame long that fits its line. */
const BY_LENGTH = 28;

/** The reading in four lines: the rate and the longest frame, the work of the heavy ones against what the display leaves them, what that work was, and the last frame that kept the page from answering. */
function written(
  { budget, fps, heavy, longest }: FrameReading,
  long: LongFrame | undefined
) {
  const work = heavy
    ? `work ${(heavy.script + heavy.drawing).toFixed(1)} of ${budget.toFixed(1)} ms
script ${heavy.script.toFixed(1)} · drawing ${heavy.drawing.toFixed(1)}`
    : `work - of ${budget.toFixed(1)} ms
script - · drawing -`;
  const kept = long
    ? `long ${Math.round(long.duration)} ms ${long.by.slice(0, BY_LENGTH)}`
    : "long -";
  return `${fps} fps · ${Math.round(longest)} ms\n${work}\n${kept}`;
}

/**
 * The page's frames over the last half second, in a corner: in development,
 * and in production with `?fps` in the address. Red while they take more than
 * the display leaves them. Its text is one node rewritten in place, in a box
 * laid out apart, so it costs next to nothing of what it measures.
 */
export function FpsIndicator() {
  const [shown, setShown] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setShown(
      import.meta.env.DEV ||
        new URLSearchParams(window.location.search).has("fps")
    );
  }, []);
  useEffect(() => {
    const element = box.current;
    if (!(shown && element)) {
      return;
    }
    const text = element.appendChild(
      element.ownerDocument.createTextNode("- fps")
    );
    let long: (LongFrame & { at: number }) | undefined;
    const stopLong = watchLongFrames((frame) => {
      long = { ...frame, at: performance.now() };
    });
    const stop = watchFrames(WINDOW_MS, (reading) => {
      if (long && performance.now() - long.at > KEPT_MS) {
        long = undefined;
      }
      const { budget, fps, heavy } = reading;
      text.data = written(reading, long);
      element.toggleAttribute(
        "data-slow",
        fps < SMOOTH_FPS ||
          (heavy !== undefined && heavy.script + heavy.drawing > budget)
      );
    });
    return () => {
      stop();
      stopLong();
      text.remove();
    };
  }, [shown]);
  if (!shown) {
    return null;
  }
  return (
    <div
      aria-hidden="true"
      className="cn-popover-content pointer-events-none fixed bottom-2 left-2 z-50 font-mono text-[10px]"
      data-fps-indicator=""
    >
      <div
        className="h-[4lh] w-[40ch] whitespace-pre tabular-nums contain-strict data-slow:text-destructive"
        ref={box}
      />
    </div>
  );
}
