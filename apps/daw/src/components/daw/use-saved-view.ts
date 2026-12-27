import { useEffect, useState } from "react";
import type { DeviceWindows } from "@/components/audio-ui/track-chain";
import type { ExportSettings } from "@/lib/daw/export";

/**
 * How the workstation is laid out, kept in this browser beside the project
 * (PRJ-001): what is folded, open and picked. It is no part of the document:
 * nothing here is a step of undo, or goes out with the project.
 *
 * It goes in local storage, written at once, so a reload right after a fold
 * finds it.
 */
const KEY = "audio-ui-daw:view";

export interface SavedView {
  deviceWindows: DeviceWindows;
  exportSettings: ExportSettings;
  libraryOpen: boolean;
  libraryShelf: number;
  panelFolded: boolean;
  panelView: "clip" | "devices" | "mixer";
}

let view: Partial<SavedView> | null = null;

/** What is kept, read once: a browser that refuses storage keeps nothing, and the view opens as new. */
function readView(): Partial<SavedView> {
  if (!view) {
    try {
      view = JSON.parse(
        localStorage.getItem(KEY) ?? "{}"
      ) as Partial<SavedView>;
    } catch {
      view = {};
    }
  }
  return view;
}

export function saveView(patch: Partial<SavedView>) {
  view = { ...readView(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(view));
  } catch {
    // Out of room or refused: the view just won't come back.
  }
}

/**
 * `useState` for a part of the view: it starts from what was kept, and keeps
 * every change. `accept` turns down what was kept, for a value that may no
 * longer hold.
 */
export function useSavedState<Key extends keyof SavedView>(
  key: Key,
  fallback: SavedView[Key],
  accept?: (value: SavedView[Key]) => boolean
) {
  const [value, setValue] = useState<SavedView[Key]>(() => {
    const kept = readView()[key] as SavedView[Key] | undefined;
    return kept !== undefined && (accept?.(kept) ?? true) ? kept : fallback;
  });
  useEffect(() => saveView({ [key]: value }), [key, value]);
  return [value, setValue] as const;
}
