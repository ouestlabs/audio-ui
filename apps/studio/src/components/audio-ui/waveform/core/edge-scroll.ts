/** The window going on under a drag held at its edge, so a drag reaches what is not shown. */

/** How far inside an edge the window starts to go, in pixels. */
const EDGE = 24;
/** The furthest it goes in a second with the pointer at the edge, in pixels: twice that well past it. */
const SPEED = 900;
/** How far a press goes toward an edge it began next to, before that edge counts. */
const TOWARD = 8;

/**
 * How fast the window goes with the pointer at `x`, in pixels a second, left
 * of 0 and right above: none in the middle, nor at an edge the press began
 * beside and has not gone toward.
 */
export function edgeSpeed(
  x: number,
  began: number,
  [left, right]: readonly [number, number]
) {
  // In a narrow view, most of it stays still.
  const edge = Math.min(EDGE, (right - left) / 6);
  const into = (depth: number) =>
    SPEED * Math.min(Math.max(depth / edge, 0), 2);
  if (x < left + edge && x < began - TOWARD) {
    return -into(left + edge - x);
  }
  if (x > right - edge && x > began + TOWARD) {
    return into(x - (right - edge));
  }
  return 0;
}

interface EdgeScroll {
  onDestroy: (cleanup: () => void) => void;
  /** Moves the window by so many pixels. Returns whether it went. */
  scroll: (pixels: number, event: PointerEvent) => boolean;
  /** Whether what is dragged is a time, which the window may go on under. */
  scrolls: () => boolean;
  surface: () => Element | null;
}

/**
 * Follows each press inside an element. Once the window has gone, the
 * pointer's last move is sent again: what is dragged is measured where the
 * pointer now is, by the gesture that drags it.
 */
export function createEdgeScroll(kit: EdgeScroll) {
  let stop: (() => void) | null = null;
  kit.onDestroy(() => stop?.());
  const press = (down: PointerEvent) => {
    const view = (down.currentTarget as Element | null)?.ownerDocument
      .defaultView;
    if (stop || !view) {
      return;
    }
    let last = down;
    let sent: PointerEvent | null = null;
    let frame = 0;
    let before = 0;
    const tick = (now: number) => {
      frame = 0;
      const rect = kit.surface()?.getBoundingClientRect();
      const speed = rect
        ? edgeSpeed(last.clientX, down.clientX, [rect.left, rect.right])
        : 0;
      const lasted = before ? Math.min(now - before, 50) : 16;
      before = speed ? now : 0;
      if (!speed) {
        return;
      }
      frame = view.requestAnimationFrame(tick);
      // The gesture may hear of the move after this, and begin only then.
      if (!(kit.scrolls() && kit.scroll((speed * lasted) / 1000, last))) {
        return;
      }
      sent = new PointerEvent("pointermove", {
        altKey: last.altKey,
        bubbles: true,
        button: -1,
        buttons: last.buttons,
        cancelable: true,
        clientX: last.clientX,
        clientY: last.clientY,
        composed: true,
        ctrlKey: last.ctrlKey,
        isPrimary: last.isPrimary,
        metaKey: last.metaKey,
        pointerId: last.pointerId,
        pointerType: last.pointerType,
        shiftKey: last.shiftKey,
      });
      (last.target ?? view.document).dispatchEvent(sent);
    };
    const move = (event: PointerEvent) => {
      if (event === sent || event.pointerId !== down.pointerId) {
        return;
      }
      last = event;
      frame ||= view.requestAnimationFrame(tick);
    };
    const release = (event: PointerEvent) => {
      if (event.pointerId === down.pointerId) {
        stop?.();
      }
    };
    view.addEventListener("pointermove", move, true);
    view.addEventListener("pointerup", release, true);
    view.addEventListener("pointercancel", release, true);
    stop = () => {
      view.cancelAnimationFrame(frame);
      view.removeEventListener("pointermove", move, true);
      view.removeEventListener("pointerup", release, true);
      view.removeEventListener("pointercancel", release, true);
      stop = null;
    };
  };
  return {
    /** Follows the presses inside `element`. Gives what stops it. */
    bind: (element: HTMLElement) => {
      element.addEventListener("pointerdown", press, true);
      return () => element.removeEventListener("pointerdown", press, true);
    },
  };
}
