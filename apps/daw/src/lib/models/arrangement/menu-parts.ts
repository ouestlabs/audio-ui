import { glyphs } from "@audio-ui/icons";
import "@ui-sdk/web/color-picker";
import "@ui-sdk/web/menu";
import "@ui-sdk/web/popover";
import type { Glyph } from "@audio-ui/icons";
import { iconElement } from "@audio-ui/icons/dom";
import { formatShortcut } from "@ui-sdk/core";
import { colorDistance, parseColor } from "@ui-sdk/core/color";
import type { UiColorPickerElement } from "@ui-sdk/web/color-picker";
import type { UiPopoverElement } from "@ui-sdk/web/popover";
import { CLIP_COLORS, wearable } from "../sequence";
import { CLIP_HUES, hueOf } from "./clip-look";

/** What an arrangement's own menus are made of, ui-sdk's elements, the same in every view: the style's shape, inverted and translucent. */

export const POPUP_CLASS =
  "dark data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-closed:zoom-out-95 data-open:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 ring-foreground/10 bg-popover text-popover-foreground min-w-32 rounded-none shadow-md ring-1 duration-100 animate-none! relative bg-popover/70 backdrop-blur-2xl backdrop-saturate-150 **:data-[slot$=-item]:focus:bg-foreground/10 **:data-[slot$=-item]:data-highlighted:bg-foreground/10 **:data-[slot$=-item]:focus:text-foreground **:data-[slot$=-item]:data-highlighted:text-foreground **:data-[slot$=-separator]:bg-foreground/5 **:data-[slot$=-trigger]:focus:bg-foreground/10 **:data-[slot$=-trigger]:focus:text-foreground **:data-[slot$=-trigger]:aria-expanded:text-foreground **:data-[slot$=-trigger]:aria-expanded:bg-foreground/10! **:data-[variant=destructive]:focus:bg-foreground/10! **:data-[variant=destructive]:text-accent-foreground! **:data-[variant=destructive]:**:text-accent-foreground! origin-(--transform-origin) isolate border-0 outline-none max-h-(--available-height) min-w-44 overflow-y-auto overscroll-contain scrollbar-none p-1 transition-[opacity,scale] duration-150 ease-out motion-reduce:transition-none data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0";

/** A hint's classes, as the transport's and the React `TooltipContent` and `TooltipShortcut`. */
export const HINT_CLASS =
  "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in-0 data-[state=delayed-open]:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 inline-flex items-center gap-1.5 rounded-none px-3 py-1.5 text-xs has-data-[slot=kbd]:pr-1.5 **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-50 **:data-[slot=kbd]:rounded-none inline-flex w-fit max-w-xs origin-(--transform-origin) items-center gap-1.5 border-0 inset-ring-0";
export const HINT_SHORTCUT_CLASS =
  "-my-0.5 ms-0.5 -me-2 inline-flex h-5 rounded-sm min-w-5 shrink-0 items-center justify-center whitespace-nowrap bg-background px-1.5 font-medium font-mono text-foreground text-xs empty:hidden";
export const ITEM_CLASS =
  "focus:bg-accent focus:text-accent-foreground data-[variant=destructive]:text-destructive data-[variant=destructive]:focus:bg-destructive/10 dark:data-[variant=destructive]:focus:bg-destructive/20 data-[variant=destructive]:focus:text-destructive data-[variant=destructive]:*:[svg]:text-destructive not-data-[variant=destructive]:focus:**:text-accent-foreground gap-2 rounded-none px-2 py-2 text-xs data-inset:pl-7 [&_svg:not([class*='size-'])]:size-4 relative flex! w-full cursor-default select-none items-center outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-open:bg-accent data-open:text-accent-foreground data-disabled:opacity-50";

/** A glyph of the package, as the menus draw it. */
export const glyphOf = (glyph: Glyph) =>
  iconElement(glyph, { className: "size-4 shrink-0" });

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
  element.replaceChildren(...children);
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

/** The check of a checkbox or a radio item, at its end. */
export const indicator = () =>
  make(
    "ui-menu-item-indicator",
    "absolute inset-e-2 flex size-4 items-center justify-center",
    [glyphOf(glyphs.check)]
  );

/** A line between two groups of a menu's items. */
export const separator = () =>
  make("ui-menu-separator", "bg-border -mx-1 h-px block");

/** An item of the menu: its glyph, its label and its keys. */
export function itemOf(
  each: { glyph: Glyph; label: string },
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

/** The colour picker's popup, as the style draws a popover, inverted and translucent as the menus, as wide as its area. */
const PICKER_CLASS =
  "dark bg-popover text-popover-foreground data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-closed:zoom-out-95 data-open:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 ring-foreground/10 flex flex-col gap-2.5 rounded-none p-2.5 text-xs shadow-md ring-1 duration-100 animate-none! relative bg-popover/70 backdrop-blur-2xl backdrop-saturate-150 **:data-[slot$=-item]:focus:bg-foreground/10 **:data-[slot$=-item]:data-highlighted:bg-foreground/10 **:data-[slot$=-item]:focus:text-foreground **:data-[slot$=-item]:data-highlighted:text-foreground **:data-[slot$=-separator]:bg-foreground/5 **:data-[slot$=-trigger]:focus:bg-foreground/10 **:data-[slot$=-trigger]:focus:text-foreground **:data-[slot$=-trigger]:aria-expanded:text-foreground **:data-[slot$=-trigger]:aria-expanded:bg-foreground/10! **:data-[variant=destructive]:focus:bg-foreground/10! **:data-[variant=destructive]:text-accent-foreground! **:data-[variant=destructive]:**:text-accent-foreground! origin-(--transform-origin) isolate w-60 border-0 p-2.5 outline-none transition-[opacity,scale] duration-150 ease-out motion-reduce:transition-none data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0";
/** A hue among the picker's swatches, the button its element holds: ringed while it is the colour. */
const SWATCH_CLASS =
  "block size-6 rounded-md rounded-none ring-1 ring-foreground/15 outline-none [background:var(--color-picker-color)] focus-visible:ring-2 focus-visible:ring-ring data-[selected]:ring-2 data-[selected]:ring-foreground";
/** A thumb of the picker, centred on its point, filled with the colour it holds. */
const THUMB_CLASS =
  "absolute block size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full rounded-none border-2 border-foreground shadow-sm ring-1 ring-background/40 outline-none [background:var(--color-picker-color)] focus-visible:ring-2 focus-visible:ring-ring";
/** Closer than this, as ΔEOK, a colour picked is a hue's: well under what an eye tells apart. */
const SAME_HUE = 0.005;
/** What the picker starts at for what wears no colour: a grey, no hue's. */
const NO_HUE = "#808080";

/** A colour picked, as what wears it: a hue's name when it is one, else its hex. */
const wornAs = (value: string) => {
  const picked = parseColor(value);
  const hue =
    picked &&
    CLIP_COLORS.find((name) => {
      const each = parseColor(CLIP_HUES[name]);
      return each !== null && colorDistance(each, picked) < SAME_HUE;
    });
  return hue ?? value.toLowerCase();
};

/**
 * The Colour… item of a menu, and the picker it opens where that menu was
 * once it has closed: ui-sdk's colour picker in a popover, the hues as
 * swatches, then an area, a hue, the colour as a hex, and None. `pick` hears
 * each colour chosen as its gesture ends: a hue's name, a hex such as
 * `#3e63dd`, or `"none"`. `prepare` says, as the menu opens, where it is and
 * what colour it is about; append `element` beside the menu's.
 */
export function colorChoice(menu: HTMLElement, pick: (wanted: string) => void) {
  const anchor = make("span", "pointer-events-none fixed size-0");
  anchor.setAttribute("aria-hidden", "true");
  /** The colour of what the menu is open on, and the one its item was chosen for. */
  let now: string | null = null;
  let asked: string | null | undefined;
  const item = itemOf(
    { glyph: glyphs.droplet, label: "Colour…" },
    "",
    "color",
    () => {
      asked = now;
    }
  );
  const input = make(
    "input",
    "h-7 w-full min-w-0 rounded-md rounded-none border border-input bg-transparent px-2 font-mono text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
  );
  input.setAttribute("aria-label", "Colour as a hex");
  const none = make(
    "button",
    "h-7 shrink-0 rounded-md rounded-none px-2 text-xs outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring",
    ["None"]
  );
  none.setAttribute("type", "button");
  const swatches = make(
    "ui-color-picker-swatches",
    "flex flex-wrap gap-1.5",
    CLIP_COLORS.map((name) => {
      const swatch = make("ui-color-picker-swatch-item", "contents", [
        make("button", SWATCH_CLASS),
      ]);
      swatch.setAttribute("value", CLIP_HUES[name]);
      return swatch;
    })
  );
  swatches.setAttribute("aria-label", "Hues");
  const area = make(
    "ui-color-picker-area",
    "relative block h-28 w-full rounded-md rounded-none [background:var(--color-area-background)]",
    [make("ui-color-picker-area-thumb", THUMB_CLASS)]
  );
  const hue = make(
    "ui-color-picker-slider",
    "relative block h-3 w-full rounded-full rounded-none [background:var(--color-slider-background)]",
    [make("ui-color-picker-slider-thumb", `${THUMB_CLASS} top-1/2`)]
  );
  hue.setAttribute("channel", "hue");
  const picker = make("ui-color-picker", "flex flex-col gap-2.5", [
    swatches,
    area,
    hue,
    make("div", "flex items-center gap-2", [
      make(
        "ui-color-picker-swatch",
        "block size-7 shrink-0 rounded-md rounded-none ring-1 ring-foreground/15 [background:var(--color-picker-color)]"
      ),
      make("ui-color-picker-input", "flex min-w-0 flex-1", [input]),
      none,
    ]),
  ]) as UiColorPickerElement;
  picker.setAttribute("aria-label", "Colour");
  picker.setAttribute("format", "hex");
  const content = make("ui-popover-content", PICKER_CLASS, [picker]);
  content.setAttribute("align", "start");
  content.setAttribute("side-offset", "4");
  const popover = make("ui-popover", "", [content]) as UiPopoverElement;
  popover.setAttribute("data-agent-hidden", "");

  // Its colour set as it opens is no choice of the person's.
  let setting = false;
  picker.addEventListener("valuecommit", (event) => {
    const { reason, value } = (
      event as CustomEvent<{ reason: string; value: string }>
    ).detail;
    if (setting) {
      return;
    }
    pick(wornAs(value));
    if (reason === "item-press") {
      popover.api.close();
    }
  });
  none.addEventListener("click", () => {
    pick("none");
    popover.api.close();
  });
  menu.addEventListener("openchangecomplete", (event) => {
    if ((event as CustomEvent<{ value: boolean }>).detail.value) {
      return;
    }
    if (asked === undefined) {
      return;
    }
    const color = asked;
    asked = undefined;
    setting = true;
    picker.api.setValue(color && wearable(color) ? hueOf(color) : NO_HUE, {
      reason: "imperative",
    });
    setting = false;
    // The menu gives the focus back to the arrangement a frame after it closes, which would close a picker open before.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => popover.api.open({ anchor }))
    );
  });
  return {
    element: make("div", "contents", [anchor, popover]),
    item,
    prepare: ({ clientX, clientY }: MouseEvent, color: string | null) => {
      Object.assign(anchor.style, {
        left: `${clientX}px`,
        top: `${clientY}px`,
      });
      now = color;
    },
  };
}