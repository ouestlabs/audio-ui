import { useCallback, useMemo } from "react";
import { useConfig } from "@/hooks/use-config";
import { allowedDesign } from "@/lib/design-system/design-rules";
import { useDesignSystemSearchParams } from "@/lib/design-system/search-params";

/** The choices as the reader made them: the URL's first, the saved ones after. */
export function useChoices() {
  const [params] = useDesignSystemSearchParams();
  const [config] = useConfig();
  return useMemo(
    () => ({
      baseColor: params.baseColor ?? config.baseColor,
      font: params.font ?? config.font,
      fontHeading: params.fontHeading ?? config.fontHeading,
      iconLibrary: params.iconLibrary ?? config.iconLibrary,
      menuAccent: params.menuAccent ?? config.menuAccent,
      menuColor: params.menuColor ?? config.menuColor,
      radius: params.radius ?? config.radius,
      style: params.style ?? config.style,
      theme: params.theme ?? config.theme,
    }),
    [params, config]
  );
}

/** The design on screen: the choices made, as they allow one another. */
export function useDesign() {
  const choices = useChoices();
  return useMemo(() => allowedDesign(choices), [choices]);
}

/** Puts choices on the page and keeps them: over once the page shows them. */
export function useSetChoices() {
  const [, setParams] = useDesignSystemSearchParams();
  const [, setConfig] = useConfig();
  return useCallback(
    (choices: Partial<ReturnType<typeof useChoices>>) => {
      const shown = setParams(choices);
      setConfig((previous) => ({ ...previous, ...choices }));
      return shown;
    },
    [setParams, setConfig]
  );
}
