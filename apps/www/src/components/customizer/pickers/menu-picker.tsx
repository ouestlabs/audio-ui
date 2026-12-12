import { MenuIcon } from "@audio-ui/icons/react";
import { usePreference } from "@ui-sdk/react/preferences";
import { useCallback } from "react";
import { LockButton } from "@/components/customizer/actions/lock-button";
import {
  Picker,
  PickerContent,
  PickerGroup,
  PickerLabel,
  PickerRadioGroup,
  PickerRadioItem,
  PickerSeparator,
  PickerTrigger,
  usePickerSide,
} from "@/components/customizer/pickers/picker";
import { useDesign, useSetChoices } from "@/hooks/use-design";
import { useMounted } from "@/hooks/use-mounted";
import { isTranslucentMenu } from "@/lib/design-system/design-rules";
import { colorScheme } from "@/lib/site/color-scheme";
import type { MenuColorValue } from "@/registry/config";

// ── Types ──

type ColorChoice = "default" | "inverted";

// ── Helpers ──

function getMenuColorValue(
  color: ColorChoice,
  translucent: boolean
): MenuColorValue {
  if (color === "default") {
    return translucent ? "default-translucent" : "default";
  }
  return translucent ? "inverted-translucent" : "inverted";
}

const MENU_OPTIONS: { value: MenuColorValue; label: string }[] = [
  { label: "Default / Solid", value: "default" },
  { label: "Default / Translucent", value: "default-translucent" },
  { label: "Inverted / Solid", value: "inverted" },
  { label: "Inverted / Translucent", value: "inverted-translucent" },
];

// ── Component ──

export function MenuColorPicker({
  isMobile,
  anchorRef,
}: {
  isMobile: boolean;
  anchorRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { resolved: resolvedTheme } = usePreference(colorScheme);
  const mounted = useMounted();
  const { menuColor } = useDesign();
  const setChoices = useSetChoices();
  const isDark = mounted && resolvedTheme === "dark";

  const colorChoice: ColorChoice = menuColor.startsWith("inverted")
    ? "inverted"
    : "default";
  const translucent = isTranslucentMenu(menuColor);
  const currentMenu = MENU_OPTIONS.find((m) => m.value === menuColor);

  const handleColorChange = useCallback(
    (value: string) =>
      setChoices({
        menuColor: getMenuColorValue(value as ColorChoice, translucent),
      }),
    [setChoices, translucent]
  );
  const handleSurfaceChange = useCallback(
    (value: string) =>
      setChoices({
        menuColor: getMenuColorValue(colorChoice, value === "translucent"),
      }),
    [colorChoice, setChoices]
  );

  return (
    <div className="group/picker relative">
      <Picker>
        <PickerTrigger>
          <div className="min-w-0 flex-1 pr-10 text-left">
            <div className="text-site-muted-foreground text-xs">Menu</div>
            <div className="truncate font-medium text-site-foreground text-sm">
              {mounted ? currentMenu?.label : "..."}
            </div>
          </div>
          <div className="-translate-y-1/2 pointer-events-none absolute top-1/2 right-4 flex size-4 select-none items-center justify-center text-base text-site-foreground">
            <MenuIcon className="size-4" />
          </div>
        </PickerTrigger>
        <PickerContent
          align={isMobile ? "center" : "start"}
          anchor={isMobile ? anchorRef : undefined}
          side={usePickerSide(isMobile)}
        >
          <PickerGroup>
            <PickerLabel>Color</PickerLabel>
            <PickerRadioGroup
              onValueChange={handleColorChange}
              value={colorChoice}
            >
              <PickerRadioItem closeOnClick={isMobile} value="default">
                Default
              </PickerRadioItem>
              <PickerRadioItem
                closeOnClick={isMobile}
                disabled={isDark}
                value="inverted"
              >
                Inverted
              </PickerRadioItem>
            </PickerRadioGroup>
          </PickerGroup>
          <PickerSeparator />
          <PickerGroup>
            <PickerLabel>Appearance</PickerLabel>
            <PickerRadioGroup
              onValueChange={handleSurfaceChange}
              value={translucent ? "translucent" : "solid"}
            >
              <PickerRadioItem closeOnClick={isMobile} value="solid">
                Solid
              </PickerRadioItem>
              <PickerRadioItem closeOnClick={isMobile} value="translucent">
                Translucent
              </PickerRadioItem>
            </PickerRadioGroup>
          </PickerGroup>
        </PickerContent>
      </Picker>
      <LockButton
        className="-translate-y-1/2 absolute top-1/2 right-10"
        param="menuColor"
      />
    </div>
  );
}
