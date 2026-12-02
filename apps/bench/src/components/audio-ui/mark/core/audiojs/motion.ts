// From audiojs/audio (logo/motion.js, MIT, see LICENSE.md), used here with audio.js's agreement. Changes: written in TypeScript,
// cut to what a mark needs (no sound, no loop on the compositor, no tab icon, no carrying a turn to the next page, no tap),
// and given a `stop` that takes its listeners and its frames away.
// The logo answering the hand. A drag turns it, the signal following the pointer under its window; let go, it spins on
// until friction brings it back to its own speed and, with no speed of its own, it catches in the logo pose. Hovered, it
// stirs, or, as a mimic, copies the pointer's sideways moves, as a drag would, and settles back when the pointer leaves.
// Its own speed comes on gently, as a car creeps off the brake, and goes at once.
import type { LogoView } from "./logo.ts";

const DRAG = 4; // px a press moves before it is a drag
const MIMIC = 16; // a second: how quickly a mimic catches up with the pointer it copies, a lag of about 60 ms
const ACCEL = 1.5; // how fast, a second, its own speed comes on
const BRAKE = 10; // and goes
const HOLD = 600; // the catch into the pose: a spring's stiffness, critically damped, still within 300 ms
const FLING_STOP = 80; // ms a hand may rest before letting go and still fling

/** What hovering adds: turns a second, times as many cycles, and optionally a burst that eases out, or a share of the pointer's moves to copy. */
export interface Hover {
  burst?: number;
  cycles: number;
  follow?: number;
  ms?: number;
  speed: number;
}

// What hovering adds, by name: turns a second, in the way it already turns, and times as many cycles. A hover with a
// burst sets off at once and eases out over `ms` to the pace it keeps. One with `follow` copies the pointer: its sideways
// moves turn the wave by that share of what a drag's would, and it stays where they leave it until the pointer goes.
export const HOVERS: Record<string, Hover> = {
  creep: { burst: 3, cycles: 1, ms: 1100, speed: 0.5 },
  drift: { cycles: 1, speed: 0.3 },
  mimic: { cycles: 1, follow: 0.5, speed: 0 },
  none: { cycles: 1, speed: 0 },
  stir: { cycles: 2, speed: 0.8 },
  tighten: { cycles: 3, speed: 0.15 },
};

/** What a mark's motion is given. */
export interface MotionSettings {
  /** An element whose hover and drag stand for the canvas's, as a whole title for its mark. */
  area?: HTMLElement;
  /** How much of the ink the zero axis takes, 0 to 1. */
  axis?: number;
  /** Cycles across the window. */
  cycles?: number;
  /** To keep it from catching in its pose while something else turns it by `turn()`. */
  hold?: boolean;
  /** A key of HOVERS, or its own. */
  hover?: string | Hover;
  /** Called after each frame drawn. */
  ondraw?: () => void;
  /** Turns a second on its own. */
  speed?: number;
}

/** What answers the hand: its turn, a way to set its motion, and how to take it away. */
export interface Motion {
  readonly phase: number;
  set: (changes: MotionSettings) => void;
  /** Takes the listeners and the frames away. */
  stop: () => void;
  turn: (turns: number) => void;
}

/** What hovering adds at `ms` after it began, turns a second: it sets off within 120 ms, at its pace and a burst on top of it, and the burst eases out, falling as the square of what is left of its length, to the pace it keeps. */
function extra(hover: Hover, ms: number) {
  const go = Math.min(1, ms / 120);
  const left = 1 - Math.min(1, ms / (hover.ms ?? 1));
  return (
    (hover.speed + (hover.burst ?? 0) * left * left) * go * go * (3 - 2 * go)
  );
}

// A spring toward a target, stepped finely enough to stay stable: damping 1 comes to rest without overshoot, less wobbles.
// Whatever is no number, in the state or the target, is dropped: one bad value never freezes it there.
function spring(
  position: number,
  speed: number,
  target: number,
  dt: number,
  stiffness: number,
  damping: number
): [number, number] {
  if (!Number.isFinite(target)) {
    return [position, speed];
  }
  let x = position;
  let velocity = speed;
  for (let t = 0; t < dt; t += 1 / 240) {
    const h = Math.min(1 / 240, dt - t);
    velocity +=
      (-stiffness * (x - target) -
        2 * damping * Math.sqrt(stiffness) * velocity) *
      h;
    x += velocity * h;
  }
  return Number.isFinite(x) && Number.isFinite(velocity)
    ? [x, velocity]
    : [target, 0];
}

/** Where a hand holds the drawing. */
interface Grab {
  at: number;
  lastX: number;
  x: number;
  y: number;
}

/**
 * Makes a logo drawn by logo.ts on `canvas` answer the pointer, and animates it, drawing only while something moves.
 * `set()` changes settings, and `set({})` redraws; `turn(turns)` turns it at once, and `phase` reads where it has turned to.
 */
export function motion(
  view: LogoView,
  canvas: HTMLCanvasElement,
  settings: MotionSettings = {}
): Motion {
  const o: Required<
    Pick<MotionSettings, "axis" | "cycles" | "hold" | "hover" | "speed">
  > &
    MotionSettings = {
    axis: 0,
    cycles: 1,
    hold: false,
    hover: "stir",
    speed: 0,
    ...settings,
  };
  // velocity is the motor's drive and what a hand gave, the fling; pose, the rest turn it is caught toward
  const s = {
    amplitude: 1,
    amplitudeVelocity: 0,
    axis: 0,
    cycles: o.cycles,
    cyclesVelocity: 0,
    dragging: false,
    drive: 0,
    fling: 0,
    follow: 0,
    grab: null as Grab | null,
    hovered: false,
    over: false,
    phase: 0,
    pose: null as number | null,
    pressed: false,
    seen: null as number | null,
    spin: 0,
    velocity: 0,
    was: false,
    ran: Number.NEGATIVE_INFINITY,
  };
  const surface = o.area ?? canvas;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let changed = true;
  let morphing = false;
  const hoverOf = () =>
    typeof o.hover === "string" ? (HOVERS[o.hover] ?? HOVERS.none) : o.hover;

  // Turns for a sideways move of the pointer, px: across the drawing's width, a cycle
  const turns = (dx: number) =>
    (s.cycles * dx * canvas.width) / canvas.clientWidth / view.scale() / 2;

  // Near the middle: inside an ellipse over the waveform's centre, most of a lobe across and one high
  const near = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    const px = canvas.width / canvas.clientWidth;
    const scale = view.scale();
    const x = ((e.clientX - box.left) * px - canvas.width / 2) / scale;
    const y = ((e.clientY - box.top) * px - canvas.height / 2) / scale;
    return (x / 0.8) ** 2 + y ** 2 < 1;
  };
  const press = () => {
    s.pressed = true;
    s.pose = null;
    s.phase += s.follow;
    s.follow = 0;
  };
  // Let go: a drag flings with its last speed, unless the hand had stopped
  const release = (e?: PointerEvent) => {
    if (!s.pressed) {
      return;
    }
    if (s.dragging && e && s.grab && e.timeStamp - s.grab.at > FLING_STOP) {
      s.velocity = 0;
    }
    if (s.dragging) {
      s.fling = s.velocity - s.drive;
    }
    Object.assign(s, { dragging: false, grab: null, pressed: false });
    surface.removeAttribute("data-turning");
  };

  const on = new AbortController();
  const listen = <E extends Event>(
    target: EventTarget,
    type: string,
    handler: (event: E) => void
  ) =>
    target.addEventListener(type, handler as EventListener, {
      signal: on.signal,
    });

  listen<PointerEvent>(surface, "pointerdown", (e) => {
    surface.setPointerCapture(e.pointerId);
    s.grab = { at: e.timeStamp, lastX: e.clientX, x: e.clientX, y: e.clientY };
    press();
  });
  listen<PointerEvent>(surface, "pointermove", (e) => {
    if (!o.area) {
      s.over = near(e);
      s.hovered = s.over;
    }
    // a mimic takes the pointer's sideways move (a jump of more than 60 px counts for 60) to turn by a moment later
    const hover = hoverOf();
    const from = s.seen ?? e.clientX;
    s.seen = e.clientX;
    if (
      hover.follow &&
      s.over &&
      !s.grab &&
      e.pointerType !== "touch" &&
      canvas.clientWidth &&
      !still.matches
    ) {
      s.follow +=
        hover.follow * turns(Math.max(-60, Math.min(60, e.clientX - from)));
    }
    if (!s.grab) {
      return;
    }
    if (
      !s.dragging &&
      Math.hypot(e.clientX - s.grab.x, e.clientY - s.grab.y) < DRAG
    ) {
      return;
    }
    s.dragging = true;
    surface.setAttribute("data-turning", "");
    const turned = turns(e.clientX - s.grab.lastX);
    const dt = Math.max(1, e.timeStamp - s.grab.at) / 1000;
    s.phase += turned;
    s.velocity = 0.6 * s.velocity + (0.4 * turned) / dt;
    Object.assign(s.grab, { at: e.timeStamp, lastX: e.clientX });
  });
  listen<PointerEvent>(surface, "pointerup", release);
  listen<PointerEvent>(surface, "pointercancel", release);
  if (o.area) {
    listen<PointerEvent>(surface, "pointerenter", (e) => {
      s.over = true;
      s.hovered = true;
      s.seen = e.clientX;
    });
  }
  listen(surface, "pointerleave", () => {
    s.over = false;
    s.hovered = false;
    s.seen = null;
  });
  listen(surface, "focus", () => {
    s.hovered = true;
  });
  listen(surface, "blur", () => {
    s.hovered = false;
    release();
  });
  // Keys, on the drawing itself: the arrows nudge it as a small fling would. An area keeps its own.
  if (!o.area) {
    listen<KeyboardEvent>(canvas, "keydown", (e) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        s.fling += e.key === "ArrowRight" ? 1 : -1;
      }
    });
  }

  let last = performance.now();
  let failed = false;
  // A frame that throws is reported once and does not end the animation: the mark carries on with the next
  const frame = (now: number) => {
    try {
      step(now);
    } catch (error) {
      if (!failed) {
        console.error(error);
      }
      failed = true;
    }
    next();
  };
  function step(now: number) {
    const dt = Math.min(0.1, Math.max(0, now - last) / 1000);
    const hover = hoverOf();
    const active = s.hovered || s.pressed;
    last = now;
    // a mimic's turn from the pointer goes into the phase over a moment: it lags behind, as a copy does
    if (s.follow) {
      const move = s.follow * (1 - Math.exp(-MIMIC * dt));
      s.phase += move;
      s.follow = Math.abs(s.follow - move) < 1e-6 ? 0 : s.follow - move;
      changed = true;
    }
    if (active && !s.was) {
      s.ran = now;
    }
    s.was = active;
    const running = Boolean(
      active && hover.burst && now - s.ran < (hover.ms ?? 0)
    );
    const motor =
      o.speed +
      (active
        ? Math.sign(o.speed || 1) *
          (running ? extra(hover, now - s.ran) : hover.speed)
        : 0);
    if (!s.dragging) {
      const rate = Math.abs(motor) < Math.abs(s.drive) ? BRAKE : ACCEL;
      s.drive = running
        ? motor
        : motor + (s.drive - motor) * Math.exp(-rate * dt);
      // No motor, no hand, a fling all but spent: caught in the pose it is heading for, not rolled back to one behind,
      // and held to it until something moves it again, the catch's own speed included. A mimic keeps to where the pointer
      // that it copies has left it, until that goes.
      if (
        Math.abs(motor) < 1e-3 &&
        !s.pressed &&
        !o.hold &&
        !(s.over && hover.follow) &&
        (s.pose !== null || Math.abs(s.fling) < 0.3)
      ) {
        s.velocity = s.drive + s.fling;
        s.pose ??= Math.round(
          s.phase + s.velocity / (Math.sqrt(HOLD) * Math.E)
        );
        [s.phase, s.velocity] = spring(
          s.phase,
          s.velocity,
          s.pose,
          dt,
          HOLD,
          1
        );
        s.drive = 0;
        s.fling = s.velocity;
      } else {
        s.fling *= Math.exp(-dt);
        s.velocity = s.drive + s.fling;
        s.phase += s.velocity * dt;
        s.pose = null;
      }
    }
    s.spin = s.dragging ? Math.abs(s.velocity) : Math.abs(s.velocity - motor);
    const cycles = o.cycles * (active ? hover.cycles : 1);
    // everything eases, with a little give
    [s.cycles, s.cyclesVelocity] = spring(
      s.cycles,
      s.cyclesVelocity,
      cycles,
      dt,
      400,
      0.8
    );
    [s.amplitude, s.amplitudeVelocity] = spring(
      s.amplitude,
      s.amplitudeVelocity,
      1,
      dt,
      400,
      0.8
    );
    // the axis is there or not, at once
    if (Number.isFinite(o.axis) && o.axis !== s.axis) {
      s.axis = o.axis;
      changed = true;
    }
    // Drawn only while something moves or changes
    if (
      changed ||
      morphing ||
      s.pressed ||
      Math.abs(s.velocity) > 1e-5 ||
      Math.abs(s.cyclesVelocity) > 1e-5 ||
      Math.abs(s.amplitudeVelocity) > 1e-5
    ) {
      changed = false;
      view.set(
        {
          amplitude: s.amplitude,
          axis: Math.min(1, Math.max(0, s.axis)),
          cycles: s.cycles,
          phase: s.phase,
        },
        now
      );
      morphing = view.render(now);
      o.ondraw?.();
    }
  }
  // Frames follow the display, which stops for a hidden page
  let pending = 0;
  function next() {
    pending = requestAnimationFrame(frame);
  }
  listen(document, "visibilitychange", () => {
    cancelAnimationFrame(pending);
    next();
  });
  next();

  return {
    // Where its wave has turned to, in turns, what a mimic is still to turn included
    get phase() {
      return s.phase + s.follow;
    },
    set(changes) {
      Object.assign(o, changes);
      changed = true;
    },
    stop() {
      on.abort();
      cancelAnimationFrame(pending);
    },
    // Turns it by so many turns at once, as a hand or a scrubbed sound would
    turn(by) {
      s.phase += by;
      s.pose = null;
      changed = true;
    },
  };
}
