import * as React from "react";
import { LockButton } from "@/components/customizer/actions/lock-button";
import {
  Picker,
  PickerContent,
  PickerGroup,
  PickerRadioGroup,
  PickerRadioItem,
  PickerSeparator,
  PickerTrigger,
  usePickerSide,
} from "@/components/customizer/pickers/picker";
import { useDesign, useSetChoices } from "@/hooks/use-design";
import { useMounted } from "@/hooks/use-mounted";
import { isSquareStyle, takesRadius } from "@/lib/design-system/design-rules";
import { getStyle, RADII, type RadiusValue } from "@/registry/config";

export function RadiusPicker({
  isMobile,
  anchorRef,
  defaultNote = "Use radius from style",
}: {
  isMobile: boolean;
  anchorRef: React.RefObject<HTMLDivElement | null>;
  /** What the default radius is: the style's, or the theme's where no style applies. */
  defaultNote?: string;
}) {
  const mounted = useMounted();
  const design = useDesign();
  const setChoices = useSetChoices();
  const square = isSquareStyle(design.style);
  const currentRadius = RADII.find((radius) => radius.name === design.radius);
  const defaultRadius = RADII.find((radius) => radius.name === "default");
  const otherRadii = RADII.filter((radius) => radius.name !== "default");

  const handleValueChange = React.useCallback(
    (value: string) => setChoices({ radius: value as RadiusValue }),
    [setChoices]
  );

  return (
    <div className="group/picker relative">
      <Picker>
        <PickerTrigger disabled={mounted && square}>
          <div className="flex flex-col justify-start text-left">
            <div className="text-site-muted-foreground text-xs">
              {mounted && square
                ? `Radius, set by ${getStyle(design.style)?.title}`
                : "Radius"}
            </div>
            <div className="font-medium text-site-foreground text-sm">
              {mounted ? currentRadius?.label : "..."}
            </div>
          </div>
          <div className="-translate-y-1/2 pointer-events-none absolute top-1/2 right-4 flex size-4 rotate-90 select-none items-center justify-center text-site-foreground">
            <div
              aria-hidden="true"
              className="size-3 border-current border-t-2 border-l-2 transition-[border-radius] duration-150"
              style={{ borderTopLeftRadius: "var(--radius)" }}
            />
          </div>
        </PickerTrigger>
        <PickerContent
          align={isMobile ? "center" : "start"}
          anchor={isMobile ? anchorRef : undefined}
          side={usePickerSide(isMobile)}
        >
          <PickerRadioGroup
            onValueChange={handleValueChange}
            value={currentRadius?.name}
          >
            <PickerGroup>
              {defaultRadius && (
                <PickerRadioItem
                  key={defaultRadius.name}
                  value={defaultRadius.name}
                >
                  <div className="flex flex-col justify-start pointer-coarse:gap-1">
                    <div>{defaultRadius.label}</div>
                    <div className="pointer-coarse:text-sm text-site-muted-foreground text-xs">
                      {defaultNote}
                    </div>
                  </div>
                </PickerRadioItem>
              )}
            </PickerGroup>
            <PickerSeparator />
            <PickerGroup>
              {otherRadii.map((radius) => (
                <PickerRadioItem
                  disabled={!takesRadius(design.style, radius.name)}
                  key={radius.name}
                  value={radius.name}
                >
                  {radius.label}
                </PickerRadioItem>
              ))}
            </PickerGroup>
          </PickerRadioGroup>
        </PickerContent>
      </Picker>
      <LockButton
        className="-translate-y-1/2 absolute top-1/2 right-10"
        param="radius"
      />
    </div>
  );
}
