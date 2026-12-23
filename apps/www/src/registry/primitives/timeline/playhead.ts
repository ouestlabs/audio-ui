/** How far the playhead may stray from the position before it is put back: half a pixel, or as far as it moves in 4 ms, about what an audio clock's position wavers by from one frame to the next. */
const STRAY = { ms: 4, px: 0.5 };
/** How far it may stray and still be the same run: 4 px, or as far as it moves in a frame. Further, the position jumped (a seek, a zoom), and its speed is measured again. */
const JUMP = { ms: 16, px: 4 };
/** The shortest stretch the position's speed is measured over, in ms: until then the playhead is written where it is. */
const MEASURE = 50;
/** How long one glide lasts at most, in ms. */
const GLIDE = 60_000;
/** How long the position may say nothing while the playhead glides, in ms, before it stops where the position was last. */
const QUIET = 100;

/**
 * Moves a playhead along a position that runs: once its speed is measured, an
 * animation the compositor runs carries the playhead on at that speed, and a
 * frame of playback writes no style and lays out no layer. The animation is
 * set out again only when the playhead strays from the position: a seek, a
 * loop round, a change of tempo or of zoom. A position standing still, going
 * back or saying nothing is written by `place`.
 */
export function createPlayheadGlide(
  el: HTMLElement,
  place: (position: number, unit: number) => void
) {
  let glide:
    | { animation: Animation; from: number; speed: number; unit: number }
    | undefined;
  /** Where the speed is measured from: the position and the time it was there. */
  let since: { at: number; position: number } | undefined;
  let last: { at: number; position: number; unit: number } | undefined;
  let quiet: ReturnType<typeof setTimeout> | undefined;

  const stand = (position: number, unit: number) => {
    clearTimeout(quiet);
    quiet = undefined;
    glide?.animation.cancel();
    glide = undefined;
    place(position, unit);
  };

  /** Carries the playhead on from `position` at `speed`, in units a millisecond. */
  const setOut = (position: number, unit: number, speed: number) => {
    glide?.animation.cancel();
    const animation = el.animate(
      [
        { transform: `translateX(${position * unit}px)` },
        { transform: `translateX(${(position + speed * GLIDE) * unit}px)` },
      ],
      { duration: GLIDE, easing: "linear", fill: "forwards" }
    );
    // From this frame on, not the next one, so the playhead does not fall a frame behind each time it sets out.
    const frame = document.timeline?.currentTime;
    if (frame !== null && frame !== undefined) {
      animation.startTime = frame;
    }
    glide = { animation, from: position, speed, unit };
  };

  /** Stands the playhead where the position was last once it has said nothing for `QUIET`: one timer, looked at when it fires, not one a frame. */
  const listen = () => {
    if (quiet !== undefined) {
      return;
    }
    const check = () => {
      const silent = performance.now() - (last?.at ?? 0);
      if (last && silent < QUIET) {
        quiet = setTimeout(check, QUIET - silent);
      } else {
        quiet = undefined;
        if (last) {
          stand(last.position, last.unit);
        }
      }
    };
    quiet = setTimeout(check, QUIET);
  };

  const follow = (position: number, unit: number) => {
    const now = performance.now();
    const before = last;
    // The same place asked again, by a change of something else: it is there already, or on its way.
    if (before?.position === position && before.unit === unit) {
      return;
    }
    last = { at: now, position, unit };
    // Standing, going back, or moved on after a silence (a seek while stopped): no run to follow.
    if (!before || position <= before.position || now - before.at > QUIET) {
      since = { at: now, position };
      stand(position, unit);
      return;
    }
    listen();
    if (glide) {
      const elapsed = Number(glide.animation.currentTime ?? 0);
      const stray = Math.abs(
        (glide.from + glide.speed * elapsed) * glide.unit - position * unit
      );
      const moves = Math.abs(glide.speed * glide.unit);
      if (stray <= Math.max(STRAY.px, moves * STRAY.ms)) {
        return;
      }
      if (stray > Math.max(JUMP.px, moves * JUMP.ms)) {
        since = undefined;
      }
    }
    const span = now - (since?.at ?? now);
    if (!since || span < MEASURE) {
      since ??= { at: now, position };
      glide?.animation.cancel();
      glide = undefined;
      place(position, unit);
      return;
    }
    setOut(position, unit, (position - since.position) / span);
    since = { at: now, position };
  };

  return {
    follow,
    stop: () => {
      clearTimeout(quiet);
      quiet = undefined;
      glide?.animation.cancel();
      glide = undefined;
    },
  };
}
