import { createColorScheme, createLocalStorage } from "@ui-sdk/core";

/** Turns transitions off while the theme changes, so every color switches at once. */
function skipTransitions() {
  const root = document.documentElement;
  root.classList.add("theme-switching");
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      root.classList.remove("theme-switching");
    });
  });
}

/** The person's theme: light, dark or the system's, kept in the browser and put on the page as `data-color-scheme`. */
export const colorScheme = createColorScheme({
  global: true,
  onSystemValueChange: skipTransitions,
  onValueChange: (_value, { reason }) => {
    if (reason !== "restore") {
      skipTransitions();
    }
  },
  storage: createLocalStorage("theme"),
});
