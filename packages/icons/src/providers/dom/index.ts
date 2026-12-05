import { type DrawnNode, draw, svgAttribute } from "../../core/draw.ts";
import type { Glyph, IconWeight } from "../../core/glyph.ts";

const SVG = "http://www.w3.org/2000/svg";

export interface IconElementOptions {
  /** The classes of the `<svg>`. */
  className?: string;
  /** Names the masks a weight needs: give each icon of a page its own. @default a fresh name */
  id?: string;
  /** Attributes of the shapes the glyph names with `data-part`, as the metronome's `needle`. */
  parts?: Record<string, Record<string, string>>;
  /** The width and height of the icon. @default "1em" */
  size?: number | string;
  /** @default "regular" */
  weight?: IconWeight;
}

let made = 0;
/** A name for the masks of an icon given none. */
const freshId = () => {
  made += 1;
  return `icon-dom-${made}`;
};

const elementOf = (
  drawn: DrawnNode,
  parts: IconElementOptions["parts"]
): SVGElement => {
  const element = document.createElementNS(SVG, drawn.tag);
  for (const [name, value] of Object.entries(drawn.attrs)) {
    element.setAttribute(svgAttribute(name), String(value));
  }
  for (const [name, value] of Object.entries(
    parts?.[String(drawn.attrs["data-part"])] ?? {}
  )) {
    element.setAttribute(name, value);
  }
  for (const child of drawn.children ?? []) {
    element.append(elementOf(child, parts));
  }
  return element;
};

/** An icon as an `<svg>` element, for a custom element or any code that writes the DOM: hidden from assistive technology, in the current text color. */
export function iconElement(
  glyph: Glyph,
  {
    className,
    id = freshId(),
    parts,
    size = "1em",
    weight = "regular",
  }: IconElementOptions = {}
): SVGSVGElement {
  const { nodes, strokeWidth } = draw(glyph, weight, id);
  const svg = document.createElementNS(SVG, "svg");
  for (const [name, value] of Object.entries({
    "aria-hidden": "true",
    fill: "none",
    height: size,
    stroke: "currentColor",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "stroke-width": strokeWidth,
    viewBox: "0 0 24 24",
    width: size,
  })) {
    svg.setAttribute(name, String(value));
  }
  if (className) {
    svg.setAttribute("class", className);
  }
  svg.append(...nodes.map((drawn) => elementOf(drawn, parts)));
  return svg;
}
