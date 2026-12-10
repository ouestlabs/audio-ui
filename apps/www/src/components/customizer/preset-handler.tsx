import { useEffect, useRef } from "react";
import { generateRandomPreset } from "shadcn/preset";
import { useConfig } from "@/hooks/use-config";
import { readPresetCode } from "@/lib/design-system/preset-code";
import { searchText, useSearchParams } from "@/lib/site/search";

const ADDRESS = { preset: searchText };

/**
 * Puts a design the page arrives with, `?preset=<code>` (or `random`), into the
 * saved choices, so it carries to the next page. A value that is no code is
 * dropped from the URL; the saved choices stay as they were.
 */
export function PresetHandler() {
  const [{ preset }, setAddress] = useSearchParams(ADDRESS);
  const [, setConfig] = useConfig();
  const handled = useRef<boolean>(false);

  useEffect(() => {
    if (handled.current || preset === null) {
      return;
    }
    handled.current = true;
    const code = preset === "random" ? generateRandomPreset() : preset;
    const design = readPresetCode(code);
    if (!design) {
      setAddress({ preset: null });
      return;
    }
    setConfig((previous) => ({ ...previous, ...design }));
    if (code !== preset) {
      setAddress({ preset: code });
    }
  }, [preset, setConfig, setAddress]);

  return null;
}
