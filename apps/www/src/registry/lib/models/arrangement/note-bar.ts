import type { Glyph } from "@audio-ui/icons";
import {
  ellipsis,
  fold as foldGlyph,
  headphones,
  midiNotes,
  pencil,
  scale as scaleGlyph,
  velocity,
} from "@audio-ui/icons/glyphs";
import {
  ariaKeyshortcuts,
  formatShortcut,
  matchesShortcut,
} from "@ui-sdk/core";
import "@ui-sdk/web/tooltip";
import {
  NOTE_LANES,
  type NoteEditor,
  type NoteTools,
  SCALE_NAMES,
  SCALE_ROOTS,
  scaleNameOf,
} from "../note-editor";
import type { ChangeOrigin } from "../parameter";
import { type KeysFor, sayKeys } from "../transport/keys";
import { passToPage } from "./gestures";
import {
  bindGrid,
  drawShortcuts,
  GRID_HOST,
  gridItems,
  gridShortcuts,
} from "./grid-menu";
import {
  fillOnReach,
  glyphOf,
  HINT_CLASS,
  HINT_SHORTCUT_CLASS,
  ITEM_CLASS,
  indicator,
  make,
  POPUP_CLASS,
  separator,
} from "./menu-parts";
import {
  type KeyedNoteCommand,
  noteCommandItems,
  noteShortcuts,
  runNoteCommand,
} from "./note-menu";

/** Where a head leaves room for the tools of its notes: an empty element of it, after its title, which the bar fills. */
export const NOTE_TOOLS_HOST = "data-note-tools";
/** That element: the tools in a row, which a folded row is placed in. */
export const NOTE_TOOLS_CLASS = "relative flex shrink-0 items-stretch";

const TYPED = 'input:not([type="range"]), textarea, select, [contenteditable]';
const MENU = '[role="menu"], ui-menu-content, ui-menu-sub-content';
/** The roll's grid and notes, which take its own keys first. */
const ROLL = '[data-slot="piano-roll-grid"], [data-slot="piano-roll-note"]';
/** The notes' commands the roll has keys for on its notes. */
const ROLLS_OWN: readonly KeyedNoteCommand[] = ["duplicate", "quantize"];
/** px the head's title keeps beside the tools before they fold into the ⋯ menu. */
const TITLE_ROOM = 144;

/** A tool of the bar: as tall as it, its glyph and its word. */
const TOOL =
  "flex shrink-0 items-center gap-1.5 px-3 text-xs tabular-nums outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-expanded:bg-muted";
/** A tool that is on or off: muted while off. */
const SWITCH = `${TOOL} text-muted-foreground aria-pressed:text-foreground data-on:text-foreground`;
/** The tools in the bar, as wide as they are; folded, out of the row and unseen, measured still. */
const ROW =
  "flex w-max items-stretch data-folded:pointer-events-none data-folded:invisible data-folded:absolute data-folded:inset-y-0 data-folded:end-0";
/** What an item says it holds, at its end. */
const SAID =
  "ms-auto ps-6 text-muted-foreground text-xs tabular-nums group-data-open/item:text-accent-foreground";

/** A scale's name, as a menu says it: `"Harmonic minor"`. */
const sentence = (name: string) =>
  `${name.charAt(0).toUpperCase()}${name.slice(1).replaceAll("-", " ")}`;

const valueOf = (event: Event) =>
  String((event as CustomEvent<{ value: unknown }>).detail.value);

/** A pick in a menu: a pointer's, which is what an agent is told. */
const PICK = { source: "mouse" } as const;

/** What each lane is called in a menu. */
const LANE_NAMES = { chance: "Chance", velocity: "Velocity" } as const;

/** A button of the bar: its glyph and what it says. */
function toolOf(className: string, glyph: Glyph, said?: Node | string) {
  const button = make("button", className, [
    glyphOf(glyph),
    ...(said ? [said] : []),
  ]);
  button.setAttribute("type", "button");
  button.setAttribute("data-agent-hidden", "");
  return button;
}

/** A menu that opens from a button of the bar. */
function menuOf(button: HTMLElement, label: string, items: readonly Node[]) {
  const content = make("ui-menu-content", POPUP_CLASS);
  content.setAttribute("aria-label", label);
  const menu = make("ui-menu", "flex", [
    make("ui-menu-trigger", "flex", [button]),
    content,
  ]);
  menu.setAttribute("data-agent-hidden", "");
  fillOnReach(menu, content, items);
  return menu;
}

/** A choice of one among `choices`, each closing the menu. */
function radioOf(choices: readonly { label: string; value: string }[]) {
  const group = make("ui-menu-radio-group", "");
  for (const choice of choices) {
    const item = make("ui-menu-radio-item", `${ITEM_CLASS} pe-8`, [
      choice.label,
      indicator(),
    ]);
    item.setAttribute("value", choice.value);
    item.setAttribute("close-on-select", "");
    group.appendChild(item);
  }
  return group;
}

/** An item that opens `items` beside the menu, saying what is chosen in them. */
function subOf(text: string, said: HTMLElement, items: readonly Node[]) {
  return make("ui-menu-sub", "", [
    make("ui-menu-sub-trigger", ITEM_CLASS, [text, said]),
    make("ui-menu-sub-content", POPUP_CLASS, items),
  ]);
}

/** An item checked or not, with its key when it has one: `change` hears it pressed. */
function checkOf(
  label: string,
  value: string,
  change: () => void,
  keys?: string
) {
  const item = make("ui-menu-checkbox-item", `${ITEM_CLASS} pe-8`, [
    label,
    ...(keys ? [make("span", SAID, [formatShortcut(keys)])] : []),
    indicator(),
  ]);
  item.setAttribute("value", value);
  item.addEventListener("checkedchange", (event) => {
    event.stopPropagation();
    change();
  });
  return item;
}

/** The scale's items, wherever they open: lit or not, its root and its name, each chosen lighting it. Returns them, and how to show the scale as it is. */
function scaleItems(tools: NoteTools) {
  const lit = checkOf("Show scale", "lit", () =>
    tools.scale(tools.get().scale === null, PICK)
  );
  const roots = radioOf(
    SCALE_ROOTS.map((name, root) => ({ label: name, value: String(root) }))
  );
  roots.addEventListener("valuechange", (event) => {
    event.stopPropagation();
    tools.scale(
      { name: tools.lastScale().name, root: Number(valueOf(event)) },
      PICK
    );
  });
  const names = radioOf(
    SCALE_NAMES.map((name) => ({ label: sentence(name), value: name }))
  );
  names.addEventListener("valuechange", (event) => {
    event.stopPropagation();
    tools.scale({ name: valueOf(event), root: tools.lastScale().root }, PICK);
  });
  const rootSaid = make("span", SAID);
  const nameSaid = make("span", SAID);
  return {
    items: [
      lit,
      subOf("Root", rootSaid, [roots]),
      subOf("Scale", nameSaid, [names]),
    ],
    show: () => {
      const now = tools.get();
      const scale = now.scale ?? tools.lastScale();
      Object.assign(lit, { checked: now.scale !== null });
      Object.assign(roots, { value: String(scale.root) });
      Object.assign(names, { value: scale.name });
      rootSaid.textContent = SCALE_ROOTS[scale.root] ?? "";
      nameSaid.textContent = sentence(scale.name);
    },
  };
}

/** The lanes' items, wherever they open: each shown or not. Returns them, and how to show them as they are. */
function laneItems(tools: NoteTools) {
  const lanes = NOTE_LANES.map((lane) => ({
    item: checkOf(LANE_NAMES[lane], lane, () =>
      tools.lane(lane, undefined, PICK)
    ),
    lane,
  }));
  return {
    items: lanes.map((each) => each.item),
    show: () => {
      for (const { item, lane } of lanes) {
        Object.assign(item, { checked: tools.get().lanes.includes(lane) });
      }
    },
  };
}

/**
 * The tools of an editor's notes in a bar, the same in every view and
 * wherever the roll is, put in the element of `panel` with
 * `data-note-tools`, which it fills: Draw (`B`, on the panel while it shows
 * notes), Fold, Preview (a key pressed, a note drawn or moved heard through
 * what plays the notes), the scale lit on the rows (on or off, its root and
 * its name), the lanes under the notes, and the notes' grid, its keys the
 * arrangement's, then the Notes menu of the notes' commands, each with its
 * key on the panel while it shows notes. While the head has no room for
 * them beside its title (the child of the head that grows) and its other
 * children, they fold into a ⋯ menu that holds every one, and unfold once it
 * has. Each one switches `editor.tools` or `editor.notesGrid`, or runs a
 * command of `editor.commands`, which an agent does too. `shown` says whether
 * the panel shows the notes now: their keys are theirs only then. `shortcuts`
 * gives the commands other keys, the notes' (`notes`), Draw's (`draw`) and the
 * grid's (`grid`). Returns how to stop.
 */
export function bindNoteTools(
  panel: HTMLElement,
  editor: NoteEditor,
  shown: () => boolean,
  {
    draw: drawKeys = drawShortcuts,
    grid: gridKeys = gridShortcuts,
    notes: noteKeys = noteShortcuts,
  }: {
    draw?: KeysFor<typeof drawShortcuts>;
    grid?: KeysFor<typeof gridShortcuts>;
    notes?: KeysFor<typeof noteShortcuts>;
  } = {}
) {
  const { commands, notes, notesAxis, notesGrid, tools } = editor;
  const host = panel.querySelector<HTMLElement>(`[${NOTE_TOOLS_HOST}]`);
  if (!host) {
    return () => undefined;
  }
  /** Who pressed a button: a key gives a click with no count. */
  const by = (event: Event): ChangeOrigin => ({
    reason: "press",
    source: (event as MouseEvent).detail === 0 ? "keyboard" : "mouse",
  });
  const draw = toolOf(SWITCH, pencil, "Draw");
  draw.setAttribute("aria-label", "Draw mode");
  draw.setAttribute("aria-keyshortcuts", ariaKeyshortcuts(drawKeys.draw));
  draw.addEventListener("click", (event) => tools.mode(undefined, by(event)));
  // Its hint says what it does, and its key.
  const drawHinted = make("ui-tooltip", "contents", [
    make("ui-tooltip-trigger", "contents", [draw]),
    make("ui-tooltip-content", HINT_CLASS, [
      "Draw mode",
      make("ui-tooltip-shortcut", HINT_SHORTCUT_CLASS),
    ]),
  ]);
  drawHinted.setAttribute("shortcut", drawKeys.draw);

  const fold = toolOf(SWITCH, foldGlyph, "Fold");
  fold.setAttribute("aria-label", "Fold rows");
  fold.addEventListener("click", (event) => tools.fold(undefined, by(event)));

  const preview = toolOf(SWITCH, headphones, "Preview");
  preview.setAttribute("aria-label", "Preview notes");
  preview.addEventListener("click", (event) =>
    tools.preview(undefined, by(event))
  );

  const scaleSaid = make("span", "");
  const scaleButton = toolOf(SWITCH, scaleGlyph, scaleSaid);
  const scaled = scaleItems(tools);
  const [lit, ...scaleSubs] = scaled.items;
  const scaleMenu = menuOf(scaleButton, "Scale", [
    lit as Node,
    separator(),
    ...scaleSubs,
  ]);
  const laned = laneItems(tools);
  const lanesMenu = menuOf(
    toolOf(TOOL, velocity, "Lanes"),
    "Lanes",
    laned.items
  );
  const gridHost = make("div", "flex");
  gridHost.setAttribute(GRID_HOST, "");
  const scaleLit = () => tools.get().scale !== null;
  const noted = noteCommandItems(commands, notes, scaleLit, noteKeys);
  const notesMenu = menuOf(
    toolOf(TOOL, midiNotes, "Notes"),
    "Notes",
    noted.items
  );
  const row = make("div", ROW, [
    drawHinted,
    fold,
    preview,
    scaleMenu,
    lanesMenu,
    gridHost,
    notesMenu,
  ]);

  // The ⋯ menu, while the bar has no room for the tools: every one of them.
  const drawItem = checkOf(
    "Draw mode",
    "draw",
    () => tools.mode(undefined, PICK),
    drawKeys.draw
  );
  const foldItem = checkOf("Fold rows", "fold", () =>
    tools.fold(undefined, PICK)
  );
  const previewItem = checkOf("Preview notes", "preview", () =>
    tools.preview(undefined, PICK)
  );
  const moreScale = scaleItems(tools);
  const moreLanes = laneItems(tools);
  const moreGrid = gridItems(notesGrid, gridKeys);
  const moreNotes = noteCommandItems(commands, notes, scaleLit, noteKeys);
  const lanesSaid = make("span", SAID);
  const gridSaid = make("span", SAID);
  const notesSaid = make("span", SAID);
  const moreButton = toolOf(TOOL, ellipsis);
  moreButton.setAttribute("aria-label", "More note tools");
  const more = menuOf(moreButton, "Note tools", [
    drawItem,
    foldItem,
    previewItem,
    separator(),
    ...moreScale.items,
    separator(),
    subOf("Lanes", lanesSaid, moreLanes.items),
    subOf("Grid", gridSaid, moreGrid.items),
    separator(),
    subOf("Notes", notesSaid, moreNotes.items),
  ]);
  more.hidden = true;
  host.replaceChildren(row, more);
  const unbindGrid = bindGrid(
    panel,
    notesGrid,
    notesAxis,
    undefined,
    { active: shown, button: TOOL, label: "Notes grid" },
    { grid: gridKeys }
  );

  const show = () => {
    const now = tools.get();
    draw.setAttribute("aria-pressed", String(now.mode === "draw"));
    fold.setAttribute("aria-pressed", String(now.fold));
    preview.setAttribute("aria-pressed", String(now.preview));
    Object.assign(drawItem, { checked: now.mode === "draw" });
    Object.assign(foldItem, { checked: now.fold });
    Object.assign(previewItem, { checked: now.preview });
    const named = scaleNameOf(now.scale ?? tools.lastScale());
    scaleSaid.textContent = named;
    scaleSaid.className = now.scale ? "" : "line-through";
    scaleButton.toggleAttribute("data-on", now.scale !== null);
    scaleButton.setAttribute(
      "aria-label",
      `Scale, ${named}${now.scale ? "" : ", off"}`
    );
    for (const listed of [
      scaled,
      laned,
      moreScale,
      moreLanes,
      moreGrid,
      noted,
      moreNotes,
    ]) {
      listed.show();
    }
    lanesSaid.textContent =
      now.lanes.map((lane) => LANE_NAMES[lane]).join(", ") || "None";
    gridSaid.textContent = `${notesGrid.stepName()}${notesGrid.get().snap ? "" : ", off"}`;
  };
  show();
  /** The commands as the notes are: what they take, Activate or Deactivate. */
  const showNotes = () => {
    noted.show();
    moreNotes.show();
    const held = notes.selection().length;
    notesSaid.textContent = held > 0 ? `${held} selected` : "All";
  };
  showNotes();

  /** Folds the tools into the ⋯ menu while the head has no room for them beside its title and its other children, and unfolds them once it has: the row is measured folded too. The title is the child that grows, which takes the room left. */
  const look = () => {
    const head = host.parentElement;
    if (!head || head.clientWidth === 0) {
      return;
    }
    const beside = [...head.children]
      .filter(
        (child) =>
          child !== host && !(Number(getComputedStyle(child).flexGrow) > 0)
      )
      .reduce((sum, child) => sum + child.getBoundingClientRect().width, 0);
    const folded =
      head.clientWidth <
      TITLE_ROOM + row.getBoundingClientRect().width + beside;
    row.toggleAttribute("data-folded", folded);
    row.inert = folded;
    more.hidden = !folded;
  };
  const resized =
    typeof ResizeObserver === "undefined"
      ? undefined
      : new ResizeObserver(look);
  // Its first look is the observer's, before the first paint: a read at once, while the page mounts, lays it out again.
  if (resized) {
    resized.observe(host.parentElement ?? host);
    resized.observe(row);
  } else {
    look();
  }

  /** `B` in the panel while it shows notes: draw or select. */
  const key = (event: KeyboardEvent) => {
    const target = event.target as Element | null;
    if (
      target?.closest(TYPED) ||
      target?.closest(MENU) ||
      !matchesShortcut(event, drawKeys.draw) ||
      !shown()
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    tools.mode(undefined, { reason: "keyboard", source: "keyboard" });
  };
  /** The notes' commands' keys in the panel while it shows notes, before the roll's viewport takes `0` to zoom; on its notes, the roll's own keys are its. */
  const command = (event: KeyboardEvent) => {
    const target = event.target as Element | null;
    if (
      event.defaultPrevented ||
      target?.closest(TYPED) ||
      target?.closest(MENU) ||
      !shown()
    ) {
      return;
    }
    const name = (Object.keys(noteShortcuts) as KeyedNoteCommand[]).find(
      (each) => matchesShortcut(event, noteKeys[each])
    );
    // A key the roll has itself on its notes: its own while it is the command's, nothing's there once the command has another.
    const own = target?.closest(ROLL)
      ? ROLLS_OWN.find((each) => matchesShortcut(event, noteShortcuts[each]))
      : undefined;
    if (own && own === name) {
      return;
    }
    if (own && !name) {
      passToPage(event);
      return;
    }
    if (!name) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    runNoteCommand(commands, name, {
      reason: "keyboard",
      source: "keyboard",
    });
  };
  const said = [sayKeys(panel, drawKeys), sayKeys(panel, noteKeys)];
  panel.addEventListener("keydown", key, true);
  panel.addEventListener("keydown", command, true);
  const stops = [
    tools.subscribe(show),
    notesAxis.subscribe(show),
    notes.subscribe(showNotes),
    ...said,
  ];
  return () => {
    for (const stop of stops) {
      stop();
    }
    resized?.disconnect();
    unbindGrid();
    panel.removeEventListener("keydown", key, true);
    panel.removeEventListener("keydown", command, true);
    host.replaceChildren();
  };
}
