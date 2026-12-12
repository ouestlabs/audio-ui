import { usePreference } from "@ui-sdk/react/preferences";
import * as React from "react";
import { LockButton } from "@/components/customizer/actions/lock-button";
import {
  type SearchGroup,
  SearchPicker,
} from "@/components/customizer/pickers/search-picker";
import { useChoices, useSetChoices } from "@/hooks/use-design";
import { useMounted } from "@/hooks/use-mounted";
import { colorScheme } from "@/lib/site/color-scheme";
import { cn } from "@/lib/utils";
import { BASE_COLORS, type Theme, type ThemeName } from "@/registry/config";

const BASE_COLOR_NAMES = new Set(
  BASE_COLORS.map((baseColor) => baseColor.name)
);
const isBaseColor = (theme: Theme) => BASE_COLOR_NAMES.has(theme.name);

/** A theme's color: its primary, or the muted one of a base color, whose primary is black or white. */
function Swatch({ className, theme }: { className?: string; theme: Theme }) {
  const { resolved } = usePreference(colorScheme);
  const color =
    theme.cssVars?.[resolved === "dark" ? "dark" : "light"]?.[
      isBaseColor(theme) ? "muted-foreground" : "primary"
    ];
  return (
    <span
      className={cn("site-rounded-full size-4 shrink-0", className)}
      style={{ backgroundColor: color }}
    />
  );
}

const optionOf = (theme: Theme) => ({
  icon: <Swatch theme={theme} />,
  label: theme.title ?? theme.name,
  value: theme.name,
});

export function ThemePicker({
  themes,
  isMobile,
  anchorRef,
  label = "Theme",
}: {
  themes: readonly Theme[];
  isMobile: boolean;
  anchorRef: React.RefObject<HTMLDivElement | null>;
  /** What the choice is called: the accent, for the custom elements. */
  label?: string;
}) {
  const mounted = useMounted();
  const choices = useChoices();
  const setChoices = useSetChoices();
  const current = themes.find((theme) => theme.name === choices.theme);

  const groups = React.useMemo<SearchGroup[]>(
    () => [
      {
        options: themes
          .filter(isBaseColor)
          .map((theme) => ({ ...optionOf(theme), note: "Match base color" })),
      },
      {
        heading: "Colors",
        options: themes
          .filter((theme) => !isBaseColor(theme))
          .map((theme) => optionOf(theme)),
      },
    ],
    [themes]
  );
  const handleValueChange = React.useCallback(
    (value: string) => setChoices({ theme: value as ThemeName }),
    [setChoices]
  );

  // The theme of a base color goes with it: the one picked since takes its place.
  const first = themes[0]?.name;
  React.useEffect(() => {
    if (!current && first) {
      setChoices({ theme: first });
    }
  }, [current, first, setChoices]);

  return (
    <div className="group/picker relative">
      <SearchPicker
        anchorRef={anchorRef}
        groups={groups}
        isMobile={isMobile}
        label={label}
        onValueChange={handleValueChange}
        value={choices.theme}
      >
        <div className="min-w-0 flex-1 pr-10 text-left">
          <div className="text-site-muted-foreground text-xs">{label}</div>
          <div className="truncate font-medium text-site-foreground text-sm">
            {mounted ? current?.title : "..."}
          </div>
        </div>
        {mounted && current ? (
          <Swatch
            className="-translate-y-1/2 pointer-events-none absolute top-1/2 right-4"
            theme={current}
          />
        ) : null}
      </SearchPicker>
      <LockButton
        className="-translate-y-1/2 absolute top-1/2 right-10"
        param="theme"
      />
    </div>
  );
}
