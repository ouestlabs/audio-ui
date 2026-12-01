/** The bench's width, in pixels, when someone sets one. */
export const widthLimits = Object.freeze({ initial: 240, max: 960, min: 120 });

/** A width from the link: a number in the limits, or `null` for none. */
export function readWidth(value: unknown) {
  const width = Math.round(Number(value));
  if (Number.isNaN(width) || width === 0) {
    return null;
  }
  return Math.min(widthLimits.max, Math.max(widthLimits.min, width));
}
