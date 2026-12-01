import { MoonIcon, SunIcon } from "@phosphor-icons/react";
import { useShortcut } from "@ui-sdk/react/shortcuts";
import { useTheme } from "next-themes";
import { useCallback } from "react";
import { Hint } from "@/components/hint";
import { Button } from "@/components/ui/button";
import { outsideTypeahead } from "@/lib/site/outside-typeahead";

/** Switches between the light and the dark theme, from its button or the `d` key. */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const next = resolvedTheme === "dark" ? "light" : "dark";
  const toggle = useCallback(() => {
    setTheme(next);
  }, [setTheme, next]);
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
