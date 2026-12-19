import {
  ariaKeyshortcuts,
  formatShortcut,
  matchesShortcut,
} from "@ui-sdk/core";
import { automationValueShortcuts } from "@/lib/models/arrangement/automation-control";
import { arrangementShortcuts } from "@/lib/models/arrangement/shortcuts";
import { historyShortcuts } from "@/lib/models/history";

/**
 * The workstation's own keys, beside the arrangement's: each command's keys
 * declared once, for what answers them and for the list. A new track is
 * Ctrl+T on every system, as Chrome keeps Cmd+T for its tabs.
 */
export const appShortcuts = {
  audioTrack: "ctrl+t",
  clipView: "mod+alt+3",
  // Shift+Tab in the reference (KEY-022), which moves the focus back here: none until the user gives it some.
  detailView: "",
  deviceView: "mod+alt+4",
  export: "mod+shift+r",
  // Ctrl on every system, as the reference has it.
  follow: "ctrl+shift+f",
  library: "mod+alt+b",
  loopSelection: "mod+l",
  midiTrack: "ctrl+shift+t",
  mixer: "mod+alt+m",
  open: "mod+o",
  returnTrack: "mod+alt+t",
  save: "mod+s",
  saveAs: "mod+shift+s",
  sequencerTrack: "ctrl+alt+shift+t",
  settings: "mod+shift+,",
} as const;

/** A command of the workstation's own. */
export type AppCommand = keyof typeof appShortcuts;

/**
 * The keys of every command, before the user's changes: the arrangement's as
 * its parts declare them, but where a page of its own can answer more. Cmd+R
 * renames where F2 does (KEY-009).
 */
const DEFAULT_KEYS = {
  ...arrangementShortcuts,
  app: appShortcuts,
  clips: { ...arrangementShortcuts.clips, rename: "F2 Mod+R" },
  history: historyShortcuts,
  takes: { ...arrangementShortcuts.takes, rename: "F2 Mod+R" },
  tracks: { ...arrangementShortcuts.tracks, rename: "F2 Mod+R" },
  transport: arrangementShortcuts.transport,
} as const;

type Group = keyof typeof DEFAULT_KEYS;

/** The keys of every command as the user has them, by group: alternatives apart by a space, none when empty. */
export type Keymap = {
  readonly [G in Group]: Readonly<
    Record<keyof (typeof DEFAULT_KEYS)[G], string>
  >;
};

/** A command, by its group and its name in it: `clips.split`. */
export type CommandId = {
  [G in Group]: `${G}.${Extract<keyof (typeof DEFAULT_KEYS)[G], string>}`;
}[Group];

/** The keys the user gave commands in place of theirs, by their ids: what the settings keep. */
export type ShortcutChanges = Readonly<Partial<Record<CommandId, string>>>;

/** The keys of every command, with the user's changes. */
export const keymapWith = (changes: ShortcutChanges) =>
  Object.fromEntries(
    Object.entries(DEFAULT_KEYS).map(([group, commands]) => [
      group,
      Object.fromEntries(
        Object.entries(commands).map(([command, keys]) => [
          command,
          changes[`${group}.${command}` as CommandId] ?? keys,
        ])
      ),
    ])
  ) as Keymap;

const groupOf = (id: CommandId) => id.split(".")[0] as Group;

/** The keys a map gives a command. */
export function keysFor(keymap: Keymap, id: CommandId) {
  const [group, command] = id.split(".") as [Group, string];
  return (keymap[group] as Readonly<Record<string, string>>)[command] ?? "";
}

/** The keys of every command with none changed. */
export const DEFAULTS = keymapWith({});

/** The changes once a command has `keys`: one given its own again is no change. */
export function changed(
  changes: ShortcutChanges,
  id: CommandId,
  keys: string
): ShortcutChanges {
  const { [id]: _was, ...others } = changes;
  return keys === keysFor(DEFAULTS, id) ? others : { ...others, [id]: keys };
}

/** A row of the list: a command, whose keys the user can change, or a part's own keys. */
export type Shortcut =
  | { id: CommandId; keys?: undefined; name: string }
  | { id?: undefined; keys: string; name: string };

/** Commands of one kind, as the list of shortcuts shows them. */
export interface ShortcutGroup {
  name: string;
  shortcuts: readonly Shortcut[];
}

/** Some of the workstation's commands with their names, in the names' order. */
const own = (names: Partial<Record<AppCommand, string>>): Shortcut[] =>
  Object.entries(names).map(([command, name]) => ({
    id: `app.${command as AppCommand}`,
    name,
  }));

/** Each command of a group with its name, in the names' order: every command of the group needs one. */
const named = <G extends Group>(
  group: G,
  names: Readonly<Record<keyof (typeof DEFAULT_KEYS)[G], string>>
): Shortcut[] =>
  Object.entries<string>(names).map(([command, name]) => ({
    id: `${group}.${command}` as CommandId,
    name,
  }));

/**
 * Every key the workstation answers, by what it does: the arrangement's, as
 * its parts declare them, and the workstation's own. What the list of
 * shortcuts in the settings shows (KEY-035): a row with an `id` is a command
 * the user can give other keys, one with `keys` a part's own, always these.
 */
export const SHORTCUT_GROUPS: readonly ShortcutGroup[] = [
  {
    name: "Transport",
    shortcuts: [
      ...named("transport", {
        play: "Play or stop",
        resume: "Play on from where it stopped",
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
      ...named("history", { undo: "Undo", redo: "Redo" }),
      ...named("selection", {
        all: "Select all",
        clear: "Clear the selection",
      }),
    ],
  },
  {
    name: "Clips",
    shortcuts: named("clips", {
      insertNotes: "Insert a MIDI clip",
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
    shortcuts: named("time", {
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
        sequencerTrack: "New sequencer track",
        returnTrack: "New return track",
      }),
      ...named("tracks", {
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
      ...named("grid", {
        narrower: "Narrow the grid",
        wider: "Widen the grid",
        triplets: "Triplets",
        snap: "Snap to the grid",
      }),
      ...named("draw", { draw: "Draw mode" }),
      ...named("lock", { lock: "Lock the automation to its place" }),
    ],
  },
  {
    name: "Locators",
    shortcuts: named("locators", {
      mark: "Add a locator",
      previous: "Previous locator",
      next: "Next locator",
    }),
  },
  {
    name: "View",
    shortcuts: [
      { keys: "= +", name: "Zoom in" },
      { keys: "- _", name: "Zoom out" },
      ...named("view", {
        selection: "Zoom to the selection",
        back: "Zoom back",
      }),
      ...named("clipView", {
        open: "Open the clip view",
        back: "Close the clip view",
      }),
      ...own({
        clipView: "Show or hide the clip view",
        deviceView: "Show or hide the devices",
        detailView: "Switch between the clip view and the devices",
        mixer: "Show or hide the mixer",
        library: "Show or hide the library",
        follow: "Follow the playhead, or stop following it",
      }),
    ],
  },
  {
    name: "Notes",
    shortcuts: named("notes", {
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
      { keys: automationValueShortcuts.value, name: "Change the value" },
      ...named("stretch", {
        cut: "Cut the points",
        copy: "Copy the points",
        paste: "Paste the points",
        duplicate: "Duplicate the points",
        erase: "Erase the points",
      }),
      ...named("automation", {
        clear: "Clear the lane",
        hide: "Hide the lane",
      }),
    ],
  },
  {
    name: "Takes",
    shortcuts: [
      ...named("takes", {
        audition: "Audition",
        up: "Move up",
        down: "Move down",
        duplicate: "Duplicate",
        rename: "Rename",
        remove: "Delete",
      }),
      ...named("comp", {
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

/** Where a command's keys are heard: two commands are apart when no place hears both. */
type Place =
  | "automation lanes"
  | "automation names"
  | "clip view"
  | "lanes"
  | "names"
  | "take names";

const ARRANGEMENT: readonly Place[] = [
  "automation lanes",
  "automation names",
  "lanes",
  "names",
  "take names",
];
const PAGE: readonly Place[] = [...ARRANGEMENT, "clip view"];

const PLACES: Readonly<Record<Group, readonly Place[]>> = {
  app: PAGE,
  automation: ["automation names"],
  clips: ["lanes"],
  clipView: ["clip view", "lanes"],
  comp: ["lanes"],
  draw: PAGE,
  grid: PAGE,
  history: PAGE,
  locators: ARRANGEMENT,
  lock: ARRANGEMENT,
  notes: ["clip view"],
  selection: ARRANGEMENT,
  stretch: ["automation lanes"],
  takes: ["take names"],
  time: ["automation lanes", "lanes"],
  tracks: ["lanes", "names"],
  transport: PAGE,
  view: ARRANGEMENT,
};

/** The commands of a track heard on its name alone, where the others are heard over its lane too. */
const ON_NAMES: ReadonlySet<CommandId> = new Set([
  "tracks.down",
  "tracks.duplicate",
  "tracks.mute",
  "tracks.remove",
  "tracks.rename",
  "tracks.up",
]);

const placesOf = ({ id }: Shortcut): readonly Place[] => {
  if (id === undefined) {
    return PAGE;
  }
  return ON_NAMES.has(id) ? ["names"] : PLACES[groupOf(id)];
};

/** Each alternative of a shortcut, as the keys it is on this platform. */
const chords = (keys: string) =>
  keys
    .split(" ")
    .filter(Boolean)
    .map((each) => ariaKeyshortcuts(each));

const meet = (keys: string, others: string) => {
  const held = new Set(chords(others));
  return chords(keys).some((each) => held.has(each));
};

/**
 * The command that already answers `keys` where `id` is heard, or none. Two
 * that answer the same keys from the start take turns, as Enter does: they
 * are not in each other's way.
 */
export function takenBy(
  keymap: Keymap,
  id: CommandId,
  keys: string
): Shortcut | undefined {
  const places = new Set(placesOf({ id, name: "" }));
  return SHORTCUT_GROUPS.flatMap((group) => group.shortcuts).find(
    (other) =>
      other.id !== id &&
      placesOf(other).some((place) => places.has(place)) &&
      meet(keys, other.id ? keysFor(keymap, other.id) : other.keys) &&
      !(
        other.id &&
        meet(keys, keysFor(DEFAULTS, other.id)) &&
        meet(keys, keysFor(DEFAULTS, id))
      )
  );
}

/** Keys held with another, which are no shortcut alone. */
const HELD = new Set([
  "Alt",
  "AltGraph",
  "CapsLock",
  "Control",
  "Dead",
  "Fn",
  "Meta",
  "Shift",
]);
/** Keys that move the focus, the cursor or what is selected, alone or with Shift: no command's. */
const MOVES = new Set([
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "Enter",
  "PageDown",
  "PageUp",
]);
/** The character on a key of punctuation, by where the key sits: Shift and Option write another. */
const PUNCTUATION: Readonly<Record<string, string>> = {
  Backquote: "`",
  Backslash: "\\",
  BracketLeft: "[",
  BracketRight: "]",
  Comma: ",",
  Equal: "=",
  Minus: "-",
  Period: ".",
  Quote: "'",
  Semicolon: ";",
  Slash: "/",
};
const LETTER_OR_DIGIT = /^(?:Key|Digit)(\w)$/;

/**
 * The shortcut a key pressed is, as a command takes it (`"Mod+Shift+K"`):
 * `null` for one no command can have, and nothing while only keys held with
 * another are down.
 */
export function keysPressed(event: KeyboardEvent): string | null | undefined {
  const { altKey, code, ctrlKey, key, metaKey, shiftKey } = event;
  if (HELD.has(key)) {
    return;
  }
  const modified = altKey || ctrlKey || metaKey;
  if (!modified && (MOVES.has(key) || (key === "Tab" && !shiftKey))) {
    return null;
  }
  const apple = ariaKeyshortcuts("Mod") === "Meta";
  const held = [
    ...((apple ? metaKey : ctrlKey) ? ["Mod"] : []),
    ...(apple && ctrlKey ? ["Ctrl"] : []),
    ...(!apple && metaKey ? ["Meta"] : []),
    ...(altKey ? ["Alt"] : []),
  ];
  const names = [
    LETTER_OR_DIGIT.exec(code)?.[1],
    PUNCTUATION[code],
    key === " " ? "Space" : key,
  ].filter((name) => name !== undefined);
  // The first that this very press answers, by where it sits, then by what it writes: that depends on the layout.
  return (
    names
      .map((name) => (name.length === 1 ? name.toUpperCase() : name))
      .flatMap((name) => [
        [...held, ...(shiftKey ? ["Shift"] : []), name].join("+"),
        [...held, name].join("+"),
      ])
      .find((keys) => matchesShortcut(event, keys)) ?? null
  );
}

/** The keys of a shortcut, each alternative as this platform writes it: ⌘ on a Mac, Ctrl elsewhere. */
export const keysOf = (keys: string) =>
  keys
    .split(" ")
    .filter(Boolean)
    .map((each) => formatShortcut(each));
