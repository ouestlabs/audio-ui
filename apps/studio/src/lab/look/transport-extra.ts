/**
 * What an app puts at the end of the bar, folded when the bar has no room for
 * it: one element, in the bar while there is room, and a native popover its
 * menu opens when there is not, so the field in it is never made twice.
 */

const EXTRA = '[data-slot="transport-extra"]';
/** px kept between the panel and the window's edges. */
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
  let needed = 0;
  const look = () => {
    if (!bar.hasAttribute("data-extra-folded")) {
      needed = bar.scrollWidth;
    }
    bar.toggleAttribute("data-extra-folded", bar.clientWidth < needed);
  };
  const observer = new ResizeObserver(look);
  observer.observe(bar);
  return () => observer.disconnect();
}
