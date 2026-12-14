import { formatShortcut } from "@ui-sdk/core";
import { automationValueShortcuts } from "@/lib/models/arrangement/automation-control";
import { stretchShortcuts } from "@/lib/models/arrangement/automation-gestures";
import { automationShortcuts } from "@/lib/models/arrangement/automation-lane";
import {
  clipShortcuts,
  timeShortcuts,
} from "@/lib/models/arrangement/clip-gestures";
import { clipViewShortcuts } from "@/lib/models/arrangement/clip-panel";
import {
  drawShortcuts,
  gridShortcuts,
  lockShortcuts,
} from "@/lib/models/arrangement/grid-menu";
import { locatorShortcuts } from "@/lib/models/arrangement/locators";
import { noteShortcuts } from "@/lib/models/arrangement/note-menu";
import { selectionShortcuts } from "@/lib/models/arrangement/selection-gestures";
import {
  compShortcuts,
  takeShortcuts,
} from "@/lib/models/arrangement/take-gestures";
import { trackShortcuts } from "@/lib/models/arrangement/track-gestures";
import { transportShortcuts } from "@/lib/models/arrangement/transport-keys";
import { viewShortcuts } from "@/lib/models/arrangement/view-keys";
import { historyShortcuts } from "@/lib/models/history";

/** A command and the keys that run it, alternatives apart by a space: `"Delete Backspace"`. */
export interface Shortcut {
  keys: string;
  name: string;
}

/** Commands of one kind, as the list of shortcuts shows them. */
export interface ShortcutGroup {
  name: string;
  shortcuts: readonly Shortcut[];
}

/** The timeline's zoom keys, which take no Cmd or Ctrl: the browser keeps Cmd+= for its own zoom. */
const zoomShortcuts = { in: "= +", out: "- _" } as const;

/**
 * The workstation's own keys, beside the arrangement's: each command's keys
 * declared once, for what answers them and for the list. A new track is
 * Ctrl+T on every system, as Chrome keeps Cmd+T for its tabs.
 */
export const appShortcuts = {
  audioTrack: "ctrl+t",
  clipView: "mod+alt+3",
  deviceView: "mod+alt+4",
  export: "mod+shift+r",
  library: "mod+alt+b",
  loopSelection: "mod+l",
  midiTrack: "ctrl+shift+t",
  mixer: "mod+alt+m",
  open: "mod+o",
  returnTrack: "mod+alt+t",
  save: "mod+s",
  saveAs: "mod+shift+s",
  settings: "mod+shift+,",
} as const;

/** A command of the workstation's own. */
export type AppCommand = keyof typeof appShortcuts;

/** Some of the workstation's commands with their names, in the names' order. */
const own = (names: Partial<Record<AppCommand, string>>): Shortcut[] =>
  Object.entries(names).map(([id, name]) => ({
    keys: appShortcuts[id as AppCommand],
    name: name as string,
  }));

/** Each command of a map with its name, in the names' order: every command of the map needs one. */
function named<K extends string>(
  map: Readonly<Record<K, string>>,
  names: Readonly<Record<K, string>>
): Shortcut[] {
  return (Object.keys(names) as K[]).map((id) => ({
    keys: map[id],
    name: names[id],
  }));
}

/**
 * Every key the workstation answers, by what it does: the arrangement's, as
 * its parts declare them, and the workstation's own. What the list of
 * shortcuts in the settings shows (KEY-035).
 */
export const SHORTCUT_GROUPS: readonly ShortcutGroup[] = [
  {
    name: "Transport",
    shortcuts: [
      ...named(transportShortcuts, {
        play: "Play or stop",
        start: "Go to the start",
        end: "Go to the end",
        record: "Record",
        loop: "Loop on or off",
        metronome: "Metronome on or off",
        countIn: "Count-in on or off",
        automationArm: "Automation arm on or off",
      }),
      ...own({ loopSelection: "Loop the selection" }),
    ],
  },
  {
    name: "Edit",
    shortcuts: [
      ...named(historyShortcuts, { undo: "Undo", redo: "Redo" }),
      ...named(selectionShortcuts, {
        all: "Select all",
        clear: "Clear the selection",
      }),
    ],
  },
  {
    name: "Clips",
    shortcuts: named(clipShortcuts, {
      cut: "Cut",
      copy: "Copy",
      paste: "Paste",
      duplicate: "Duplicate",
      split: "Split at the cursor",
      consolidate: "Consolidate",
      rename: "Rename",
      reverse: "Reverse",
      fade: "Fade the edges",
      unfade: "Take the fades off",
      activate: "Deactivate or activate",
      remove: "Delete",
    }),
  },
  {
    name: "Time",
    shortcuts: named(timeShortcuts, {
      cut: "Cut the time",
      copy: "Copy the time",
      paste: "Paste the time",
      duplicate: "Duplicate the time",
      insert: "Insert silence",
      remove: "Delete the time",
    }),
  },
  {
    name: "Tracks",
    shortcuts: [
      ...own({
        audioTrack: "New audio track",
        midiTrack: "New MIDI track",
        returnTrack: "New return track",
      }),
      ...named(trackShortcuts, {
        arm: "Arm",
        solo: "Solo",
        mute: "Mute",
        fold: "Fold",
        unfoldAll: "Unfold every track",
        fit: "Fit the tracks to the view",
        automation: "Show the automation",
        takes: "Show the takes",
        insertTake: "Insert a take lane",
        up: "Move up",
        down: "Move down",
        group: "Group",
        ungroup: "Ungroup",
        duplicate: "Duplicate",
        rename: "Rename",
        remove: "Delete",
      }),
    ],
  },
  {
    name: "Grid",
    shortcuts: [
      ...named(gridShortcuts, {
        narrower: "Narrow the grid",
        wider: "Widen the grid",
        triplets: "Triplets",
        snap: "Snap to the grid",
      }),
      ...named(drawShortcuts, { draw: "Draw mode" }),
      ...named(lockShortcuts, { lock: "Lock the automation to its place" }),
    ],
  },
  {
    name: "Locators",
    shortcuts: named(locatorShortcuts, {
      mark: "Add a locator",
      previous: "Previous locator",
      next: "Next locator",
    }),
  },
  {
    name: "View",
    shortcuts: [
      ...named(zoomShortcuts, { in: "Zoom in", out: "Zoom out" }),
      ...named(viewShortcuts, {
        selection: "Zoom to the selection",
        back: "Zoom back",
      }),
      ...named(clipViewShortcuts, {
        open: "Open the clip view",
        back: "Close the clip view",
      }),
      ...own({
        clipView: "Show or hide the clip view",
        deviceView: "Show or hide the devices",
        mixer: "Show or hide the mixer",
        library: "Show or hide the library",
      }),
    ],
  },
  {
    name: "Notes",
    shortcuts: named(noteShortcuts, {
      quantize: "Quantize",
      split: "Split",
      join: "Join",
      duplicate: "Duplicate",
      reverse: "Reverse",
      activate: "Deactivate or activate",
      insertTime: "Insert time",
      duplicateTime: "Duplicate the time",
      deleteTime: "Delete the time",
    }),
  },
  {
    name: "Automation",
    shortcuts: [
      ...named(automationValueShortcuts, { value: "Change the value" }),
      ...named(stretchShortcuts, {
        cut: "Cut the points",
        copy: "Copy the points",
        paste: "Paste the points",
        duplicate: "Duplicate the points",
        erase: "Erase the points",
      }),
      ...named(automationShortcuts, {
        clear: "Clear the lane",
        hide: "Hide the lane",
      }),
    ],
  },
  {
    name: "Takes",
    shortcuts: [
      ...named(takeShortcuts, {
        audition: "Audition",
        up: "Move up",
        down: "Move down",
        duplicate: "Duplicate",
        rename: "Rename",
        remove: "Delete",
      }),
      ...named(compShortcuts, {
        comp: "Comp the selection",
        previous: "Previous take",
        next: "Next take",
      }),
    ],
  },
  {
    name: "Project",
    shortcuts: own({
      open: "Open a project",
      save: "Save",
      saveAs: "Save as",
      export: "Export",
      settings: "Settings",
    }),
  },
];

/** The keys of a shortcut, each alternative as this platform writes it: ⌘ on a Mac, Ctrl elsewhere. */
export const keysOf = (keys: string) =>
  keys
    .split(" ")
    .filter(Boolean)
    .map((each) => formatShortcut(each));
