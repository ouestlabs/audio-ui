import {
  automationArm,
  check,
  countIn,
  ellipsis,
  faders,
  loop,
  metronome,
  pause,
  play,
  punchIn,
  punchOut,
  record,
  skipBack,
  stop,
} from "@audio-ui/icons/glyphs";

/*
 * What the transport bar of every framework shares: its glyphs, what its
 * play button says, the switches its menu folds, and how it folds what the
 * app put at its end.
 */

/** The glyphs of the transport's buttons, by the name of the part they draw. */
export const transportGlyphs = Object.freeze({
  "automation-arm": automationArm,
  controls: faders,
  "count-in": countIn,
  loop,
  metronome,
  more: ellipsis,
  pause,
  play,
  "punch-in": punchIn,
  "punch-out": punchOut,
  record,
  rewind: skipBack,
  check,
  stop,
});

/** What the play button says: Stop or Pause while it plays, as `stops` says. */
export const playLabel = (playing: boolean, stops: boolean) => {
  if (!playing) {
    return "Play";
  }
  return stops ? "Stop" : "Pause";
};
export const playGlyph = (playing: boolean, stops: boolean) => {
  if (!playing) {
    return "play";
  }
  return stops ? "stop" : "pause";
};

const EXTRA = '[data-slot="transport-extra"]';
/** px kept between the folded controls and the window's edges. */
const MARGIN = 8;

const extraOf = (bar: Element | null | undefined) =>
  bar?.querySelector<HTMLElement>(EXTRA) ?? null;

/** Whether the bar is too narrow for what the app put in it: a popover is out of the row, where the bar's own classes put it back. */
export function isExtraFolded(bar: Element | null | undefined) {
  const extra = extraOf(bar);
  return extra !== null && getComputedStyle(extra).position === "fixed";
}

/** Opens what was folded under `button`, once the menu that asked has closed and given the focus back, and focuses its field. */
export function openExtra(bar: Element | null | undefined, button: Element) {
  const extra = extraOf(bar);
  if (!extra) {
    return;
  }
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      extra.showPopover?.();
      const under = button.getBoundingClientRect();
      const { width } = extra.getBoundingClientRect();
      const left = Math.min(under.left, window.innerWidth - width - MARGIN);
      Object.assign(extra.style, {
        insetInline: "auto",
        left: `${Math.max(MARGIN, left)}px`,
        top: `${under.bottom + MARGIN / 2}px`,
      });
      extra.querySelector<HTMLElement>("input, button")?.focus();
    })
  );
}

/** The px the row of each bar took when `foldExtra` last saw it with nothing folded. */
const rows = new WeakMap<Element, number>();

/**
 * How much wider than `part` what it holds is, in px. A transport that folded
 * its own end counts with that end: what shares its bar would otherwise come
 * back to the room this fold has just made, and leave again, at every frame.
 */
export function overflowOf(part: Element) {
  const folded = part.querySelector(
    '[data-slot="transport"][data-extra-folded]'
  );
  return folded
    ? Math.max(0, (rows.get(folded) ?? 0) - folded.clientWidth)
    : part.scrollWidth - part.clientWidth;
}

/**
 * Folds what the app put at the end of the bar while the bar has no room for
 * it, `data-extra-folded` on the bar (its switches go into the menu with it),
 * and unfolds it once the bar is as wide as the row it took. Returns how to
 * stop.
 */
export function foldExtra(bar: HTMLElement) {
  if (typeof ResizeObserver === "undefined") {
    return () => undefined;
  }
  const look = () => {
    if (!bar.hasAttribute("data-extra-folded")) {
      rows.set(bar, bar.scrollWidth);
    }
    bar.toggleAttribute(
      "data-extra-folded",
      bar.clientWidth < (rows.get(bar) ?? 0)
    );
  };
  // Looked at on the frame after the observer first sees the bar, and after each resize, outside the layout pass: folding the bar there lays it out again, which the browser reports as a ResizeObserver loop. Not at once: a read while the page mounts lays it out again.
  let frame = 0;
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(look);
  });
  observer.observe(bar);
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
  };
}

/** The switches a narrow bar has no room for, by the part each one presses. */
export const SWITCHES = [
  { label: "Loop", slot: "loop" },
  { label: "Punch in", slot: "punch-in" },
  { label: "Punch out", slot: "punch-out" },
  { label: "Metronome", slot: "metronome" },
  { label: "Count-in", slot: "count-in" },
  { label: "Automation arm", slot: "automation-arm" },
] as const;
