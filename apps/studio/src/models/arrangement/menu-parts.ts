import "@ui-sdk/web/menu";
import { formatShortcut } from "@ui-sdk/core";
import { CLIP_HUES } from "@/models/arrangement/clip-look";
import { CLIP_COLORS, type ClipColor } from "@/models/sequence";

/** What an arrangement's own menus are made of, ui-sdk's elements, the same in every view. */
const SVG = "http://www.w3.org/2000/svg";
export const CHECK_GLYPH = "M5 12l5 5L19 7";

export const POPUP_CLASS =
  "origin-(--transform-origin) dark isolate rounded-lg border-0 bg-popover/70 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none backdrop-blur-2xl backdrop-saturate-150 max-h-(--available-height) min-w-44 overflow-y-auto overscroll-contain scrollbar-none p-1 transition-[opacity,scale] duration-150 ease-out motion-reduce:transition-none data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0";

/** A hint's classes, as the transport's and the React `TooltipContent` and `TooltipShortcut`. */
export const HINT_CLASS =
  "inline-flex w-fit max-w-xs origin-(--transform-origin) items-center gap-1.5 rounded-md border-0 bg-foreground px-3 py-1.5 inset-ring-0 text-background text-xs";
export const HINT_SHORTCUT_CLASS =
  "-my-0.5 ms-0.5 -me-2 inline-flex h-5 rounded-sm min-w-5 shrink-0 items-center justify-center whitespace-nowrap bg-background px-1.5 font-medium font-mono text-foreground text-xs empty:hidden";
export const ITEM_CLASS =
  "relative flex! w-full cursor-default select-none items-center gap-2 rounded-md px-1.5 py-1 outline-none data-highlighted:bg-foreground/10 data-open:bg-foreground/10 data-disabled:opacity-50";

/** A glyph, a stroke on a 24 grid. */
export function glyphOf(path: string) {
  const svg = document.createElementNS(SVG, "svg");
  for (const [name, value] of Object.entries({
    "aria-hidden": "true",
    class: "size-4 shrink-0",
    fill: "none",
    stroke: "currentColor",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "stroke-width": "1.75",
    viewBox: "0 0 24 24",
  })) {
    svg.setAttribute(name, value);
  }
  const drawn = document.createElementNS(SVG, "path");
  drawn.setAttribute("d", path);
  svg.append(drawn);
  return svg;
}

/** An element with its classes and what is in it. */
export function make(
  tag: string,
  className: string,
  children: readonly (Node | string)[] = []
) {
  const element = document.createElement(tag);
  if (className) {
    element.setAttribute("class", className);
  }
  element.append(...children);
  return element;
}

/**
 * A menu that opens at the pointer, over an arrangement and out of it, so the
 * arrangement's keys are not the menu's. Its items go in `content`; `closed` is
 * called each time it has closed, to give the keys back.
 */
export function pointerMenu(label: string, closed: () => void) {
  const trigger = make("ui-menu-context-trigger", "fixed size-0");
  trigger.setAttribute("aria-hidden", "true");
  trigger.setAttribute("tabindex", "-1");
  const content = make("ui-menu-content", POPUP_CLASS);
  content.setAttribute("aria-label", label);
  const element = make("ui-menu", "", [trigger, content]);
  element.setAttribute("data-agent-hidden", "");
  element.addEventListener("openchangecomplete", (event) => {
    if (!(event as CustomEvent<{ value: boolean }>).detail.value) {
      closed();
    }
  });
  return {
    content,
    element,
    openAt: ({ clientX, clientY }: MouseEvent) =>
      trigger.dispatchEvent(
        new MouseEvent("contextmenu", {
          bubbles: false,
          button: 2,
          cancelable: true,
          clientX,
          clientY,
        })
      ),
  };
}

/** A line between two groups of a menu's items. */
export const separator = () =>
  make("ui-menu-separator", "-mx-1 my-1 block h-px bg-border");

/** Glyphs the menus share, a clip's, the time's and an automation lane's: strokes on a 24 grid. */
export const CUT_GLYPH =
  "M4 6.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M4 17.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M8.5 8 20 18M8.5 16 20 6";
export const COPY_GLYPH = "M8 4h12v12H8zM4 8v12h12";
export const PASTE_GLYPH = "M9 3h6v3H9zM9 4.5H5v16h14v-16h-4";
export const DUPLICATE_GLYPH = "M9 9h11v11H9zM15 9V4H4v11h5";
export const DELETE_GLYPH = "M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13";
const COLOR_GLYPH =
  "M12 4c3.5 4 5.5 6.6 5.5 9.5a5.5 5.5 0 0 1-11 0C6.5 10.6 8.5 8 12 4z";

/** An item of the menu: its glyph, its label and its keys. */
export function itemOf(
  each: { glyph: string; label: string },
  keys: string,
  value: string,
  select: () => void
) {
  const item = make("ui-menu-item", ITEM_CLASS, [
    glyphOf(each.glyph),
    make("span", "", [each.label]),
    make("span", "ms-auto ps-6 text-muted-foreground text-xs", [
      formatShortcut(keys),
    ]),
  ]);
  item.setAttribute("value", value);
  item.addEventListener("select", select);
  return item;
}

/** A menu of the clips' colours and none, under a Colour item: `pick` hears the one chosen. */
export function colorMenu(pick: (wanted: string) => void) {
  const sub = make("ui-menu-sub", "");
  const choices = make("ui-menu-radio-group", "");
  for (const name of ["none", ...CLIP_COLORS]) {
    const swatch = make("span", "size-3 shrink-0 bg-foreground");
    if (name !== "none") {
      swatch.style.backgroundColor = CLIP_HUES[name as ClipColor];
    }
    const choice = make("ui-menu-radio-item", `${ITEM_CLASS} pe-8 capitalize`, [
      swatch,
      name,
      make(
        "ui-menu-item-indicator",
        "absolute inset-e-2 flex size-4 items-center justify-center",
        [glyphOf(CHECK_GLYPH)]
      ),
    ]);
    choice.setAttribute("value", name);
    choice.setAttribute("close-on-select", "");
    choices.append(choice);
  }
  choices.addEventListener("valuechange", (event) => {
    event.stopPropagation();
    pick(String((event as CustomEvent<{ value: unknown }>).detail.value));
  });
  const trigger = make("ui-menu-sub-trigger", ITEM_CLASS, [
    glyphOf(COLOR_GLYPH),
    "Colour",
  ]);
  sub.append(trigger, make("ui-menu-sub-content", POPUP_CLASS, [choices]));
  return { choices, sub, trigger };
}
