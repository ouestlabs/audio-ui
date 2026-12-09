/**
 * What a transport reads of whatever plays, and asks of it: a subset of the
 * web's own media element, so a native `<audio>`, audio.js's `<audio-sound>`
 * or an engine of an app's own all fit it with no framework involved.
 */
export interface Player {
  /** How long it is, in seconds; 0 until it has something to play. */
  readonly duration: number;
  pause: () => void;
  play: () => void;
  /** Whether it is playing now. */
  readonly playing: boolean;
  /** Tells `listener` when `playing`, `time` or `duration` may have changed, until the returned function is called. */
  subscribe: (listener: () => void) => () => void;
  /** Where it is, in seconds. Set it to go elsewhere. */
  time: number;
}

/** The events of an element that tell its state changed: the media element's own, and audio.js's `run` and `change`. */
const EVENTS = [
  "change",
  "durationchange",
  "ended",
  "loadedmetadata",
  "pause",
  "play",
  "run",
  "seeked",
  "timeupdate",
] as const;

/** A media element, or audio.js's `<audio-sound>`, as a player. */
interface MediaLike extends EventTarget {
  currentTime?: number;
  duration?: number;
  pause: () => void;
  paused?: boolean;
  play: () => unknown;
  playing?: boolean;
  time?: number;
}

/**
 * Makes a player of an element that plays: a native `<audio>` (`currentTime`,
 * `paused`) or audio.js's `<audio-sound>` (`time`, `playing`). A duration
 * that is not a number yet reads as 0.
 */
export function playerOf(element: MediaLike): Player {
  const native = "currentTime" in element;
  return {
    get duration() {
      const { duration } = element;
      return typeof duration === "number" && Number.isFinite(duration)
        ? duration
        : 0;
    },
    pause: () => element.pause(),
    play: () => {
      // A refused play (no gesture yet) is the page's to hear through the element's own `error`.
      Promise.resolve(element.play()).catch(() => undefined);
    },
    get playing() {
      return native ? element.paused === false : Boolean(element.playing);
    },
    subscribe: (listener) => {
      const stops = EVENTS.map((type) => {
        element.addEventListener(type, listener);
        return () => element.removeEventListener(type, listener);
      });
      return () => {
        for (const stop of stops) {
          stop();
        }
      };
    },
    get time() {
      return (native ? element.currentTime : element.time) ?? 0;
    },
    set time(seconds: number) {
      if (native) {
        element.currentTime = seconds;
      } else {
        element.time = seconds;
      }
    },
  };
}

/** A player that plays nothing, on a clock the caller steps: for tests, and for a page with no sound yet. */
export function createSilentPlayer(length = 0): Player & {
  /** Moves time on by `seconds`, as playing would. Stops at the end. */
  advance: (seconds: number) => void;
} {
  let playing = false;
  let time = 0;
  const listeners = new Set<() => void>();
  const tell = () => {
    for (const listener of listeners) {
      listener();
    }
  };
  return {
    advance: (seconds) => {
      if (!playing) {
        return;
      }
      time = Math.min(length, time + seconds);
      if (time >= length) {
        playing = false;
      }
      tell();
    },
    duration: length,
    pause: () => {
      playing = false;
      tell();
    },
    play: () => {
      playing = true;
      tell();
    },
    get playing() {
      return playing;
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    get time() {
      return time;
    },
    set time(seconds: number) {
      time = Math.min(length, Math.max(0, seconds));
      tell();
    },
  };
}

/** What an engine of an app's own gives a player: what it reads of the engine, and what it asks of it. */
export interface PlayerEngine {
  /** How long it is, in seconds. Defaults to 0, which leaves a seek with nowhere to go. */
  duration?: () => number;
  pause: () => void;
  play: () => void;
  /** Whether it is playing now. */
  playing: () => boolean;
  /** Goes to a time, in seconds. */
  seek: (seconds: number) => void;
  /** Where it is, in seconds. */
  time: () => number;
}

/**
 * Makes a player of an engine of an app's own, on an AudioWorklet or in
 * WASM: it reads the engine and asks it to play, pause and go elsewhere. Call
 * `changed()` when the engine changed by itself, as when it stops at the
 * end, so a transport over it hears it.
 */
export function createPlayer(
  engine: PlayerEngine
): Player & { changed: () => void } {
  const listeners = new Set<() => void>();
  const changed = () => {
    for (const listener of listeners) {
      listener();
    }
  };
  return {
    changed,
    get duration() {
      return engine.duration?.() ?? 0;
    },
    pause: () => {
      engine.pause();
      changed();
    },
    play: () => {
      engine.play();
      changed();
    },
    get playing() {
      return engine.playing();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    get time() {
      return engine.time();
    },
    set time(seconds: number) {
      engine.seek(seconds);
      changed();
    },
  };
}

/**
 * A live position of a player, in seconds, for what draws it every frame (a
 * playhead): it tells its listeners at each frame while the player plays, and
 * when the player changes, so it is read where it is needed and never pushed
 * through a render.
 */
export function positionOf(player: Player) {
  return {
    getSnapshot: () => player.time,
    subscribe: (listener: () => void) => {
      let frame = 0;
      const run = () => {
        cancelAnimationFrame(frame);
        listener();
        if (player.playing) {
          frame = requestAnimationFrame(run);
        }
      };
      const stop = player.subscribe(run);
      return () => {
        cancelAnimationFrame(frame);
        stop();
      };
    },
  };
}
