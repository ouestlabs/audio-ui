import { MoonIcon, SunIcon } from "@phosphor-icons/react";
import { usePreference } from "@ui-sdk/react/preferences";
import { useShortcut } from "@ui-sdk/react/shortcuts";
import { useCallback } from "react";
import { Hint } from "@/components/hint";
import { Button } from "@/components/ui/button";
import { colorScheme } from "@/lib/site/color-scheme";
import { outsideTypeahead } from "@/lib/site/outside-typeahead";

/** Switches between the light and the dark theme, from its button or the `d` key. */
export function ThemeToggle() {
  const { resolved } = usePreference(colorScheme);
  const next = resolved === "dark" ? "light" : "dark";
  const toggle = useCallback(() => {
    colorScheme.set(next);
  }, [next]);
  useShortcut("d", toggle, {
    description: "Toggle theme",
    when: outsideTypeahead,
  });
  const label = `Switch to ${next} theme`;
  return (
    <Hint label={label} shortcut="d">
      <Button aria-label={label} onClick={toggle} size="icon" variant="outline">
        <MoonIcon aria-hidden className="hidden dark:block" />
        <SunIcon aria-hidden className="dark:hidden" />
      </Button>
    </Hint>
  );
}
