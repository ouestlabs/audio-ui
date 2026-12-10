import { createKeptChoice } from "@/hooks/use-kept-choice";
import { DEFAULT_STYLING, STYLINGS } from "@/lib/docs/content/stylings";

/** The styling kept: a preference of the page, `data-styling`. */
export const stylingChoice = createKeptChoice({
  attribute: "data-styling",
  key: "audio-ui-styling",
  param: "styling",
  values: STYLINGS.map((styling) => styling.id),
});

/**
 * How the elements' examples write their styles, as the reader chose it in the
 * customizer: kept in their browser and in the address as `?styling=`. CSS
 * until they choose, on the server too.
 */
export function useStyling() {
  const [chosen, choose] = stylingChoice.useChoice();
  return [chosen ?? DEFAULT_STYLING, choose] as const;
}
