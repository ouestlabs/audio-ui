import { h, type VNode } from "vue";
import { type DrawnNode, draw, svgAttribute } from "../../core/draw.ts";
import type { Glyph, IconWeight } from "../../core/glyph.ts";

export interface IconVNodeOptions {
  /** The classes of the `<svg>`. */
  class?: string;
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
  return `icon-vue-${made}`;
};

const attrsOf = (attrs: DrawnNode["attrs"]) =>
  Object.fromEntries(
    Object.entries(attrs).map(([name, value]) => [svgAttribute(name), value])
  );

const vnodeOf = (drawn: DrawnNode, parts: IconVNodeOptions["parts"]): VNode =>
  h(
    drawn.tag,
    {
      ...attrsOf(drawn.attrs),
      ...parts?.[String(drawn.attrs["data-part"])],
    },
    drawn.children?.map((child) => vnodeOf(child, parts))
  );

/** An icon as a Vue `<svg>` node, for a render function: hidden from assistive technology, in the current text color. */
export function iconVNode(
  glyph: Glyph,
  {
    class: className,
    id = freshId(),
    parts,
    size = "1em",
    weight = "regular",
  }: IconVNodeOptions = {}
): VNode {
  const { nodes, strokeWidth } = draw(glyph, weight, id);
  return h(
    "svg",
    {
      "aria-hidden": "true",
      class: className,
      fill: "none",
      height: size,
      stroke: "currentColor",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "stroke-width": strokeWidth,
      viewBox: "0 0 24 24",
      width: size,
    },
    nodes.map((drawn) => vnodeOf(drawn, parts))
  );
}
