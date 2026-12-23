import type { Glyph } from "@audio-ui/icons";
import {
  arrowDown,
  arrowUp,
  beat,
  chance,
  chevronDown,
  chevronUp,
  clock,
  duplicate,
  insertTime,
  invert,
  join,
  legato,
  note as noteGlyph,
  pitch,
  power,
  quantize,
  reverse,
  scale,
  select,
  sparkles,
  split,
  stretch,
  trash,
  velocity,
} from "@audio-ui/icons/glyphs";
import type { NoteCommands } from "../note-editor";
import type { ChangeOrigin } from "../parameter";
import { rollNotesOf, type Sequence } from "../sequence";
import type { KeysFor } from "../transport/keys";
import {
  glyphOf,
  ITEM_CLASS,
  itemOf,
  make,
  POPUP_CLASS,
  separator,
} from "./menu-parts";

/**
 * The keys of the notes' commands, on the panel of their bar while it shows
 * notes, as over the arrangement's clips: Shift makes a command the time's.
 * `Q` and `Mod+D` are the roll's own too, which takes them first on its
 * notes.
 */
export const noteShortcuts = {
  activate: "0",
  deleteTime: "Mod+Shift+Delete Mod+Shift+Backspace",
  duplicate: "Mod+D",
  duplicateTime: "Mod+Shift+D",
  insertTime: "Mod+I",
  join: "Mod+J",
  quantize: "Q",
  reverse: "R",
  split: "Mod+E",
} as const;

/** A command with its key. */
export type KeyedNoteCommand = keyof typeof noteShortcuts;

/** Runs a command with its key, on the notes selected, else every note. */
export function runNoteCommand(
  commands: NoteCommands,
  name: KeyedNoteCommand,
  origin: ChangeOrigin
) {
  switch (name) {
    case "activate":
    case "deleteTime":
    case "duplicateTime":
    case "insertTime":
    case "split":
      return commands[name](undefined, undefined, origin);
    default:
      return commands[name](undefined, origin);
  }
}

interface Entry {
  glyph: Glyph;
  label: string;
  /** What it does, on the notes selected, else every note. */
  run: (commands: NoteCommands, origin: ChangeOrigin) => unknown;
  /** Its key, if it has one. */
  shortcut?: KeyedNoteCommand;
}

/** An item that opens `entries` beside the menu. */
interface Sub {
  entries: readonly Entry[];
  glyph: Glyph;
  label: string;
  /** Whether its items need notes selected: the time they cover, or their pitches. */
  selected?: boolean;
}

const keyed = (name: KeyedNoteCommand, glyph: Glyph, label: string): Entry => ({
  glyph,
  label,
  run: (commands, origin) => runNoteCommand(commands, name, origin),
  shortcut: name,
});

/** Moves the notes out of the scale lit into it: off while none is lit. */
const FIT: Entry = {
  glyph: scale,
  label: "Fit to scale",
  run: (commands, origin) => commands.fit(undefined, origin),
};

/** The menu's items, in their order: `null` is a line between two groups. */
const MENU: readonly (Entry | Sub | null)[] = [
  keyed("quantize", quantize, "Quantize"),
  keyed("duplicate", duplicate, "Duplicate"),
  keyed("split", split, "Split at the playhead"),
  keyed("join", join, "Join"),
  {
    entries: [2, 3, 4].map((parts) => ({
      glyph: beat,
      label: `In ${parts}`,
      run: (commands, origin) => commands.chop(parts, undefined, origin),
    })),
    glyph: beat,
    label: "Chop",
  },
  null,
  {
    glyph: legato,
    label: "Legato",
    run: (commands, origin) => commands.legato(undefined, origin),
  },
  keyed("reverse", reverse, "Reverse"),
  {
    glyph: invert,
    label: "Invert",
    run: (commands, origin) => commands.invert(undefined, origin),
  },
  {
    entries: [
      { factor: 2, label: "Twice as long" },
      { factor: 0.5, label: "Half as long" },
    ].map(({ factor, label }) => ({
      glyph: stretch,
      label,
      run: (commands, origin) => commands.stretch(factor, undefined, origin),
    })),
    glyph: stretch,
    label: "Stretch",
  },
  {
    entries: [
      {
        glyph: arrowUp,
        label: "Up",
        run: (commands, origin) => commands.step(1, undefined, origin),
      },
      {
        glyph: arrowDown,
        label: "Down",
        run: (commands, origin) => commands.step(-1, undefined, origin),
      },
      {
        glyph: chevronUp,
        label: "Octave up",
        run: (commands, origin) => commands.octave(1, undefined, origin),
      },
      {
        glyph: chevronDown,
        label: "Octave down",
        run: (commands, origin) => commands.octave(-1, undefined, origin),
      },
      FIT,
    ],
    glyph: pitch,
    label: "Pitch",
  },
  null,
  {
    glyph: sparkles,
    label: "Humanize",
    run: (commands, origin) => commands.humanize(undefined, undefined, origin),
  },
  {
    glyph: velocity,
    label: "Ramp velocities",
    run: (commands, origin) =>
      commands.ramp(undefined, undefined, undefined, origin),
  },
  {
    entries: [1, 0.75, 0.5, 0.25].map((value) => ({
      glyph: chance,
      label: `${value * 100}%`,
      run: (commands, origin) => commands.chance(value, undefined, origin),
    })),
    glyph: chance,
    label: "Chance",
  },
  keyed("activate", power, "Deactivate"),
  null,
  {
    entries: [
      keyed("insertTime", insertTime, "Insert time"),
      keyed("duplicateTime", duplicate, "Duplicate time"),
      keyed("deleteTime", trash, "Delete time"),
    ],
    glyph: clock,
    label: "Time",
    selected: true,
  },
];

const PICKED = { source: "mouse" } as const;

/**
 * The items of the notes' menu, wherever it opens, the same in every view:
 * the commands of `commands` on the notes selected, else every
 * note, each with its key of `shortcuts`, and Select, which finds notes. Returns them, and
 * how to show them as the notes are: Activate in place of Deactivate while
 * every note it takes is off, the time's items off while no note is
 * selected, Fit to scale off while `lit` says no scale is lit, every item off
 * while there are no notes.
 */
export function noteCommandItems(
  commands: NoteCommands,
  notes: Sequence,
  lit: () => boolean,
  shortcuts: KeysFor<typeof noteShortcuts> = noteShortcuts
) {
  const every: HTMLElement[] = [];
  let fit: HTMLElement | undefined;
  const needSelection: HTMLElement[] = [];
  let activate: HTMLElement | undefined;
  const itemFor = (entry: Entry, value: string) => {
    const item = itemOf(
      entry,
      entry.shortcut ? shortcuts[entry.shortcut] : "",
      value,
      () => entry.run(commands, PICKED)
    );
    every.push(item);
    if (entry.shortcut === "activate") {
      activate = item;
    }
    if (entry === FIT) {
      fit = item;
    }
    return item;
  };
  const subFor = (sub: Sub, children: readonly Node[]) => {
    const trigger = make("ui-menu-sub-trigger", ITEM_CLASS, [
      glyphOf(sub.glyph),
      sub.label,
    ]);
    every.push(trigger);
    if (sub.selected) {
      needSelection.push(trigger);
    }
    return make("ui-menu-sub", "", [
      trigger,
      make("ui-menu-sub-content", POPUP_CLASS, children),
    ]);
  };
  const items = MENU.map((each, index) => {
    if (!each) {
      return separator();
    }
    if ("entries" in each) {
      return subFor(
        each,
        each.entries.map((entry, at) => itemFor(entry, `${index}-${at}`))
      );
    }
    return itemFor(each, String(index));
  });

  // Select: the notes of the pitches selected, those out of the scale, those deactivated.
  const sameItem = itemOf(
    { glyph: noteGlyph, label: "Same pitches" },
    "",
    "select-pitch",
    () => {
      const held = new Set(notes.selection());
      const pitches = rollNotesOf(notes)
        .filter((note) => held.has(String(note.id)))
        .map((note) => note.pitch % 12);
      commands.find({ pitch: [...new Set(pitches)] }, PICKED);
    }
  );
  const outItem = itemOf(
    { glyph: scale, label: "Out of the scale" },
    "",
    "select-out",
    () => commands.find({ scale: "out" }, PICKED)
  );
  const offItem = itemOf(
    { glyph: power, label: "Deactivated" },
    "",
    "select-off",
    () => commands.find({ active: false }, PICKED)
  );
  every.push(sameItem, outItem, offItem);
  needSelection.push(sameItem);
  items.push(
    subFor({ entries: [], glyph: select, label: "Select" }, [
      sameItem,
      outItem,
      offItem,
    ])
  );

  return {
    items,
    show: () => {
      const all = notes.get();
      const held = new Set(notes.selection());
      const taken =
        held.size > 0 ? all.filter((item) => held.has(item.id)) : all;
      const label = activate?.querySelector("span");
      if (label) {
        label.textContent =
          taken.length > 0 && taken.every((item) => item.muted)
            ? "Activate"
            : "Deactivate";
      }
      for (const item of every) {
        Object.assign(item, {
          disabled:
            all.length === 0 ||
            (needSelection.includes(item) && held.size === 0) ||
            (item === fit && !lit()),
        });
      }
    },
  };
}
