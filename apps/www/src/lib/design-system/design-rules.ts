import type {
  DesignSystemConfig,
  MenuColorValue,
  RadiusValue,
  StyleName,
} from "@/registry/config";

/** The styles drawn with square corners alone: their radius is not the reader's to pick. */
export const isSquareStyle = (style: StyleName) =>
  style === "lyra" || style === "sera";

/** Whether a style takes a radius: Rhea stops before the large one. */
export const takesRadius = (style: StyleName, radius: RadiusValue) =>
  isSquareStyle(style)
    ? radius === "none"
    : !(style === "rhea" && radius === "large");

export const isTranslucentMenu = (menuColor: MenuColorValue) =>
  menuColor === "default-translucent" || menuColor === "inverted-translucent";

/**
 * A design as its own choices allow it, by the rules of shadcn's create page: a
 * square style has no radius, and a translucent menu no bold accent. What is
 * drawn and copied goes through it, and the choices kept stay as the reader
 * made them: a radius comes back with a style that takes it.
 */
export function allowedDesign<
  T extends Pick<
    DesignSystemConfig,
    "menuAccent" | "menuColor" | "radius" | "style"
  >,
>(design: T): T {
  const { menuAccent, menuColor, radius, style } = design;
  const fallback = isSquareStyle(style) ? "none" : "default";
  return {
    ...design,
    menuAccent: isTranslucentMenu(menuColor) ? "subtle" : menuAccent,
    radius: takesRadius(style, radius) ? radius : fallback,
  };
}
