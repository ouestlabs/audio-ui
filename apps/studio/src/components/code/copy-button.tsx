import { CheckIcon, CopyIcon } from "@phosphor-icons/react";
import { announce } from "@ui-sdk/core";
import { useCallback, useEffect, useState } from "react";
import { Hint } from "@/components/hint";
import { Button } from "@/components/ui/button";

const CAPTIONS = Object.freeze({
  copied: "Copied",
  failed: "Copy failed, select the text",
  idle: "Copy",
});

/** How long the button says it copied. */
const COPIED_MS = 1500;

/** Copies `text`, and says so, on screen and to a screen reader. */
export function CopyButton({
  className,
  iconOnly = false,
  label,
  text,
}: {
  className?: string;
  iconOnly?: boolean;
  label: string;
  text: string;
}) {
  const [state, setState] = useState<"copied" | "failed" | "idle">("idle");

  useEffect(() => {
    const timer =
      state === "copied"
        ? setTimeout(() => {
            setState("idle");
          }, COPIED_MS)
        : undefined;
    return () => {
      clearTimeout(timer);
    };
  }, [state]);

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setState("failed");
      announce(CAPTIONS.failed);
      return;
    }
    setState("copied");
    announce(CAPTIONS.copied);
  }, [text]);

  return (
    <Hint
      closeOnPress={false}
      label={state === "idle" ? label : CAPTIONS[state]}
    >
      <Button
        aria-label={label}
        className={className}
        onClick={copy}
        size={iconOnly ? "icon" : "default"}
        variant="ghost"
      >
        {state === "copied" ? (
          <CheckIcon aria-hidden />
        ) : (
          <CopyIcon aria-hidden />
        )}
        {iconOnly ? null : <span>{CAPTIONS[state]}</span>}
      </Button>
    </Hint>
  );
}
