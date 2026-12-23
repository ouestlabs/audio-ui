import { matchesShortcut } from "@ui-sdk/core";
import type { Markers } from "../markers";
import type { Transport } from "../transport";
import { type KeysFor, sayKeys } from "../transport/keys";

/** The keys of the markers, the waveform's: one name for what answers them and what says them. */
export const locatorShortcuts = {
  mark: "M",
  next: "Alt+ArrowRight Ctrl+ArrowRight",
  previous: "Alt+ArrowLeft Ctrl+ArrowLeft",
} as const;

const TYPED = 'input:not([type="range"]), textarea, select, [contenteditable]';

/** The marker an event is on, by the `data-marker` its element wears. */
const markerOf = (event: Event) =>
  (event.target as Element | null)
    ?.closest("[data-marker]")
    ?.getAttribute("data-marker");

/**
 * The markers as places to go, over a whole arrangement: a press on one, or
 * Space, goes there, Alt or Ctrl with an arrow goes to the previous or the
 * next, and M puts one where the position is. The keys are heard before a
 * clip's or the ruler's own, and left to a field being typed in. `locators`
 * gives them other keys. Returns how to stop.
 */
export function bindLocators(
  root: HTMLElement,
  markers: Markers,
  transport: Transport,
  {
    locators: shortcuts = locatorShortcuts,
  }: {
    locators?: KeysFor<typeof locatorShortcuts>;
  } = {}
) {
  const keys = (event: KeyboardEvent) => {
    if ((event.target as Element | null)?.closest(TYPED)) {
      return;
    }
    const origin = { source: "keyboard" as const };
    const pressed = (shortcut: string) => matchesShortcut(event, shortcut);
    const on = markerOf(event);
    if (pressed(shortcuts.next)) {
      markers.goNext(origin);
    } else if (pressed(shortcuts.previous)) {
      markers.goPrevious(origin);
    } else if (pressed(shortcuts.mark)) {
      if (!event.repeat) {
        markers.add(
          `Marker ${markers.get().length + 1}`,
          transport.beat(),
          origin
        );
      }
    } else if (on && event.key === " ") {
      markers.goTo(on, origin);
    } else {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };
  // The primitive keeps the click of a marker that was dragged.
  const press = (event: MouseEvent) => {
    const on = markerOf(event);
    if (on && !(event.target as Element).closest(TYPED)) {
      markers.goTo(on, { source: "mouse" });
    }
  };
  const unsay = sayKeys(root, shortcuts);
  root.addEventListener("keydown", keys, true);
  root.addEventListener("click", press);
  return () => {
    unsay();
    root.removeEventListener("keydown", keys, true);
    root.removeEventListener("click", press);
  };
}
