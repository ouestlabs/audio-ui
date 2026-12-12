import * as React from "react";
import { LockButton } from "@/components/customizer/actions/lock-button";
import {
  type SearchGroup,
  SearchPicker,
} from "@/components/customizer/pickers/search-picker";
import { useChoices, useSetChoices } from "@/hooks/use-design";
import { useMounted } from "@/hooks/use-mounted";
import { FONTS, type Font } from "@/lib/design-system/fonts";

const FONT_GROUPS: SearchGroup[] = (["sans", "mono", "serif"] as const).map(
  (type) => ({
    heading: `${type.charAt(0).toUpperCase()}${type.slice(1)}`,
    options: FONTS.filter((font) => font.type === type).map((font) => ({
      label: font.name,
      value: font.value,
    })),
  })
);

const fontOf = (value: string) =>
  FONTS.find((font) => font.value === value) as Font;

export function FontPicker({
  label,
  param,
  isMobile,
  anchorRef,
}: {
  label: string;
  param: "font" | "fontHeading";
  isMobile: boolean;
  anchorRef: React.RefObject<HTMLDivElement | null>;
}) {
  const mounted = useMounted();
  const choices = useChoices();
  const setChoices = useSetChoices();
  const value = choices[param];
  // A heading font that follows the body's is the body's.
  const bodyFont = fontOf(choices.font);
  const font = value === "inherit" ? bodyFont : fontOf(value);

  const groups = React.useMemo<SearchGroup[]>(
    () =>
      param === "fontHeading"
        ? [
            {
              options: [
                {
                  label: bodyFont.name,
                  note: "Same as the body",
                  value: "inherit",
                },
              ],
            },
            ...FONT_GROUPS,
          ]
        : FONT_GROUPS,
    [bodyFont, param]
  );
  const handleValueChange = React.useCallback(
    (next: string) => setChoices({ [param]: next }),
    [param, setChoices]
  );

  return (
    <div className="group/picker relative">
      <SearchPicker
        anchorRef={anchorRef}
        groups={groups}
        isMobile={isMobile}
        label={label}
        onValueChange={handleValueChange}
        value={value}
      >
        <div className="min-w-0 flex-1 pr-10 text-left">
          <div className="text-site-muted-foreground text-xs">{label}</div>
          <div className="truncate font-medium text-site-foreground text-sm">
            {mounted ? font.name : "..."}
          </div>
        </div>
        {mounted ? (
          <div
            className="-translate-y-1/2 pointer-events-none absolute top-1/2 right-4 flex size-4 select-none items-center justify-center text-base text-site-foreground"
            style={{ fontFamily: font.font.style.fontFamily }}
          >
            Aa
          </div>
        ) : null}
      </SearchPicker>
      <LockButton
        className="-translate-y-1/2 absolute top-1/2 right-10"
        param={param}
      />
    </div>
  );
}
