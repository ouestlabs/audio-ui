import { type Glyph, glyphs } from "@audio-ui/icons";
import { ariaKeyshortcuts, matchesShortcut } from "@ui-sdk/core";
import "@ui-sdk/web/tooltip";
import { clipPanelOf } from "@/models/arrangement/clip-panel";
import { sayKeys } from "@/models/arrangement/gestures";
import {
  bindGrid,
  drawShortcuts,
  GRID_HOST,
} from "@/models/arrangement/grid-menu";
import {
  glyphOf,
  HINT_CLASS,
  HINT_SHORTCUT_CLASS,
  ITEM_CLASS,
  indicator,
  make,
  POPUP_CLASS,
  separator,
} from "@/models/arrangement/menu-parts";
import {
  type ClipView,
  NOTE_LANES,
  SCALE_NAMES,
  SCALE_ROOTS,
  scaleNameOf,
} from "@/models/clip-view";
import type { ChangeOrigin } from "@/models/parameter";
import type { Sources } from "@/models/sources";

/** Where the clip view's bar leaves room for its notes' tools: an empty element of its head, between its title and its Loop switch, which the bar fills. */
export const NOTE_TOOLS_HOST = "data-note-tools";

const TYPED = 'input:not([type="range"]), textarea, select, [contenteditable]';
const MENU = '[role="menu"], ui-menu-content, ui-menu-sub-content';

/** A tool of the bar: as tall as it, its glyph and its word. */
const TOOL =
  "flex shrink-0 items-center gap-1.5 px-3 text-xs tabular-nums outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-expanded:bg-muted";
/** A tool that is on or off: muted while off. */
const SWITCH = `${TOOL} text-muted-foreground aria-pressed:text-foreground data-on:text-foreground`;

/** A scale's name, as a menu says it: `"Harmonic minor"`. */
const sentence = (name: string) =>
  `${name.charAt(0).toUpperCase()}${name.slice(1).replaceAll("-", " ")}`;

const valueOf = (event: Event) =>
  String((event as CustomEvent<{ value: unknown }>).detail.value);

/** A button of the bar: its glyph and what it says. */
function toolOf(className: string, glyph: Glyph, said: Node | string) {
  const button = make("button", className, [glyphOf(glyph), said]);
  button.setAttribute("type", "button");
  button.setAttribute("data-agent-hidden", "");
  return button;
}

/** A menu that opens from a button of the bar. */
function menuOf(button: HTMLElement, label: string, items: readonly Node[]) {
  const content = make("ui-menu-content", POPUP_CLASS, items);
  content.setAttribute("aria-label", label);
  const menu = make("ui-menu", "flex", [
    make("ui-menu-trigger", "flex", [button]),
    content,
  ]);
  menu.setAttribute("data-agent-hidden", "");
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
    group.append(item);
  }
  return group;
}

/** An item that opens `group` beside the menu, saying what is chosen in it. */
function subOf(text: string, said: HTMLElement, group: HTMLElement) {
  return make("ui-menu-sub", "", [
    make("ui-menu-sub-trigger", ITEM_CLASS, [text, said]),
    make("ui-menu-sub-content", POPUP_CLASS, [group]),
  ]);
}

/**
 * The tools of the clip view's notes in its bar, the same in every view,
 * put in the element of `panel` with `data-note-tools`, which it fills: Draw
 * (`B`, on the panel while it shows notes), Fold, the scale lit on the rows
 * (on or off, its root and its name), the lanes under the notes, and the
 * notes' grid, its keys the arrangement's. Each one switches `clipView.tools`
 * or `clipView.notesGrid`, which an agent switches too. Returns how to stop.
 */
export function bindNoteTools(
  panel: HTMLElement,
  clipView: ClipView,
  sources: Pick<Sources, "kindOf" | "loopOf">
) {
  const { tools } = clipView;
  const host = panel.querySelector<HTMLElement>(`[${NOTE_TOOLS_HOST}]`);
  if (!host) {
    return () => undefined;
  }
  /** Who pressed a button: a key gives a click with no count. */
  const by = (event: Event): ChangeOrigin => ({
    reason: "press",
    source: (event as MouseEvent).detail === 0 ? "keyboard" : "mouse",
  });
  const pick = { source: "mouse" as const };
  /** Whether the panel shows notes now: its keys are the notes' then. */
  const notesShown = () => {
    const said = clipPanelOf(clipView, sources);
    return said.open && said.notes;
  };

  const draw = toolOf(SWITCH, glyphs.pencil, "Draw");
  draw.setAttribute("aria-label", "Draw mode");
  draw.setAttribute("aria-keyshortcuts", ariaKeyshortcuts(drawShortcuts.draw));
  draw.addEventListener("click", (event) => tools.mode(undefined, by(event)));
  // Its hint says what it does, and its key.
  const drawHinted = make("ui-tooltip", "contents", [
    make("ui-tooltip-trigger", "contents", [draw]),
    make("ui-tooltip-content", HINT_CLASS, [
      "Draw mode",
      make("ui-tooltip-shortcut", HINT_SHORTCUT_CLASS),
    ]),
  ]);
  drawHinted.setAttribute("shortcut", drawShortcuts.draw);

  const fold = toolOf(SWITCH, glyphs.fit, "Fold");
  fold.setAttribute("aria-label", "Fold rows");
  fold.addEventListener("click", (event) => tools.fold(undefined, by(event)));

  // The scale: lit or not, its root and its name, each chosen lighting it.
  const scaleSaid = make("span", "");
  const scaleButton = toolOf(SWITCH, glyphs.scale, scaleSaid);
  const lit = make("ui-menu-checkbox-item", `${ITEM_CLASS} pe-8`, [
    "Show scale",
    indicator(),
  ]);
  lit.setAttribute("value", "lit");
  lit.addEventListener("checkedchange", (event) => {
    event.stopPropagation();
    tools.scale(tools.get().scale === null, pick);
  });
  const roots = radioOf(
    SCALE_ROOTS.map((name, root) => ({ label: name, value: String(root) }))
  );
  roots.addEventListener("valuechange", (event) => {
    event.stopPropagation();
    tools.scale(
      { name: tools.lastScale().name, root: Number(valueOf(event)) },
      pick
    );
  });
  const names = radioOf(
    SCALE_NAMES.map((name) => ({ label: sentence(name), value: name }))
  );
  names.addEventListener("valuechange", (event) => {
    event.stopPropagation();
    tools.scale({ name: valueOf(event), root: tools.lastScale().root }, pick);
  });
  const rootSaid = make("span", "ms-auto ps-6 text-muted-foreground text-xs");
  const nameSaid = make("span", "ms-auto ps-6 text-muted-foreground text-xs");
  const scaleMenu = menuOf(scaleButton, "Scale", [
    lit,
    separator(),
    subOf("Root", rootSaid, roots),
    subOf("Scale", nameSaid, names),
  ]);

  // The lanes under the notes, each shown or not.
  const lanes = NOTE_LANES.map((lane) => {
    const item = make("ui-menu-checkbox-item", `${ITEM_CLASS} pe-8`, [
      lane === "velocity" ? "Velocity" : "Chance",
      indicator(),
    ]);
    item.setAttribute("value", lane);
    item.addEventListener("checkedchange", (event) => {
      event.stopPropagation();
      tools.lane(lane, undefined, pick);
    });
    return { item, lane };
  });
  const lanesMenu = menuOf(
    toolOf(TOOL, glyphs.velocity, "Lanes"),
    "Lanes",
    lanes.map((each) => each.item)
  );

  const gridHost = make("div", "flex");
  gridHost.setAttribute(GRID_HOST, "");
  host.replaceChildren(drawHinted, fold, scaleMenu, lanesMenu, gridHost);
  const unbindGrid = bindGrid(
    panel,
    clipView.notesGrid,
    clipView.notesAxis,
    undefined,
    { active: notesShown, button: TOOL, label: "Notes grid" }
  );

  const show = () => {
    const now = tools.get();
    draw.setAttribute("aria-pressed", String(now.mode === "draw"));
    fold.setAttribute("aria-pressed", String(now.fold));
    const scale = now.scale ?? tools.lastScale();
    const named = scaleNameOf(scale);
    scaleSaid.textContent = named;
    scaleSaid.className = now.scale ? "" : "line-through";
    scaleButton.toggleAttribute("data-on", now.scale !== null);
    scaleButton.setAttribute(
      "aria-label",
      `Scale, ${named}${now.scale ? "" : ", off"}`
    );
    Object.assign(lit, { checked: now.scale !== null });
    Object.assign(roots, { value: String(scale.root) });
    Object.assign(names, { value: scale.name });
    rootSaid.textContent = SCALE_ROOTS[scale.root] ?? "";
    nameSaid.textContent = sentence(scale.name);
    for (const { item, lane } of lanes) {
      Object.assign(item, { checked: now.lanes.includes(lane) });
    }
  };
  show();

  /** `B` in the panel while it shows notes: draw or select. */
  const key = (event: KeyboardEvent) => {
    const target = event.target as Element | null;
    if (
      target?.closest(TYPED) ||
      target?.closest(MENU) ||
      !matchesShortcut(event, drawShortcuts.draw) ||
      !notesShown()
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    tools.mode(undefined, { reason: "keyboard", source: "keyboard" });
  };
  sayKeys(panel, drawShortcuts);
  panel.addEventListener("keydown", key, true);
  const stop = tools.subscribe(show);
  return () => {
    stop();
    unbindGrid();
    panel.removeEventListener("keydown", key, true);
    host.replaceChildren();
  };
}
