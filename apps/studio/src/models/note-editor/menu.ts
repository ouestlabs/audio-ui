import { type Glyph, glyphs } from "@audio-ui/icons";
import {
  glyphOf,
  ITEM_CLASS,
  itemOf,
  make,
  POPUP_CLASS,
  separator,
} from "@/models/arrangement/menu-parts";
import type { NoteCommands } from "@/models/note-editor";
import type { ChangeOrigin } from "@/models/parameter";
import { rollNotesOf, type Sequence } from "@/models/sequence";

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

/** The menu's items, in their order: `null` is a line between two groups. */
const MENU: readonly (Entry | Sub | null)[] = [
  keyed("quantize", glyphs.quantize, "Quantize"),
  keyed("duplicate", glyphs.duplicate, "Duplicate"),
  keyed("split", glyphs.split, "Split at the playhead"),
  keyed("join", glyphs.join, "Join"),
  {
    entries: [2, 3, 4].map((parts) => ({
      glyph: glyphs.beat,
      label: `In ${parts}`,
      run: (commands, origin) => commands.chop(parts, undefined, origin),
    })),
    glyph: glyphs.beat,
    label: "Chop",
  },
  null,
  {
    glyph: glyphs.sustain,
    label: "Legato",
    run: (commands, origin) => commands.legato(undefined, origin),
  },
  keyed("reverse", glyphs.reverse, "Reverse"),
  {
    glyph: glyphs.pitch,
    label: "Invert",
    run: (commands, origin) => commands.invert(undefined, origin),
  },
  {
    entries: [
      { factor: 2, label: "Twice as long" },
      { factor: 0.5, label: "Half as long" },
    ].map(({ factor, label }) => ({
      glyph: glyphs.stretch,
      label,
      run: (commands, origin) => commands.stretch(factor, undefined, origin),
    })),
    glyph: glyphs.stretch,
    label: "Stretch",
  },
  {
    glyph: glyphs.scale,
    label: "Fit to scale",
    run: (commands, origin) => commands.fit(undefined, origin),
  },
  null,
  {
    glyph: glyphs.sparkles,
    label: "Humanize",
    run: (commands, origin) => commands.humanize(undefined, undefined, origin),
  },
  {
    glyph: glyphs.velocity,
    label: "Ramp velocities",
    run: (commands, origin) =>
      commands.ramp(undefined, undefined, undefined, origin),
  },
  {
    entries: [1, 0.75, 0.5, 0.25].map((value) => ({
      glyph: glyphs.gauge,
      label: `${value * 100}%`,
      run: (commands, origin) => commands.chance(value, undefined, origin),
    })),
    glyph: glyphs.gauge,
    label: "Chance",
  },
  keyed("activate", glyphs.power, "Deactivate"),
  null,
  {
    entries: [
      keyed("insertTime", glyphs.insertTime, "Insert time"),
      keyed("duplicateTime", glyphs.duplicate, "Duplicate time"),
      keyed("deleteTime", glyphs.trash, "Delete time"),
    ],
    glyph: glyphs.clock,
    label: "Time",
    selected: true,
  },
];

const PICKED = { source: "mouse" } as const;

/**
 * The items of the notes' menu, wherever it opens, the same in every view:
 * the commands of `commands` on the notes selected, else every
 * note, each with its key, and Select, which finds notes. Returns them, and
 * how to show them as the notes are: Activate in place of Deactivate while
 * every note it takes is off, the time's and the pitch's items off while no
 * note is selected, every item off while there are no notes.
 */
export function noteCommandItems(commands: NoteCommands, notes: Sequence) {
  const every: HTMLElement[] = [];
  const needSelection: HTMLElement[] = [];
  let activate: HTMLElement | undefined;
  const itemFor = (entry: Entry, value: string) => {
    const item = itemOf(
      entry,
      entry.shortcut ? noteShortcuts[entry.shortcut] : "",
      value,
      () => entry.run(commands, PICKED)
    );
    every.push(item);
    if (entry.shortcut === "activate") {
      activate = item;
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
    { glyph: glyphs.note, label: "Same pitches" },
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
    { glyph: glyphs.scale, label: "Out of the scale" },
    "",
    "select-out",
    () => commands.find({ scale: "out" }, PICKED)
  );
  const offItem = itemOf(
    { glyph: glyphs.power, label: "Deactivated" },
    "",
    "select-off",
    () => commands.find({ active: false }, PICKED)
  );
  every.push(sameItem, outItem, offItem);
  needSelection.push(sameItem);
  items.push(
    subFor({ entries: [], glyph: glyphs.fit, label: "Select" }, [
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
            (needSelection.includes(item) && held.size === 0),
        });
      }
    },
  };
}
