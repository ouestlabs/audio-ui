/**
 * A bar's row that folds its last items into a ⋯ popover while it has no room
 * for them, and unfolds them once it has, the same in every view: the view
 * marks its row's head and its items, and places them where `bindFold` says.
 */

/** Marks what a row keeps whatever its width, a child of it: the instrument's name. */
export const FOLD_HEAD = "data-fold-head";
/** Marks an item of a row that folds, a child of it, by its place among them: `data-fold-item="0"`. */
export const FOLD_ITEM = "data-fold-item";
/** px the ⋯ button takes in the row: a `size-8` button. */
export const MORE_WIDTH = 32;

/**
 * How many of a row's items stay in it, from the first: all of them while
 * they fit in `room` (px), else as many as fit beside the ⋯ button that holds
 * the rest. `gap` is the room between two children of the row.
 */
export function keptOf(widths: readonly number[], room: number, gap: number) {
  const all = widths.reduce((sum, width) => sum + gap + width, 0);
  if (all <= room) {
    return widths.length;
  }
  let used = gap + MORE_WIDTH;
  let kept = 0;
  for (const width of widths) {
    used += gap + width;
    if (used > room) {
      break;
    }
    kept += 1;
  }
  return kept;
}

/**
 * Folds the last of `count` items of `row` while it has no room for them
 * beside its head, and unfolds them once it has: `onKept` is told how many
 * stay in the row each time that changes, and the view puts the others in its
 * ⋯ popover. An item is measured while it is in the row, and kept at that
 * width while it is folded. Returns how to stop.
 */
export function bindFold(
  row: HTMLElement,
  count: number,
  onKept: (kept: number) => void
) {
  const widths = Array.from({ length: count }, () => 0);
  let kept = count;
  const resized =
    typeof ResizeObserver === "undefined"
      ? undefined
      : new ResizeObserver(() => look());
  function look() {
    const room = row.getBoundingClientRect().width;
    if (room === 0) {
      return;
    }
    let head = 0;
    for (const child of row.children) {
      if (child.hasAttribute(FOLD_HEAD)) {
        head += child.getBoundingClientRect().width;
      } else if (child.hasAttribute(FOLD_ITEM)) {
        widths[Number(child.getAttribute(FOLD_ITEM))] =
          child.getBoundingClientRect().width;
      } else {
        continue;
      }
      resized?.observe(child);
    }
    const gap = Number.parseFloat(getComputedStyle(row).columnGap) || 0;
    const next = keptOf(widths, room - head, gap);
    if (next !== kept) {
      kept = next;
      onKept(next);
    }
  }
  resized?.observe(row);
  const placed =
    typeof MutationObserver === "undefined"
      ? undefined
      : new MutationObserver(look);
  placed?.observe(row, { childList: true });
  look();
  return () => {
    resized?.disconnect();
    placed?.disconnect();
  };
}
