import { createColorScheme, createLocalStorage } from "@ui-sdk/core";
import { META_THEME_COLORS } from "@/lib/config";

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

/**
 * The reader's theme: light, dark or the system's, kept in the browser under
 * `theme` and put on the page as `data-color-scheme`.
 */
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

/** Gives the page the theme that shows: the `dark` class the styles read (shadcn's), the color scheme of its controls and the browser's bar. */
function showScheme(dark: boolean) {
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute(
      "content",
      dark ? META_THEME_COLORS.dark : META_THEME_COLORS.light
    );
}

/**
 * Runs in the head right after the preferences' script, before the first
 * paint: reads the scheme it put on the page and shows it, as `showScheme`,
 * with the colors the theme-color meta carries for each theme.
 */
export const COLOR_SCHEME_CLASS_SCRIPT = `(function(){try{var r=document.documentElement,s=r.getAttribute("data-color-scheme"),d=s==="dark"||(s!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light";var m=document.querySelector('meta[name="theme-color"]');m.setAttribute("content",m.getAttribute(d?"data-dark":"data-light"))}catch(e){}})();`;

/** Keeps the page showing the theme as it changes, here, in another tab or on the system. Returns what stops it. */
export function followColorScheme() {
  const show = () => {
    const { resolved } = colorScheme.get();
    if (resolved !== "unknown") {
      showScheme(resolved === "dark");
    }
  };
  const stop = colorScheme.subscribe(show);
  show();
  return stop;
}
