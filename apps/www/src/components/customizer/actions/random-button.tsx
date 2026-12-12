import { useShortcut } from "@ui-sdk/react/shortcuts";
import { useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useChoices, useSetChoices } from "@/hooks/use-design";
import { useLocks } from "@/hooks/use-locks";
import { FONTS } from "@/lib/design-system/fonts";
import {
  applyBias,
  RANDOMIZE_BIASES,
} from "@/lib/design-system/randomize-biases";
import { outsideTypeahead } from "@/lib/site/outside-typeahead";
import {
  BASE_COLORS,
  type FontHeadingValue,
  getThemesForBaseColor,
  iconLibraries,
  MENU_ACCENTS,
  MENU_COLORS,
  RADII,
  STYLES,
} from "@/registry/config";

const FONT_HEADINGS: readonly FontHeadingValue[] = [
  "inherit",
  ...FONTS.map((font) => font.value),
];

function randomItem<T>(array: readonly T[]): T {
  return array[Math.floor(Math.random() * array.length)];
}

/** Shuffles the design: every choice, or only `choices` when given, a locked one keeping its value as the others not given do. */
export function RandomButton({ choices }: { choices?: ReadonlySet<string> }) {
  const { locks } = useLocks();
  const current = useChoices();
  const setChoices = useSetChoices();

  const shuffle = useCallback(() => {
    const pick = <K extends keyof typeof current>(
      key: K,
      random: () => (typeof current)[K]
    ) =>
      locks.has(key) || (choices && !choices.has(key))
        ? current[key]
        : random();

    const baseColor = pick("baseColor", () => randomItem(BASE_COLORS).name);
    const style = pick("style", () => randomItem(STYLES).name);
    const fonts = applyBias(
      FONTS,
      { baseColor, style },
      RANDOMIZE_BIASES.fonts
    );
    setChoices({
      baseColor,
      font: pick("font", () => randomItem(fonts).value),
      fontHeading: pick("fontHeading", () => randomItem(FONT_HEADINGS)),
      iconLibrary: pick(
        "iconLibrary",
        () => randomItem(Object.values(iconLibraries)).name
      ),
      menuAccent: pick("menuAccent", () => randomItem(MENU_ACCENTS).value),
      menuColor: pick("menuColor", () => randomItem(MENU_COLORS).value),
      radius: pick("radius", () => randomItem(RADII).name),
      style,
      theme: pick(
        "theme",
        () => randomItem(getThemesForBaseColor(baseColor)).name
      ),
    });
  }, [choices, current, locks, setChoices]);
  useShortcut("r", shuffle, {
    description: "Shuffle the design",
    when: outsideTypeahead,
  });

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button aria-keyshortcuts="r" onClick={shuffle} variant="outline" />
        }
      >
        Shuffle
      </TooltipTrigger>
      <TooltipContent className="flex items-center gap-2 pr-1">
        Try a random design <Kbd>R</Kbd>
      </TooltipContent>
    </Tooltip>
  );
}
