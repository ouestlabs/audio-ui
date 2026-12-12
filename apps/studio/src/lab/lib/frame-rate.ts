/** What the page drew over the last half second. */
export interface FrameRate {
  /** Frames the screen showed and the page drew none for: a frame two screen frames long dropped one. */
  droppedFrames: number;
  /** Frames a second. */
  fps: number;
  /** The screen's refresh rate, in hertz: the frame most of a reading's frames take, its shortest yet. */
  screenHz: number;
  /** The longest frame, in milliseconds. */
  slowestFrameMs: number;
}

/** How the frame rate looks: every frame drawn, some dropped, or most of them. */
export type FrameHealth = "fair" | "good" | "poor";

/** The frames a page draws: the browser's animation frames, or a test's. */
export interface FrameClock {
  cancel: (id: number) => void;
  request: (callback: (now: number) => void) => number;
}

/** How long each reading counts frames for, in milliseconds. */
const READING_MS = 500;

const pageFrames: FrameClock = {
  cancel: (id) => cancelAnimationFrame(id),
  request: (callback) => requestAnimationFrame(callback),
};

/** How a reading looks against its screen: nine frames in ten drawn is smooth, fewer than half a stutter. */
export function healthOf({ fps, screenHz }: FrameRate): FrameHealth {
  if (fps >= screenHz * 0.9) {
    return "good";
  }
  return fps >= screenHz * 0.5 ? "fair" : "poor";
}

/** The middle one of some frames' lengths: what most of them take, whatever a few stray ones do. */
function medianOf(lengths: readonly number[]) {
  const sorted = lengths.toSorted((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? Number.POSITIVE_INFINITY;
}

/**
 * The page's frame rate in the shape of an external store, read every half
 * second off its animation frames: it counts while something listens and
 * costs nothing once the last listener leaves, its reading `null` then. The
 * screen's frame is the one most frames of a reading take, the shortest such
 * yet, so a stray short frame misleads nothing; a frame longer than it dropped
 * the frames it covered. The time a hidden page draws nothing is no frame.
 */
export function createFrameRate(clock: FrameClock = pageFrames) {
  const listeners = new Set<() => void>();
  let reading: FrameRate | null = null;
  let frame = 0;
  let last: number | null = null;
  let screenFrameMs = Number.POSITIVE_INFINITY;
  /** Where the reading began, and the lengths of its frames so far. */
  let from = 0;
  let lengths: number[] = [];

  const tell = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  const tick = (now: number) => {
    frame = clock.request(tick);
    if (last === null) {
      last = now;
      from = now;
      lengths = [];
      return;
    }
    lengths.push(now - last);
    last = now;
    const elapsed = now - from;
    if (elapsed < READING_MS) {
      return;
    }
    screenFrameMs = Math.min(screenFrameMs, medianOf(lengths));
    reading = {
      droppedFrames: lengths.reduce(
        (dropped, length) =>
          dropped + Math.max(0, Math.round(length / screenFrameMs) - 1),
        0
      ),
      fps: Math.round((lengths.length * 1000) / elapsed),
      screenHz: Math.round(1000 / screenFrameMs),
      slowestFrameMs: Math.round(Math.max(...lengths)),
    };
    from = now;
    lengths = [];
    tell();
  };

  // A page shown again counts from its next frame: the time it was hidden drew nothing.
  const restart = () => {
    last = null;
  };

  const start = () => {
    last = null;
    frame = clock.request(tick);
    document.addEventListener("visibilitychange", restart);
  };

  const stop = () => {
    clock.cancel(frame);
    document.removeEventListener("visibilitychange", restart);
    reading = null;
  };

  return {
    getSnapshot: () => reading,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      if (listeners.size === 1) {
        start();
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          stop();
        }
      };
    },
  };
}

/** The page's frame rate: the header shows it, and the agent reads it under Studio. */
export const frameRate = createFrameRate();
