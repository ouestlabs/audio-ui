import { createHighlighter } from "@tanstack/highlight/core";
import { json } from "@tanstack/highlight/languages/json";
import { tsx } from "@tanstack/highlight/languages/tsx";
import { createThemeCss, createThemeRule } from "@tanstack/highlight/theme";
import { githubDarkTheme } from "@tanstack/highlight/themes/github-dark";
import { githubLightTheme } from "@tanstack/highlight/themes/github-light";

/** The studio's highlighter, for what the agent gets back (JSON) and the code to copy (TSX): synchronous, so the server renders it too. */
export const highlighter = createHighlighter({ languages: [json, tsx] });

/** The colors of the `th-*` classes the highlighter writes, in both themes. */
export const HIGHLIGHT_CSS = `${createThemeCss({
  dark: githubDarkTheme,
  darkSelector: '.dark, [data-color-scheme="dark"]',
  light: githubLightTheme,
})}

@media (prefers-color-scheme: dark) {
${createThemeRule('[data-color-scheme="system"]', githubDarkTheme)}
}`;
