import { PauseIcon, PlayIcon } from "@audio-ui/icons/react";
import { useCallback, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { formatTime } from "@/engine/format";
import { cn } from "@/registry/lib/utils";
import type { Source } from "@/registry/primitives/primitive";
import { Timeline as TimelinePrimitive } from "@/registry/primitives/timeline/react";

/** The thumb stays inside the bar, as a slider's does: at either end its edge meets the bar's. */
const THUMB_SIZE = "0.875rem";

/** 75 as "1:15", 3725 as "1:02:05". */
function formatClock(seconds: number): string {
  // A clock reads the second it is in: it does not round up to the next.
  return formatTime(Math.max(0, Math.floor(seconds)));
}

/** The position as a clock, written straight into the DOM as the source moves. */
function ScrubberTime({
  className,
  source,
}: {
  className?: string;
  source: Source<number>;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) {
      return;
    }
    // One text node, rewritten in place: replacing the node's children on every update makes the browser recheck every :has() and :empty rule on the page.
    const text = node.appendChild(document.createTextNode(""));
    const paint = () => {
      text.data = formatClock(source.getSnapshot());
    };
    paint();
    const unsubscribe = source.subscribe(paint);
    return () => {
      unsubscribe();
      text.remove();
    };
  }, [source]);
  return (
    <span
      className={cn("min-w-10 tabular-nums", className)}
      data-slot="scrubber-time"
      ref={ref}
    />
  );
}

interface ScrubberProps {
  "aria-label"?: string;
  className?: string;
  /** Length of the track, in seconds. */
  duration: number;
  /** Called when the play button is pressed, with whether playback should now run. */
  onPlayingChange: (playing: boolean) => void;
  /** Called when the bar is pressed, dragged or moved by key, with the new position in seconds. */
  onSeek?: (seconds: number) => void;
  /** Whether it is playing: the button shows pause. */
  playing: boolean;
  /** The playback position in seconds, a live value: the bar and the clock follow it without re-rendering. */
  source: Source<number>;
}

/**
 * Play or pause, the position, a bar to seek on, and the length: the controls
 * under a player or an editor. The bar is a `Timeline` ruler, so a press jumps
 * to the pointer, a drag scrubs (four times finer with Shift), and the arrow
 * keys, Page Up/Down, Home and End move it.
 */
function Scrubber({
  "aria-label": ariaLabel = "Playback position",
  className,
  duration,
  onPlayingChange,
  onSeek,
  playing,
  source,
}: ScrubberProps) {
  const toggle = useCallback(
    () => onPlayingChange(!playing),
    [onPlayingChange, playing]
  );
  return (
    <div
      className={cn("flex w-full min-w-0 items-center gap-3", className)}
      data-slot="scrubber"
      role="group"
    >
      <Button
        aria-label={playing ? "Pause" : "Play"}
        onClick={toggle}
        size="icon"
        variant="outline"
      >
        {playing ? <PauseIcon /> : <PlayIcon />}
      </Button>
      <ScrubberTime
        className="text-right text-muted-foreground text-xs"
        source={source}
      />
      <TimelinePrimitive.Root
        className="min-w-0 flex-1"
        duration={duration}
        onPositionChange={onSeek}
        source={source}
        step={1}
      >
        <TimelinePrimitive.Ruler
          aria-label={ariaLabel}
          className="cn-scrubber-track group/scrubber relative h-1.5 cursor-pointer touch-none"
          getAriaValueText={formatClock}
        >
          {/* Their style reads the position: written every frame, not glided. */}
          <TimelinePrimitive.Playhead
            className="cn-scrubber-fill pointer-events-none absolute inset-y-0 left-0!"
            everyFrame
            style={{
              width: `calc(var(--timeline-unit) * var(--timeline-offset) - ${THUMB_SIZE} * var(--timeline-offset) / ${duration} + ${THUMB_SIZE} / 2)`,
            }}
          />
          <TimelinePrimitive.Playhead
            className="cn-scrubber-thumb pointer-events-none absolute top-1/2 -translate-y-1/2 ring-ring/50 transition-shadow group-has-focus-visible/scrubber:ring-3"
            everyFrame
            style={{
              height: THUMB_SIZE,
              marginLeft: `calc(${THUMB_SIZE} * var(--timeline-offset) / ${duration} * -1)`,
              width: THUMB_SIZE,
            }}
          />
        </TimelinePrimitive.Ruler>
      </TimelinePrimitive.Root>
      <span className="min-w-10 text-muted-foreground text-xs tabular-nums">
        {formatClock(duration)}
      </span>
    </div>
  );
}

export { formatClock, Scrubber };
