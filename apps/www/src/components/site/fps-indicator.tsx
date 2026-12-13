import { useEffect, useRef, useState } from "react";
import { badgeVariants } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/** How long a reading lasts, in ms: short enough to follow a gesture, long enough to read. */
const WINDOW_MS = 500;
/** Below this, the page drops frames: the reading turns red. */
const SMOOTH_FPS = 55;
/** A frame longer than this is a pause, a hidden tab, not a slow frame: the reading starts again. */
const PAUSE_MS = 1000;

/**
 * The page's frame rate and its longest frame over the last half second, in
 * a corner: in development, and in production with `?fps` in the address.
 * Its text is one node rewritten in place, in a box laid out apart, so it
 * costs the frames it counts nothing.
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
    let frames = 0;
    let worst = 0;
    let last = performance.now();
    let since = last;
    let frame = 0;
    const tick = (now: number) => {
      if (now - last > PAUSE_MS) {
        frames = 0;
        worst = 0;
        since = now;
      } else {
        frames += 1;
        worst = Math.max(worst, now - last);
      }
      last = now;
      if (now - since >= WINDOW_MS) {
        const fps = Math.round((frames * 1000) / (now - since));
        text.data = `${fps} fps · ${Math.round(worst)} ms`;
        element.toggleAttribute("data-slow", fps < SMOOTH_FPS);
        frames = 0;
        worst = 0;
        since = now;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      text.remove();
    };
  }, [shown]);
  if (!shown) {
    return null;
  }
  return (
    <div
      aria-hidden="true"
      className={cn(
        badgeVariants({ variant: "outline" }),
        "pointer-events-none fixed bottom-2 left-2 z-50 h-5 w-32 justify-start bg-popover px-2 font-mono text-popover-foreground tabular-nums shadow-xs contain-strict data-slow:text-destructive"
      )}
      data-fps-indicator=""
      ref={box}
    />
  );
}
