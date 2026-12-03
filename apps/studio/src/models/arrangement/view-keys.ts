import { ariaKeyshortcuts, matchesShortcut } from "@ui-sdk/core";
import type { View } from "@/models/view";

/** The keys of the window: Z shows the selection, X the window before. */
export const viewShortcuts = { back: "X", selection: "Z" } as const;

const TYPED = 'input:not([type="range"]), textarea, select, [contenteditable]';

/**
 * Z and X over a whole arrangement, through the view: a person and an agent
 * go back through the same windows. Heard before the timeline's own, which
 * keeps windows of its own for an app with no view, and left to a field being
 * typed in. Returns how to stop.
 */
export function bindViewKeys(root: HTMLElement, view: View) {
  const keys = (event: KeyboardEvent) => {
    if ((event.target as Element | null)?.closest(TYPED)) {
      return;
    }
    const origin = { source: "keyboard" as const };
    if (matchesShortcut(event, viewShortcuts.selection)) {
      view.zoomToSelection(origin);
    } else if (matchesShortcut(event, viewShortcuts.back)) {
      view.zoomBack(origin);
    } else {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };
  const said = root.getAttribute("aria-keyshortcuts");
  root.setAttribute(
    "aria-keyshortcuts",
    [
      said,
      ...Object.values(viewShortcuts).map((each) => ariaKeyshortcuts(each)),
    ]
      .filter(Boolean)
      .join(" ")
  );
  root.addEventListener("keydown", keys, true);
  return () => root.removeEventListener("keydown", keys, true);
}
