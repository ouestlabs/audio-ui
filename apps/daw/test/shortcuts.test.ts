import { describe, expect, test } from "bun:test";
import {
  appShortcuts,
  type CommandId,
  changed,
  DEFAULTS,
  keymapWith,
  keysFor,
  keysOf,
  keysPressed,
  SHORTCUT_GROUPS,
  takenBy,
} from "@/lib/daw/shortcuts";

/** The keys the list gives a command of a group. */
const keysNamed = (group: string, name: string) => {
  const found = SHORTCUT_GROUPS.find(
    (each) => each.name === group
  )?.shortcuts.find((shortcut) => shortcut.name === name);
  return found?.id ? keysFor(DEFAULTS, found.id) : found?.keys;
};

/** Every command's id the list holds. */
const LISTED = SHORTCUT_GROUPS.flatMap((group) =>
  group.shortcuts.flatMap(({ id }) => (id ? [id] : []))
);

describe("the list of shortcuts", () => {
  test("names every command once in its group, each with keys but the one that starts with none", () => {
    for (const group of SHORTCUT_GROUPS) {
      const names = group.shortcuts.map((shortcut) => shortcut.name);
      expect(new Set(names).size).toBe(names.length);
    }
    expect(LISTED.filter((id) => keysFor(DEFAULTS, id) === "")).toStrictEqual([
      "app.detailView",
    ]);
  });

  test("holds every command, once", () => {
    const every = Object.entries(DEFAULTS).flatMap(([group, commands]) =>
      Object.keys(commands).map((command) => `${group}.${command}`)
    );
    expect([...LISTED].sort()).toStrictEqual(every.sort() as CommandId[]);
    expect(Object.keys(DEFAULTS.app)).toStrictEqual(Object.keys(appShortcuts));
  });

  test("writes each alternative of a key", () => {
    expect(keysOf("Delete Backspace")).toHaveLength(2);
  });
});

describe("KEY rules the list holds", () => {
  test("KEY-001 Space plays or stops", () => {
    expect(keysNamed("Transport", "Play or stop")).toContain("Space");
  });
  test("KEY-002 Shift+Space plays on from where it stopped", () => {
    expect(keysNamed("Transport", "Play on from where it stopped")).toContain(
      "Shift+Space"
    );
  });
  test("KEY-003 Home goes to the start", () => {
    expect(keysNamed("Transport", "Go to the start")).toBe("Home");
  });
  test("KEY-004 Cmd+L loops the selection", () => {
    expect(keysNamed("Transport", "Loop the selection")).toBe("mod+l");
  });
  test("KEY-005 undo and redo", () => {
    expect(keysNamed("Edit", "Undo")).toBe("mod+z");
    expect(keysNamed("Edit", "Redo")).toContain("mod+shift+z");
  });
  test("KEY-006 to KEY-008 Ctrl+T, Ctrl+Shift+T and Cmd+Option+T make tracks", () => {
    expect(keysNamed("Tracks", "New audio track")).toBe("ctrl+t");
    expect(keysNamed("Tracks", "New MIDI track")).toBe("ctrl+shift+t");
    expect(keysNamed("Tracks", "New return track")).toBe("mod+alt+t");
  });
  test("KEY-009 Cmd+R renames a clip, a track or a take, as F2 does", () => {
    expect(keysNamed("Clips", "Rename")).toBe("F2 Mod+R");
    expect(keysNamed("Tracks", "Rename")).toBe("F2 Mod+R");
    expect(keysNamed("Takes", "Rename")).toBe("F2 Mod+R");
  });
  test("KEY-010 S solos", () => {
    expect(keysNamed("Tracks", "Solo")).toBe("S");
  });
  test("KEY-011 0 deactivates the clips", () => {
    expect(keysNamed("Clips", "Deactivate or activate")).toBe("0");
  });
  test("KEY-012 Delete and Backspace delete", () => {
    expect(keysNamed("Clips", "Delete")).toBe("Delete Backspace");
  });
  test("KEY-013 Cmd+E splits", () => {
    expect(keysNamed("Clips", "Split at the cursor")).toBe("Mod+E");
  });
  test("KEY-014 Cmd+D duplicates", () => {
    expect(keysNamed("Clips", "Duplicate")).toBe("Mod+D");
  });
  test("KEY-015 Cmd+A selects all", () => {
    expect(keysNamed("Edit", "Select all")).toBe("Mod+A");
  });
  test("KEY-016 Cmd+1 to Cmd+4 set the grid", () => {
    expect(keysNamed("Grid", "Narrow the grid")).toBe("Mod+1");
    expect(keysNamed("Grid", "Widen the grid")).toBe("Mod+2");
    expect(keysNamed("Grid", "Triplets")).toBe("Mod+3");
    expect(keysNamed("Grid", "Snap to the grid")).toBe("Mod+4");
  });
  test("KEY-017 = and - zoom in and out, the browser keeping Cmd+=", () => {
    expect(keysNamed("View", "Zoom in")).toContain("=");
    expect(keysNamed("View", "Zoom out")).toContain("-");
  });
  test("KEY-018 Z and X zoom to the selection and back", () => {
    expect(keysNamed("View", "Zoom to the selection")).toBe("Z");
    expect(keysNamed("View", "Zoom back")).toBe("X");
  });
  test("KEY-019 U folds, Option+U unfolds all", () => {
    expect(keysNamed("Tracks", "Fold")).toBe("U");
    expect(keysNamed("Tracks", "Unfold every track")).toBe("Alt+U");
  });
  test("KEY-020, KEY-021 and KEY-023 show or hide the panels", () => {
    expect(keysNamed("View", "Show or hide the mixer")).toBe("mod+alt+m");
    expect(keysNamed("View", "Show or hide the library")).toBe("mod+alt+b");
    expect(keysNamed("View", "Show or hide the clip view")).toBe("mod+alt+3");
    expect(keysNamed("View", "Show or hide the devices")).toBe("mod+alt+4");
  });
  test("KEY-024 Cmd+Shift+R exports", () => {
    expect(keysNamed("Project", "Export")).toBe("mod+shift+r");
  });
  test("KEY-025 Cmd+I inserts silence", () => {
    expect(keysNamed("Time", "Insert silence")).toBe("Mod+I");
  });
  test("KEY-026 Cmd+Shift+Delete deletes the time", () => {
    expect(keysNamed("Time", "Delete the time")).toContain("Mod+Shift+Delete");
  });
  test("KEY-027 A shows the automation", () => {
    expect(keysNamed("Tracks", "Show the automation")).toBe("A");
  });
  test("KEY-028 M adds a locator", () => {
    expect(keysNamed("Locators", "Add a locator")).toBe("M");
  });
  test("KEY-029 Option+Left and Right jump between locators", () => {
    expect(keysNamed("Locators", "Previous locator")).toContain(
      "Alt+ArrowLeft"
    );
    expect(keysNamed("Locators", "Next locator")).toContain("Alt+ArrowRight");
  });
  test("KEY-031 copy, cut, paste and consolidate", () => {
    expect(keysNamed("Clips", "Copy")).toBe("Mod+C");
    expect(keysNamed("Clips", "Cut")).toBe("Mod+X");
    expect(keysNamed("Clips", "Paste")).toBe("Mod+V");
    expect(keysNamed("Clips", "Consolidate")).toBe("Mod+J");
  });
  test("KEY-032 Cmd+O, Cmd+S and Cmd+Shift+S open and save", () => {
    expect(keysNamed("Project", "Open a project")).toBe("mod+o");
    expect(keysNamed("Project", "Save")).toBe("mod+s");
    expect(keysNamed("Project", "Save as")).toBe("mod+shift+s");
  });
  test("KEY-034 F9 records", () => {
    expect(keysNamed("Transport", "Record")).toBe("F9");
  });
  test("KEY-035 Cmd+Shift+Comma opens the settings", () => {
    expect(keysNamed("Project", "Settings")).toBe("mod+shift+,");
  });
});

describe("KEY-035 the keys the user gives", () => {
  test("are kept only where they differ, and gone once they do not", () => {
    const once = changed({}, "clips.split", "Mod+K");
    expect(once).toStrictEqual({ "clips.split": "Mod+K" });
    expect(keysFor(keymapWith(once), "clips.split")).toBe("Mod+K");
    expect(changed(once, "clips.split", "Mod+E")).toStrictEqual({});
  });

  test("are refused when another command answers them in the same place", () => {
    expect(takenBy(DEFAULTS, "clips.split", "Mod+J")?.name).toBe("Consolidate");
    expect(takenBy(DEFAULTS, "app.mixer", "Mod+J")?.name).toBe("Consolidate");
    expect(takenBy(DEFAULTS, "clips.split", "Space")?.name).toBe(
      "Play or stop"
    );
    // A part's own keys, which no one can change.
    expect(takenBy(DEFAULTS, "clips.split", "=")?.name).toBe("Zoom in");
    // Given to another since: its own again only once the other has others.
    const moved = keymapWith({
      "transport.loop": "K",
      "transport.metronome": "L",
    });
    expect(takenBy(moved, "transport.loop", "L")?.name).toBe(
      "Metronome on or off"
    );
  });

  test("are taken when no place hears both, or both had them from the start", () => {
    // A note's and a clip's.
    expect(takenBy(DEFAULTS, "notes.quantize", "Mod+G")).toBeUndefined();
    expect(takenBy(DEFAULTS, "comp.comp", "Enter")).toBeUndefined();
    expect(takenBy(DEFAULTS, "clips.split", "Mod+K")).toBeUndefined();
    expect(takenBy(DEFAULTS, "clips.split", "Mod+E")).toBeUndefined();
  });
});

describe("the keys pressed", () => {
  const pressed = (key: string, init: KeyboardEventInit = {}) =>
    keysPressed({
      altKey: false,
      code: "",
      ctrlKey: false,
      key,
      metaKey: false,
      shiftKey: false,
      ...init,
    } as KeyboardEvent);

  test("are a shortcut as a command takes it", () => {
    expect(pressed("k", { code: "KeyK", ctrlKey: true })).toBe("Mod+K");
    expect(pressed("K", { code: "KeyK", shiftKey: true })).toBe("Shift+K");
    expect(pressed(" ", { code: "Space" })).toBe("Space");
    expect(pressed("F5", { code: "F5" })).toBe("F5");
    expect(pressed("ArrowUp", { altKey: true, code: "ArrowUp" })).toBe(
      "Alt+ArrowUp"
    );
    expect(pressed("Tab", { code: "Tab", shiftKey: true })).toBe("Shift+Tab");
  });

  test("are read by where they sit when a key held writes another character", () => {
    expect(pressed("ƒ", { altKey: true, code: "KeyF" })).toBe("Alt+F");
    expect(pressed("!", { code: "Digit1", shiftKey: true })).toBe("Shift+1");
    expect(pressed("<", { code: "Comma", ctrlKey: true, shiftKey: true })).toBe(
      "Mod+Shift+,"
    );
  });

  test("are none while only a key held with another is down, and refused when they move about", () => {
    expect(pressed("Shift", { shiftKey: true })).toBeUndefined();
    expect(pressed("Enter")).toBeNull();
    expect(pressed("ArrowLeft", { shiftKey: true })).toBeNull();
    expect(pressed("Tab")).toBeNull();
  });
});
