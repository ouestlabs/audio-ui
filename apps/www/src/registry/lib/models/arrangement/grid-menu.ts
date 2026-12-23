import type { Glyph } from "@audio-ui/icons";
import {
  finerGrid,
  lock,
  lockOpen,
  magnet,
  pencil,
  triplets as tripletsGlyph,
  widerGrid,
} from "@audio-ui/icons/glyphs";
import {
  ariaKeyshortcuts,
  formatShortcut,
  matchesShortcut,
} from "@ui-sdk/core";
import "@ui-sdk/web/tooltip";
import type { Automation } from "../automation";
import type { TimeAxis } from "../axis";
import { DIVISIONS, divisionName, type GridModel } from "../grid";
import { type KeysFor, sayKeys } from "../transport/keys";
import {
  fillOnReach,
  glyphOf,
  HINT_CLASS,
  HINT_SHORTCUT_CLASS,
  ITEM_CLASS,
  indicator,
  make,
  POPUP_CLASS,
} from "./menu-parts";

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

/** The key of the lock that keeps the automation's points where they are as clips move. */
export const lockShortcuts = { lock: "Mod+Shift+L" } as const;

const GLYPHS: Record<Command, Glyph> = {
  narrower: finerGrid,
  snap: magnet,
  triplets: tripletsGlyph,
  wider: widerGrid,
};

const shortcutOf = (keys: string) =>
  make("span", "ms-auto ps-6 text-muted-foreground text-xs", [
    formatShortcut(keys),
  ]);
const line = () => make("ui-menu-separator", "-mx-1 my-1 block h-px bg-border");

/** The grid's items, wherever its menu opens: its divisions, narrower and wider, triplets and the snap, each a pick of the pointer's, with its key of `shortcuts`. Returns them, and how to show the grid as it is. */
export function gridItems(
  grid: GridModel,
  shortcuts: KeysFor<typeof gridShortcuts> = gridShortcuts
) {
  const pick = { source: "mouse" as const };
  const divisions = make("ui-menu-radio-group", "");
  for (const division of DIVISIONS) {
    const choice = make("ui-menu-radio-item", `${ITEM_CLASS} pe-8`, [
      division === "adaptive" ? "Adaptive" : divisionName(division),
      indicator(),
    ]);
    choice.setAttribute("value", division);
    choice.setAttribute("close-on-select", "");
    divisions.appendChild(choice);
  }
  divisions.addEventListener("valuechange", (event) => {
    event.stopPropagation();
    grid.set((event as CustomEvent<{ value: unknown }>).detail.value, pick);
  });
  const step = (command: "narrower" | "wider", text: string) => {
    const item = make("ui-menu-item", ITEM_CLASS, [
      glyphOf(GLYPHS[command]),
      text,
      shortcutOf(shortcuts[command]),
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
      shortcutOf(shortcuts[command]),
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
  return {
    items: [
      divisions,
      line(),
      step("narrower", "Narrower"),
      step("wider", "Wider"),
      line(),
      triplets,
      snap,
    ],
    show: () => {
      const now = grid.get();
      Object.assign(divisions, { value: now.division });
      Object.assign(triplets, { checked: now.triplet });
      Object.assign(snap, { checked: now.snap });
    },
  };
}

/**
 * The grid over a whole arrangement, whatever draws it: its keys
 * (`gridShortcuts`), and a button that says its step and opens a menu of all
 * of it, put in the element of `root` with `data-grid-menu`, which it fills.
 * Given the automation, the menu turns the draw mode on and off too, as `B`
 * does: a drag on an automation lane draws steps as wide as the grid, one on
 * a take lane comps it; and a padlock beside the button locks its points
 * where they are as clips move, as Mod+Shift+L does. `options` give its
 * button other classes (`button`), the grid another name (`label`), and its
 * keys a time they are the grid's (`active`, always when left out);
 * `shortcuts` give the commands other keys, the grid's (`grid`), the draw
 * mode's (`draw`) and the lock's (`lock`). Returns how to stop.
 */
export function bindGrid(
  root: HTMLElement,
  grid: GridModel,
  axis: TimeAxis,
  automation?: Pick<
    Automation,
    "draw" | "drawing" | "lock" | "locked" | "subscribe"
  >,
  options: { active?: () => boolean; button?: string; label?: string } = {},
  {
    draw: drawKeys = drawShortcuts,
    grid: gridKeys = gridShortcuts,
    lock: lockKeys = lockShortcuts,
  }: {
    draw?: KeysFor<typeof drawShortcuts>;
    grid?: KeysFor<typeof gridShortcuts>;
    lock?: KeysFor<typeof lockShortcuts>;
  } = {}
) {
  const pick = { source: "mouse" as const };
  const label = options.label ?? "Grid";
  // The whole corner over the headers is the button.
  const button = make(
    "button",
    options.button ??
      "flex grow items-center gap-1.5 ps-4.5 pe-3 text-xs tabular-nums outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-expanded:bg-muted"
  );
  button.setAttribute("type", "button");
  const name = make("span", "");
  // The step's name is this one text node, rewritten: a node replaced at each step a zoom crosses would make the page check its `:has()` rules again.
  const named = name.appendChild(root.ownerDocument.createTextNode(""));
  button.appendChild(glyphOf(GLYPHS.wider));
  button.appendChild(name);
  const trigger = make("ui-menu-trigger", "flex grow", [button]);

  const listed = gridItems(grid, gridKeys);
  const draw = make("ui-menu-checkbox-item", `${ITEM_CLASS} pe-8`, [
    glyphOf(pencil),
    "Draw mode",
    shortcutOf(drawKeys.draw),
    indicator(),
  ]);
  draw.setAttribute("value", "draw");
  draw.addEventListener("checkedchange", (event) => {
    event.stopPropagation();
    automation?.draw(undefined, pick);
  });
  const content = make("ui-menu-content", POPUP_CLASS);
  content.setAttribute("aria-label", label);
  const menu = make("ui-menu", "flex grow", [trigger, content]);
  fillOnReach(menu, content, [
    ...listed.items,
    ...(automation ? [line(), draw] : []),
  ]);
  menu.setAttribute("data-agent-hidden", "");
  // The padlock, the corner's height, after the grid's button.
  const padlock = make(
    "button",
    "flex w-8 shrink-0 items-center justify-center text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-pressed:text-foreground"
  );
  padlock.setAttribute("type", "button");
  padlock.setAttribute("aria-label", "Lock automation");
  padlock.setAttribute("aria-keyshortcuts", ariaKeyshortcuts(lockKeys.lock));
  padlock.setAttribute("data-automation-lock", "");
  padlock.setAttribute("data-agent-hidden", "");
  padlock.addEventListener("click", (event) =>
    automation?.lock(undefined, {
      source: event.detail === 0 ? "keyboard" : "mouse",
    })
  );
  // Its hint says what it does, and its key.
  const lockHint = make("span", "");
  const hinted = make("ui-tooltip", "contents", [
    make("ui-tooltip-trigger", "contents", [padlock]),
    make("ui-tooltip-content", HINT_CLASS, [
      lockHint,
      make("ui-tooltip-shortcut", HINT_SHORTCUT_CLASS),
    ]),
  ]);
  hinted.setAttribute("shortcut", lockKeys.lock);
  root
    .querySelector(`[${GRID_HOST}]`)
    ?.replaceChildren(menu, ...(automation ? [hinted] : []));

  const show = () => {
    const now = grid.get();
    const said = grid.stepName();
    if (named.data !== said) {
      named.data = said;
    }
    name.className = now.snap ? "" : "text-muted-foreground line-through";
    button.setAttribute(
      "aria-label",
      `${label}, ${said}${now.snap ? "" : ", off"}`
    );
    listed.show();
    Object.assign(draw, { checked: automation?.drawing() ?? false });
    const locked = automation?.locked() ?? false;
    if (padlock.getAttribute("aria-pressed") !== String(locked)) {
      padlock.setAttribute("aria-pressed", String(locked));
      padlock.replaceChildren(glyphOf(locked ? lock : lockOpen));
      lockHint.textContent = locked
        ? "Unlock automation: points move with their clips"
        : "Lock automation: points stay as clips move";
    }
  };
  show();

  const key = (event: KeyboardEvent) => {
    if (
      (event.target as Element | null)?.closest(TYPED) ||
      (options.active && !options.active())
    ) {
      return;
    }
    if (automation && matchesShortcut(event, drawKeys.draw)) {
      event.preventDefault();
      event.stopPropagation();
      automation.draw(undefined, { source: "keyboard" });
      return;
    }
    if (automation && matchesShortcut(event, lockKeys.lock)) {
      event.preventDefault();
      event.stopPropagation();
      automation.lock(undefined, { source: "keyboard" });
      return;
    }
    const command = (Object.keys(gridShortcuts) as Command[]).find((each) =>
      matchesShortcut(event, gridKeys[each])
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
  const said = [
    sayKeys(root, gridKeys),
    ...(automation ? [sayKeys(root, drawKeys), sayKeys(root, lockKeys)] : []),
  ];
  root.addEventListener("keydown", key, true);
  // The axis says the step too: a zoom changes it; the automation, the draw mode.
  const stops = [axis.subscribe(show), automation?.subscribe(show), ...said];
  return () => {
    for (const stop of stops) {
      stop?.();
    }
    root.removeEventListener("keydown", key, true);
    menu.remove();
  };
}
