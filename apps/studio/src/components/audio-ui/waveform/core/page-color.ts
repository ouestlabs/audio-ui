/** The page's colours under and in a canvas, as the browser paints them. */

import type { Rgba } from "./oklab";

const CLEAR = /^(transparent|rgba\(0, 0, 0, 0\))$/;

const read = new Map<string, Rgba>();

/** A CSS colour as red, green, blue and alpha from 0 to 1, as the browser paints it. */
export function rgbaOf(color: string): Rgba {
  const known = read.get(color);
  if (known) {
    return known;
  }
  const pixel = document.createElement("canvas").getContext("2d", {
    willReadFrequently: true,
  });
  if (!pixel) {
    return [1, 1, 1, 1];
  }
  pixel.fillStyle = color;
  pixel.fillRect(0, 0, 1, 1);
  const [red = 255, green = 255, blue = 255, alpha = 255] = pixel.getImageData(
    0,
    0,
    1,
    1
  ).data;
  const rgba: Rgba = [red / 255, green / 255, blue / 255, alpha / 255];
  read.set(color, rgba);
  return rgba;
}

/** The colour under the canvas: the first one of it, or of what is around it, that is painted. */
export function groundOf(element: Element) {
  const view = element.ownerDocument.defaultView;
  for (
    let node: Element | null = element;
    node && view;
    node = node.parentElement
  ) {
    const { backgroundColor } = view.getComputedStyle(node);
    if (!CLEAR.test(backgroundColor)) {
      return backgroundColor;
    }
  }
  return "white";
}
