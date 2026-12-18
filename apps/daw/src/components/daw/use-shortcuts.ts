import { useCallback, useMemo, useState } from "react";
import { keepSettings, readSettings } from "@/lib/daw/settings";
import { keymapWith, type ShortcutChanges } from "@/lib/daw/shortcuts";

/**
 * The keys of every command as the user has them (KEY-035): the map what
 * answers them and what shows them read, and their changes, kept in this
 * browser as they are made.
 */
export function useShortcuts() {
  const [changes, setChanges] = useState(() => readSettings().shortcuts);
  const keymap = useMemo(() => keymapWith(changes), [changes]);
  const change = useCallback((next: ShortcutChanges) => {
    keepSettings({ shortcuts: next });
    setChanges(next);
  }, []);
  return { change, changes, keymap };
}

export type Shortcuts = ReturnType<typeof useShortcuts>;
