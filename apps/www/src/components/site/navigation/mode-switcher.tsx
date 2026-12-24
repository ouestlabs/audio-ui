import { MoonIcon, SunIcon } from "@audio-ui/icons/react";
import { usePreference } from "@ui-sdk/react/preferences";
import { useShortcut, useShortcutHint } from "@ui-sdk/react/shortcuts";
import { useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { colorScheme } from "@/lib/site/color-scheme";
import { outsideTypeahead } from "@/lib/site/outside-typeahead";

/** Switches between the light and the dark theme, from its button or the `d` key. */
export function ModeSwitcher() {
  const { resolved } = usePreference(colorScheme);
  const toggleTheme = useCallback(() => {
    colorScheme.set(resolved === "dark" ? "light" : "dark");
  }, [resolved]);
  useShortcut("d", toggleTheme, {
    description: "Toggle theme",
    when: outsideTypeahead,
  });
  const hint = useShortcutHint("d");

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            aria-keyshortcuts={hint.ariaKeyshortcuts}
            className="group/toggle extend-touch-target"
            onClick={toggleTheme}
            size="icon"
            variant="outline"
          >
            <span className="relative flex items-center justify-center">
              <SunIcon
                aria-hidden="true"
                className="absolute inset-0 m-auto not-dark:invisible not-dark:scale-[0.25] not-dark:opacity-0 not-dark:blur-[2px] transition-[opacity,filter,scale,visibility] duration-250 ease-in-out motion-reduce:transition-none"
              />
              <MoonIcon
                aria-hidden="true"
                className="transition-[opacity,filter,scale,visibility] duration-250 ease-in-out motion-reduce:transition-none dark:invisible dark:scale-[0.25] dark:opacity-0 dark:blur-[2px]"
              />
            </span>
            <span className="sr-only">Toggle theme</span>
          </Button>
        }
      />
      <TooltipContent className="flex items-center gap-2 pr-1">
        Toggle Mode <Kbd>D</Kbd>
      </TooltipContent>
    </Tooltip>
  );
}
