import { CheckIcon, CopyIcon } from "@audio-ui/icons/react";
import { useCallback } from "react";
import { Button } from "@/components/ui/button";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { usePresetCode } from "@/hooks/use-preset-code";
import { trackEvent } from "@/lib/events";

/** The code of the design on screen, as the command's flag: one click copies it. */
export function CopyPreset() {
  const code = usePresetCode();
  const { copyToClipboard, isCopied } = useCopyToClipboard();

  const handleClick = useCallback(() => {
    copyToClipboard(`--preset ${code}`);
    trackEvent({ name: "copy_preset_command", properties: { preset: code } });
  }, [code, copyToClipboard]);

  return (
    <Button
      aria-label={`Copy preset ${code}`}
      className="justify-between"
      onClick={handleClick}
      variant="outline"
    >
      {/* A code reads by its case, whatever a style does to its buttons' text. */}
      <span className="truncate font-site-mono font-normal text-xs normal-case tracking-normal">
        {isCopied ? "Copied" : `--preset ${code}`}
      </span>
      {isCopied ? (
        <CheckIcon aria-hidden="true" />
      ) : (
        <CopyIcon aria-hidden="true" />
      )}
    </Button>
  );
}
