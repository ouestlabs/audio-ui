import {
  type DesignSystemConfig,
  getThemesForBaseColor,
  type MenuColorValue,
  type RadiusValue,
  type StyleName,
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
 * square style has no radius, a translucent menu no bold accent, and the theme
 * of a base color goes with that base color alone. What is drawn and copied
 * goes through it, and the choices kept stay as the reader made them: a radius
 * comes back with a style that takes it.
 */
export function allowedDesign<
  T extends Pick<
    DesignSystemConfig,
    "baseColor" | "menuAccent" | "menuColor" | "radius" | "style" | "theme"
  >,
>(design: T): T {
  const { baseColor, menuAccent, menuColor, radius, style, theme } = design;
  const fallback = isSquareStyle(style) ? "none" : "default";
  const themes = getThemesForBaseColor(baseColor);
  return {
    ...design,
    menuAccent: isTranslucentMenu(menuColor) ? "subtle" : menuAccent,
    radius: takesRadius(style, radius) ? radius : fallback,
    theme: themes.some(({ name }) => name === theme) ? theme : baseColor,
  };
}
