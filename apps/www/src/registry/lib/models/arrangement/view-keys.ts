import { matchesShortcut } from "@ui-sdk/core";
import { type KeysFor, passToPage, sayKeys } from "../transport/keys";
import type { View } from "../view";
import { isFreed } from "./gestures";

/** The keys of the window: Z shows the selection, X the window before. */
export const viewShortcuts = { back: "X", selection: "Z" } as const;

const TYPED = 'input:not([type="range"]), textarea, select, [contenteditable]';

/**
 * Z and X over a whole arrangement, through the view: a person and an agent
 * go back through the same windows. Heard before the timeline's own, which
 * keeps windows of its own for an app with no view, and left to a field being
 * typed in. `shortcuts` gives them other keys. Returns how to stop.
 */
export function bindViewKeys(
  root: HTMLElement,
  view: View,
  {
    view: shortcuts = viewShortcuts,
  }: {
    view?: KeysFor<typeof viewShortcuts>;
  } = {}
) {
  const keys = (event: KeyboardEvent) => {
    if ((event.target as Element | null)?.closest(TYPED)) {
      return;
    }
    const origin = { source: "keyboard" as const };
    if (matchesShortcut(event, shortcuts.selection)) {
      view.zoomToSelection(origin);
    } else if (matchesShortcut(event, shortcuts.back)) {
      view.zoomBack(origin);
    } else {
      // The timeline's own Z and X, which do nothing here once the keys are others.
      if (
        isFreed(event, viewShortcuts.selection, shortcuts.selection) ||
        isFreed(event, viewShortcuts.back, shortcuts.back)
      ) {
        passToPage(event);
      }
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };
  const unsay = sayKeys(root, shortcuts);
  root.addEventListener("keydown", keys, true);
  return () => {
    unsay();
    root.removeEventListener("keydown", keys, true);
  };
}
