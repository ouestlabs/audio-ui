const TYPEAHEAD =
  '[role="listbox"], [role="menu"], [role="tree"], [role="grid"]';

/** Whether a letter can run a shortcut: not while focus is in a list, a menu, a tree or a grid, where it picks an item. */
export function outsideTypeahead() {
  return (document.activeElement?.closest(TYPEAHEAD) ?? null) === null;
}
