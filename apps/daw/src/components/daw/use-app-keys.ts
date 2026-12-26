import { matchesShortcut } from "@ui-sdk/core";
import { useEffect, useRef } from "react";
import type { AppCommand, Keymap } from "@/lib/daw/shortcuts";
import { behindModal } from "@/lib/models/transport/keys";

/**
 * Whether a shortcut with Shift and the comma was pressed, read by where the
 * key sits: Shift writes the comma as another character (`<` on a US
 * keyboard), which a match by the character misses.
 */
const commaPressed = (event: KeyboardEvent, keys: string) =>
  keys.split(" ").some((each) => {
    const parts = each.toLowerCase().split("+");
    return (
      parts.at(-1) === "," &&
      event.code === "Comma" &&
      event.shiftKey === parts.includes("shift") &&
      event.altKey === parts.includes("alt") &&
      (event.metaKey || event.ctrlKey) === parts.includes("mod")
    );
  });

const TYPED = 'input:not([type="range"]), textarea, select, [contenteditable]';

/** Whether a key writes in a field, rather than being held with Cmd or Ctrl. */
const typed = (event: KeyboardEvent) =>
  !(event.metaKey || event.ctrlKey) &&
  event.target instanceof Element &&
  event.target.closest(TYPED) !== null;

/**
 * The workstation's own keys over the whole page, as `shortcuts` gives them:
 * a command with a handler runs, the browser's own action prevented; a
 * command with none leaves its keys to the browser. A field keeps what is
 * typed in it, and a key answered already is done with. Behind an open dialog
 * no command runs, and its keys are still kept from the browser. One listener,
 * which reads the handlers and the keys given last.
 */
export function useAppKeys(
  handlers: Partial<Record<AppCommand, () => void>>,
  shortcuts: Keymap["app"]
) {
  const latest = useRef({ handlers, shortcuts });
  useEffect(() => {
    latest.current = { handlers, shortcuts };
  });
  useEffect(() => {
    const pressed = (event: KeyboardEvent) => {
      if (event.defaultPrevented || typed(event)) {
        return;
      }
      const now = latest.current;
      for (const [command, keys] of Object.entries(now.shortcuts)) {
        const run = now.handlers[command as AppCommand];
        if (
          run &&
          (matchesShortcut(event, keys) || commaPressed(event, keys))
        ) {
          event.preventDefault();
          if (!behindModal(event)) {
            run();
          }
          return;
        }
      }
    };
    window.addEventListener("keydown", pressed);
    return () => window.removeEventListener("keydown", pressed);
  }, []);
}
