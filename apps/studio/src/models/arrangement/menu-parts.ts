import "@ui-sdk/web/menu";

/** What an arrangement's own menus are made of, ui-sdk's elements, the same in every view. */
const SVG = "http://www.w3.org/2000/svg";
export const CHECK_GLYPH = "M5 12l5 5L19 7";

export const POPUP_CLASS =
  "origin-(--transform-origin) dark isolate rounded-lg border-0 bg-popover/70 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none backdrop-blur-2xl backdrop-saturate-150 max-h-(--available-height) min-w-44 overflow-y-auto overscroll-contain scrollbar-none p-1 transition-[opacity,scale] duration-150 ease-out motion-reduce:transition-none data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0";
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
