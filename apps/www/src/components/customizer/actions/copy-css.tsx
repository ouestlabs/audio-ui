import { CheckIcon, CopyIcon } from "@audio-ui/icons/react";
import { useCallback } from "react";
import { Button } from "@/components/ui/button";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { useDesign } from "@/hooks/use-design";
import { useDensity, useSize } from "@/hooks/use-look";
import { useStyling } from "@/hooks/use-styling";
import { themeStylesheet } from "@/lib/design-system/theme-stylesheet";
import { DEFAULT_CONFIG } from "@/registry/config";

/** The theme on screen as CSS, in the styling the examples show, for the custom elements in a project of any framework: one click copies it. */
export function CopyCss() {
  const design = useDesign();
  const [styling] = useStyling();
  const [size] = useSize();
  const [density] = useDensity();
  const { copyToClipboard, isCopied } = useCopyToClipboard();
  const label = styling === "tailwind" ? "Copy Tailwind theme" : "Copy CSS";
  const shown = isCopied ? "Copied" : label;

  const copy = useCallback(() => {
    copyToClipboard(
      themeStylesheet({ ...DEFAULT_CONFIG, ...design }, styling, {
        density,
        size,
      })
    );
  }, [copyToClipboard, density, design, size, styling]);

  return (
    <Button
      aria-label={
        styling === "tailwind"
          ? "Copy the Tailwind theme"
          : "Copy the theme as CSS"
      }
      className="justify-between"
      onClick={copy}
      variant="outline"
    >
      <span className="truncate">{shown}</span>
      {isCopied ? (
        <CheckIcon aria-hidden="true" />
      ) : (
        <CopyIcon aria-hidden="true" />
      )}
    </Button>
  );
}
