/** Moves focus to the page's title, so a screen reader starts reading the new page from the top. */
export function focusTitle() {
  const title = document.querySelector<HTMLElement>("h1");
  title?.setAttribute("tabindex", "-1");
  title?.focus({ preventScroll: true });
}
