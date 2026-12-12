import * as React from "react";
import { CopyCss } from "@/components/customizer/actions/copy-css";
import { CopyPreset } from "@/components/customizer/actions/copy-preset";
import { GetCode } from "@/components/customizer/actions/get-code";
import { OpenPreset } from "@/components/customizer/actions/open-preset";
import { RandomButton } from "@/components/customizer/actions/random-button";
import { ResetButton } from "@/components/customizer/actions/reset-button";
import { ComponentPickers } from "@/components/customizer/look/component-pickers";
import {
  AxisPicker,
  SkinPicker,
} from "@/components/customizer/look/look-pickers";
import { MenuAccentPicker } from "@/components/customizer/pickers/accent-picker";
import { BaseColorPicker } from "@/components/customizer/pickers/base-color-picker";
import { ComponentLibrary } from "@/components/customizer/pickers/component-library";
import { FontPicker } from "@/components/customizer/pickers/font-picker";
import { IconLibraryPicker } from "@/components/customizer/pickers/icon-library-picker";
import {
  DensityPicker,
  SizePicker,
} from "@/components/customizer/pickers/look-pickers";
import { MenuColorPicker } from "@/components/customizer/pickers/menu-picker";
import { RadiusPicker } from "@/components/customizer/pickers/radius-picker";
import { StylePicker } from "@/components/customizer/pickers/style-picker";
import { StylingPicker } from "@/components/customizer/pickers/styling-picker";
import { ThemePicker } from "@/components/customizer/pickers/theme-picker";
import { FieldGroup } from "@/components/ui/field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useConfig } from "@/hooks/use-config";
import { useCustomizerScope } from "@/hooks/use-customizer-scope";
import { useSkin } from "@/hooks/use-skin";
import { ELEMENT_CHOICES } from "@/lib/design-system/customizer-scope";
import { AXIS_ORDER } from "@/lib/design-system/look";
import { useDesignSystemSearchParams } from "@/lib/design-system/search-params";
import { getThemesForBaseColor, STYLES } from "@/registry/config";

interface CustomizerSidebarContentProps {
  anchorRef: React.RefObject<HTMLDivElement | null>;
  isMobile: boolean;
}

export function CustomizerSidebarContent({
  isMobile,
  anchorRef,
}: CustomizerSidebarContentProps) {
  const [params] = useDesignSystemSearchParams();
  const [config] = useConfig();

  const effectiveBaseColor = params.baseColor ?? config.baseColor;

  const availableThemes = React.useMemo(
    () => getThemesForBaseColor(effectiveBaseColor),
    [effectiveBaseColor]
  );

  const [skin] = useSkin();
  // The skin and, for a skin of material, the axes it is made of: Digital has none.
  const look = (
    <>
      <SkinPicker anchorRef={anchorRef} isMobile={isMobile} />
      {skin === "digital"
        ? null
        : AXIS_ORDER.map((axis) => (
            <AxisPicker
              anchorRef={anchorRef}
              axis={axis}
              isMobile={isMobile}
              key={axis}
            />
          ))}
    </>
  );
  // On a page of the custom elements: how the examples are styled and their look, with the theme as CSS for the output.
  const forElements = useCustomizerScope() === "elements";
  const pickers = forElements ? (
    <>
      <StylingPicker anchorRef={anchorRef} isMobile={isMobile} />
      <ThemePicker
        anchorRef={anchorRef}
        isMobile={isMobile}
        label="Accent"
        themes={availableThemes}
      />
      <RadiusPicker
        anchorRef={anchorRef}
        defaultNote="0.625rem, the theme's"
        isMobile={isMobile}
      />
      <SizePicker anchorRef={anchorRef} isMobile={isMobile} />
      <DensityPicker anchorRef={anchorRef} isMobile={isMobile} />
    </>
  ) : (
    <>
      <ComponentLibrary />
      <StylePicker anchorRef={anchorRef} isMobile={isMobile} styles={STYLES} />
      <BaseColorPicker anchorRef={anchorRef} isMobile={isMobile} />
      <ThemePicker
        anchorRef={anchorRef}
        isMobile={isMobile}
        themes={availableThemes}
      />
      <IconLibraryPicker anchorRef={anchorRef} isMobile={isMobile} />
      <FontPicker
        anchorRef={anchorRef}
        isMobile={isMobile}
        label="Heading"
        param="fontHeading"
      />
      <FontPicker
        anchorRef={anchorRef}
        isMobile={isMobile}
        label="Font"
        param="font"
      />
      <RadiusPicker anchorRef={anchorRef} isMobile={isMobile} />
      <MenuColorPicker anchorRef={anchorRef} isMobile={isMobile} />
      <MenuAccentPicker anchorRef={anchorRef} isMobile={isMobile} />
    </>
  );
  return (
    <>
      <div className="scroll-fade-y no-scrollbar min-h-0 flex-1 overflow-y-auto">
        <Tabs className="p-2" defaultValue="look">
          <TabsList className="w-full">
            <TabsTrigger value="look">Look</TabsTrigger>
            <TabsTrigger value="component">Component</TabsTrigger>
          </TabsList>
          <TabsContent value="look">
            <FieldGroup className="flex flex-col gap-0">
              {look}
              <div className="flex items-center justify-between pt-3 pr-2 pb-1 pl-2.5">
                <p className="font-medium text-site-muted-foreground text-xs">
                  Design system
                </p>
                <ResetButton />
              </div>
              {pickers}
            </FieldGroup>
          </TabsContent>
          <TabsContent value="component">
            <FieldGroup className="flex flex-col gap-0">
              <ComponentPickers anchorRef={anchorRef} isMobile={isMobile} />
            </FieldGroup>
          </TabsContent>
        </Tabs>
      </div>
      <div className="mt-auto flex shrink-0 flex-col gap-2 p-3">
        {forElements ? (
          <>
            <CopyCss />
            <RandomButton choices={ELEMENT_CHOICES} />
          </>
        ) : (
          <>
            <CopyPreset />
            <div className="flex flex-wrap gap-2 *:flex-auto">
              <OpenPreset />
              <RandomButton />
            </div>
            <GetCode />
          </>
        )}
      </div>
    </>
  );
}
