import { formatShortcut, matchesShortcut } from "@ui-sdk/core";
import { sayKeys } from "@/models/arrangement/gestures";
import {
  CHECK_GLYPH,
  glyphOf,
  ITEM_CLASS,
  make,
  POPUP_CLASS,
} from "@/models/arrangement/menu-parts";
import type { Automation } from "@/models/automation";
import type { TimeAxis } from "@/models/axis";
import { DIVISIONS, divisionName, type GridModel } from "@/models/grid";

const TYPED = 'input:not([type="range"]), textarea, select, [contenteditable]';

/** Where an arrangement's view leaves room for the grid's menu: an empty element of its head. */
export const GRID_HOST = "data-grid-menu";

type Command = "narrower" | "snap" | "triplets" | "wider";

/** The keys of the grid. */
export const gridShortcuts: Record<Command, string> = {
  narrower: "Mod+1",
  snap: "Mod+4",
  triplets: "Mod+3",
  wider: "Mod+2",
};

/** The key of the draw mode, where a drag on an automation lane draws and one on a take lane comps it. */
export const drawShortcuts = { draw: "B" } as const;
/** A pencil, one stroke. */
const DRAW_GLYPH = "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3";

const GLYPHS: Record<Command, string> = {
  narrower: "M4 4v16M8 4v16M12 4v16M16 4v16M20 4v16",
  snap: "M6 4v8a6 6 0 0 0 12 0V4M6 8h4M14 8h4M10 4v8a2 2 0 0 0 4 0V4M6 4h4M14 4h4",
  triplets: "M4 16V8M12 16V8M20 16V8M4 8h16M7 20h10",
  wider: "M4 4v16M12 4v16M20 4v16",
};

const shortcutOf = (name: Command) =>
  make("span", "ms-auto ps-6 text-muted-foreground text-xs", [
    formatShortcut(gridShortcuts[name]),
  ]);
const indicator = () =>
  make(
    "ui-menu-item-indicator",
    "absolute inset-e-2 flex size-4 items-center justify-center",
    [glyphOf(CHECK_GLYPH)]
  );
const line = () => make("ui-menu-separator", "-mx-1 my-1 block h-px bg-border");

/**
 * The grid over a whole arrangement, whatever draws it: its keys
 * (`gridShortcuts`), and a button that says its step and opens a menu of all
 * of it, put in the element of `root` with `data-grid-menu`, which it fills.
 * Given the automation, the menu turns the draw mode on and off too, as `B`
 * does: a drag on an automation lane draws steps as wide as the grid, one on
 * a take lane comps it. Returns how to stop.
 */
export function bindGrid(
  root: HTMLElement,
  grid: GridModel,
  axis: TimeAxis,
  automation?: Pick<Automation, "draw" | "drawing" | "subscribe">
) {
  const pick = { source: "mouse" as const };
  // The whole corner over the headers is the button.
  const button = make(
    "button",
    "flex grow items-center gap-1.5 ps-4.5 pe-3 text-xs tabular-nums outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-expanded:bg-muted"
  );
  button.setAttribute("type", "button");
  const name = make("span", "");
  button.append(glyphOf(GLYPHS.wider), name);
  const trigger = make("ui-menu-trigger", "flex grow", [button]);

  const divisions = make("ui-menu-radio-group", "");
  for (const division of DIVISIONS) {
    const choice = make("ui-menu-radio-item", `${ITEM_CLASS} pe-8`, [
      division === "adaptive" ? "Adaptive" : divisionName(division),
      indicator(),
    ]);
    choice.setAttribute("value", division);
    choice.setAttribute("close-on-select", "");
    divisions.append(choice);
  }
  divisions.addEventListener("valuechange", (event) => {
    event.stopPropagation();
    grid.set((event as CustomEvent<{ value: unknown }>).detail.value, pick);
  });
  const step = (command: "narrower" | "wider", text: string) => {
    const item = make("ui-menu-item", ITEM_CLASS, [
      glyphOf(GLYPHS[command]),
      text,
      shortcutOf(command),
    ]);
    item.setAttribute("value", command);
    item.setAttribute("close-on-select", "false");
    item.addEventListener("select", () => grid[command](pick));
    return item;
  };
  const toggle = (command: "snap" | "triplets", text: string) => {
    const item = make("ui-menu-checkbox-item", `${ITEM_CLASS} pe-8`, [
      glyphOf(GLYPHS[command]),
      text,
      shortcutOf(command),
      indicator(),
    ]);
    item.setAttribute("value", command);
    item.addEventListener("checkedchange", (event) => {
      event.stopPropagation();
      grid[command](undefined, pick);
    });
    return item;
  };
  const triplets = toggle("triplets", "Triplets");
  const snap = toggle("snap", "Snap to grid");
  const draw = make("ui-menu-checkbox-item", `${ITEM_CLASS} pe-8`, [
    glyphOf(DRAW_GLYPH),
    "Draw mode",
    make("span", "ms-auto ps-6 text-muted-foreground text-xs", [
      formatShortcut(drawShortcuts.draw),
    ]),
    indicator(),
  ]);
  draw.setAttribute("value", "draw");
  draw.addEventListener("checkedchange", (event) => {
    event.stopPropagation();
    automation?.draw(undefined, pick);
  });
  const content = make("ui-menu-content", POPUP_CLASS, [
    divisions,
    line(),
    step("narrower", "Narrower"),
    step("wider", "Wider"),
    line(),
    triplets,
    snap,
    ...(automation ? [line(), draw] : []),
  ]);
  content.setAttribute("aria-label", "Grid");
  const menu = make("ui-menu", "flex grow", [trigger, content]);
  menu.setAttribute("data-agent-hidden", "");
  root.querySelector(`[${GRID_HOST}]`)?.replaceChildren(menu);

  const show = () => {
    const now = grid.get();
    const said = grid.stepName();
    name.textContent = said;
    name.className = now.snap ? "" : "text-muted-foreground line-through";
    button.setAttribute(
      "aria-label",
      `Grid, ${said}${now.snap ? "" : ", off"}`
    );
    Object.assign(divisions, { value: now.division });
    Object.assign(triplets, { checked: now.triplet });
    Object.assign(snap, { checked: now.snap });
    Object.assign(draw, { checked: automation?.drawing() ?? false });
  };
  show();

  const key = (event: KeyboardEvent) => {
    if ((event.target as Element | null)?.closest(TYPED)) {
      return;
    }
    if (automation && matchesShortcut(event, drawShortcuts.draw)) {
      event.preventDefault();
      event.stopPropagation();
      automation.draw(undefined, { source: "keyboard" });
      return;
    }
    const command = (Object.keys(gridShortcuts) as Command[]).find((each) =>
      matchesShortcut(event, gridShortcuts[each])
    );
    if (!command) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const origin = { source: "keyboard" as const };
    if (command === "snap" || command === "triplets") {
      grid[command](undefined, origin);
    } else {
      grid[command](origin);
    }
  };
  sayKeys(root, gridShortcuts);
  if (automation) {
    sayKeys(root, drawShortcuts);
  }
  root.addEventListener("keydown", key, true);
  // The axis says the step too: a zoom changes it; the automation, the draw mode.
  const stops = [axis.subscribe(show), automation?.subscribe(show)];
  return () => {
    for (const stop of stops) {
      stop?.();
    }
    root.removeEventListener("keydown", key, true);
    menu.remove();
  };
}
