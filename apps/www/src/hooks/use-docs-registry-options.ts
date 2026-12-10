import { useConfig, useConfigKept } from "@/hooks/use-config";
import {
  getSelectedRegistryStyleName,
  resolveRegistryIconLibrary,
  resolveRegistryStyleName,
} from "@/lib/docs/content/docs-registry-options";
import type { IconLibraryName } from "@/registry/config";

/** The style and icon library a docs example is shown in: the page's own until the reader has saved a choice, then theirs. */
export function useDocsRegistryOptions(
  styleName?: string,
  iconLibrary?: IconLibraryName
) {
  const pageStyleName = resolveRegistryStyleName(styleName);
  const pageIconLibrary = resolveRegistryIconLibrary(
    iconLibrary,
    pageStyleName
  );
  const [config] = useConfig();
  const hasStoredConfig = useConfigKept();

  if (!hasStoredConfig) {
    return { iconLibrary: pageIconLibrary, styleName: pageStyleName };
  }
  const selectedStyleName = getSelectedRegistryStyleName(
    config.base,
    config.style
  );
  return {
    iconLibrary: resolveRegistryIconLibrary(
      config.iconLibrary,
      selectedStyleName
    ),
    styleName: selectedStyleName,
  };
}
