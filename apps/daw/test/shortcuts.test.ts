import { describe, expect, test } from "bun:test";
import { appShortcuts, keysOf, SHORTCUT_GROUPS } from "@/lib/daw/shortcuts";

/** The keys the list gives a command of a group. */
const keysFor = (group: string, name: string) =>
  SHORTCUT_GROUPS.find((each) => each.name === group)?.shortcuts.find(
    (shortcut) => shortcut.name === name
  )?.keys;

describe("the list of shortcuts", () => {
  test("names every command once in its group, each with keys", () => {
    for (const group of SHORTCUT_GROUPS) {
      const names = group.shortcuts.map((shortcut) => shortcut.name);
      expect(new Set(names).size).toBe(names.length);
      for (const shortcut of group.shortcuts) {
        expect(keysOf(shortcut.keys).length).toBeGreaterThan(0);
      }
    }
  });

  test("holds every key of the workstation's own, once", () => {
    const listed = SHORTCUT_GROUPS.flatMap((group) =>
      group.shortcuts.map((shortcut) => shortcut.keys)
    );
    for (const keys of Object.values(appShortcuts)) {
      expect(listed.filter((each) => each === keys)).toHaveLength(1);
    }
  });

  test("writes each alternative of a key", () => {
    expect(keysOf("Delete Backspace")).toHaveLength(2);
  });
});

describe("KEY rules the list holds", () => {
  test("KEY-001 Space plays or stops", () => {
    expect(keysFor("Transport", "Play or stop")).toBe("Space");
  });
  test("KEY-003 Home goes to the start", () => {
    expect(keysFor("Transport", "Go to the start")).toBe("Home");
  });
  test("KEY-004 Cmd+L loops the selection", () => {
    expect(keysFor("Transport", "Loop the selection")).toBe("mod+l");
  });
  test("KEY-005 undo and redo", () => {
    expect(keysFor("Edit", "Undo")).toBe("mod+z");
    expect(keysFor("Edit", "Redo")).toContain("mod+shift+z");
  });
  test("KEY-006 to KEY-008 Ctrl+T, Ctrl+Shift+T and Cmd+Option+T make tracks", () => {
    expect(keysFor("Tracks", "New audio track")).toBe("ctrl+t");
    expect(keysFor("Tracks", "New MIDI track")).toBe("ctrl+shift+t");
    expect(keysFor("Tracks", "New return track")).toBe("mod+alt+t");
  });
  test("KEY-010 S solos", () => {
    expect(keysFor("Tracks", "Solo")).toBe("S");
  });
  test("KEY-011 0 deactivates the clips", () => {
    expect(keysFor("Clips", "Deactivate or activate")).toBe("0");
  });
  test("KEY-012 Delete and Backspace delete", () => {
    expect(keysFor("Clips", "Delete")).toBe("Delete Backspace");
  });
  test("KEY-013 Cmd+E splits", () => {
    expect(keysFor("Clips", "Split at the cursor")).toBe("Mod+E");
  });
  test("KEY-014 Cmd+D duplicates", () => {
    expect(keysFor("Clips", "Duplicate")).toBe("Mod+D");
  });
  test("KEY-015 Cmd+A selects all", () => {
    expect(keysFor("Edit", "Select all")).toBe("Mod+A");
  });
  test("KEY-016 Cmd+1 to Cmd+4 set the grid", () => {
    expect(keysFor("Grid", "Narrow the grid")).toBe("Mod+1");
    expect(keysFor("Grid", "Widen the grid")).toBe("Mod+2");
    expect(keysFor("Grid", "Triplets")).toBe("Mod+3");
    expect(keysFor("Grid", "Snap to the grid")).toBe("Mod+4");
  });
  test("KEY-017 = and - zoom in and out, the browser keeping Cmd+=", () => {
    expect(keysFor("View", "Zoom in")).toContain("=");
    expect(keysFor("View", "Zoom out")).toContain("-");
  });
  test("KEY-018 Z and X zoom to the selection and back", () => {
    expect(keysFor("View", "Zoom to the selection")).toBe("Z");
    expect(keysFor("View", "Zoom back")).toBe("X");
  });
  test("KEY-019 U folds, Option+U unfolds all", () => {
    expect(keysFor("Tracks", "Fold")).toBe("U");
    expect(keysFor("Tracks", "Unfold every track")).toBe("Alt+U");
  });
  test("KEY-020, KEY-021 and KEY-023 show or hide the panels", () => {
    expect(keysFor("View", "Show or hide the mixer")).toBe("mod+alt+m");
    expect(keysFor("View", "Show or hide the library")).toBe("mod+alt+b");
    expect(keysFor("View", "Show or hide the clip view")).toBe("mod+alt+3");
    expect(keysFor("View", "Show or hide the devices")).toBe("mod+alt+4");
  });
  test("KEY-024 Cmd+Shift+R exports", () => {
    expect(keysFor("Project", "Export")).toBe("mod+shift+r");
  });
  test("KEY-025 Cmd+I inserts silence", () => {
    expect(keysFor("Time", "Insert silence")).toBe("Mod+I");
  });
  test("KEY-026 Cmd+Shift+Delete deletes the time", () => {
    expect(keysFor("Time", "Delete the time")).toContain("Mod+Shift+Delete");
  });
  test("KEY-027 A shows the automation", () => {
    expect(keysFor("Tracks", "Show the automation")).toBe("A");
  });
  test("KEY-028 M adds a locator", () => {
    expect(keysFor("Locators", "Add a locator")).toBe("M");
  });
  test("KEY-029 Option+Left and Right jump between locators", () => {
    expect(keysFor("Locators", "Previous locator")).toContain("Alt+ArrowLeft");
    expect(keysFor("Locators", "Next locator")).toContain("Alt+ArrowRight");
  });
  test("KEY-031 copy, cut, paste and consolidate", () => {
    expect(keysFor("Clips", "Copy")).toBe("Mod+C");
    expect(keysFor("Clips", "Cut")).toBe("Mod+X");
    expect(keysFor("Clips", "Paste")).toBe("Mod+V");
    expect(keysFor("Clips", "Consolidate")).toBe("Mod+J");
  });
  test("KEY-032 Cmd+O, Cmd+S and Cmd+Shift+S open and save", () => {
    expect(keysFor("Project", "Open a project")).toBe("mod+o");
    expect(keysFor("Project", "Save")).toBe("mod+s");
    expect(keysFor("Project", "Save as")).toBe("mod+shift+s");
  });
  test("KEY-034 F9 records", () => {
    expect(keysFor("Transport", "Record")).toBe("F9");
  });
  test("KEY-035 Cmd+Shift+Comma opens the settings", () => {
    expect(keysFor("Project", "Settings")).toBe("mod+shift+,");
  });
});
