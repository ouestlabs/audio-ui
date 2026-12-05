import { type Glyph, type Shape, SOFT_OPACITY, STROKE_WIDTH } from "./glyph.ts";

/** One element of the drawing, as plain data: a React icon and an SVG file both read it. */
export interface DrawnNode {
  attrs: Record<string, number | string>;
  children?: DrawnNode[];
  tag: string;
}

const node = (
  tag: string,
  attrs: Record<string, number | string>,
  children?: DrawnNode[]
): DrawnNode => ({ attrs, children, tag });

/** The color of an ink an app sets, the text's where it sets none. */
const INK_COLOR = {
  accent: "var(--icon-accent, currentColor)",
  record: "var(--icon-record, currentColor)",
} as const;

/** What a stroke's kind changes of a shape: square ends, a dash, a body filled and no line. */
const KIND = {
  bar: { strokeLinecap: "butt" },
  dash: { strokeDasharray: "1.5 1.5", strokeLinecap: "butt" },
  fill: { fill: "currentColor", stroke: "none" },
} as const;

const of = (shape: Shape): DrawnNode => {
  const attrs: Record<string, number | string> = {
    ...shape.attrs,
    ...(shape.kind ? KIND[shape.kind] : {}),
  };
  if (shape.ink === "soft") {
    attrs.opacity = SOFT_OPACITY;
  } else if (shape.ink) {
    attrs.style = `${shape.kind === "fill" ? "fill" : "stroke"}:${INK_COLOR[shape.ink]}`;
  }
  return node(shape.tag, attrs);
};

/** A mask over the 24 grid: what it leaves is under white, what it takes out is drawn in black. */
const maskOf = (id: string, out: DrawnNode[]) =>
  node(
    "mask",
    { height: 24, id, maskUnits: "userSpaceOnUse", width: 24, x: 0, y: 0 },
    [
      node("rect", { fill: "white", height: 24, stroke: "none", width: 24 }),
      ...out,
    ]
  );

/**
 * What a glyph draws, and the stroke it is drawn with. A cut shape is not
 * drawn: what the shapes before it drew goes under a mask that takes it out,
 * as a ground laid over them. `id` names the masks.
 */
export function draw(glyph: Glyph, id: string) {
  let nodes: DrawnNode[] = [];
  let index = 0;
  for (const shape of glyph) {
    if (!shape.cut) {
      nodes.push(of(shape));
      continue;
    }
    const maskId = `${id}-cut${index}`;
    index += 1;
    nodes = [
      maskOf(maskId, [
        node(shape.tag, { ...shape.attrs, fill: "black", stroke: "none" }),
      ]),
      node("g", { mask: `url(#${maskId})` }, nodes),
    ];
  }
  return { nodes, strokeWidth: STROKE_WIDTH };
}

const KEBAB = /[A-Z]/g;

/**
 * The name an attribute of a drawn node has in SVG markup and in the DOM:
 * `strokeWidth` is `stroke-width`, and the attributes SVG spells in camel
 * case (`maskUnits`) keep it.
 */
export const svgAttribute = (name: string) =>
  name === "maskUnits"
    ? name
    : name.replace(KEBAB, (c) => `-${c.toLowerCase()}`);

// A short fingerprint of the shapes, so the mask of an icon has a name of its own.
const fingerprint = (glyph: Glyph) => {
  let hash = 0;
  for (const char of JSON.stringify(glyph)) {
    hash = (hash * 31 + char.charCodeAt(0)) | 0;
  }
  return Math.abs(hash).toString(36);
};

const serialize = (drawn: DrawnNode): string => {
  const attrs = Object.entries(drawn.attrs)
    .map(([name, value]) => ` ${svgAttribute(name)}="${value}"`)
    .join("");
  return drawn.children
    ? `<${drawn.tag}${attrs}>${drawn.children.map(serialize).join("")}</${drawn.tag}>`
    : `<${drawn.tag}${attrs}/>`;
};

/**
 * The glyph as an SVG file's text, to paste or to save: the same drawing the
 * icon renders, in the current text color.
 */
export function toSvg(glyph: Glyph, { size = 24 }: { size?: number } = {}) {
  const { nodes, strokeWidth } = draw(glyph, `icon-${fingerprint(glyph)}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${nodes.map(serialize).join("")}</svg>`;
}
