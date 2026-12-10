import { createKeptChoice } from "@/hooks/use-kept-choice";
import { DENSITIES, SIZES } from "@/lib/docs/content/stylings";

/** The size kept: a preference of the page, `data-element-size` (an element's own is `data-size`). */
export const sizeChoice = createKeptChoice({
  attribute: "data-element-size",
  key: "audio-ui-size",
  param: "size",
  values: SIZES.map((size) => size.id),
});

/** The density kept, as `data-element-density`. */
export const densityChoice = createKeptChoice({
  attribute: "data-element-density",
  key: "audio-ui-density",
  param: "density",
  values: DENSITIES.map((density) => density.id),
});

/** How large the elements' examples are drawn, as the reader chose in the customizer: Default until they do. */
export function useSize() {
  const [chosen, choose] = sizeChoice.useChoice();
  return [chosen ?? "default", choose] as const;
}

/** How far apart the examples' parts sit, as the reader chose in the customizer: Default until they do. */
export function useDensity() {
  const [chosen, choose] = densityChoice.useChoice();
  return [chosen ?? "default", choose] as const;
}
